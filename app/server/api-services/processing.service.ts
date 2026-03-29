import { config } from "../config";
import { IngestionStore } from "../db/store";
import { ApiServiceError } from "../errors";
import { generateWithLlama } from "../services/llama";
import { loadPrompts } from "../services/prompts";
import { toToon, fromToon } from "../services/toon";
import { ROUTES } from "../../routes";

type ParsedContentBlock = Record<string, unknown>;
export type ParsedContentValue = string | ParsedContentBlock[];
type ParsedSection = {
  title?: unknown;
  content_ref?: unknown;
  children?: unknown;
};

type GeneratedContentKind = "heading" | "paragraph" | "list" | "quote";
type GeneratedContentBlock = {
  kind: GeneratedContentKind;
  content: string | null;
  items: string[];
  level: number | null;
};

const SKIPPED_SECTION_TITLES = new Set([
  "COVER",
  "TITLE PAGE",
  "COPYRIGHT",
  "CONTENTS",
]);

const META_SECTION_TITLES = new Set([
  "PREFACE",
  "FOREWORD",
  "INTRODUCTION",
  "ACKNOWLEDGEMENTS",
  "ACKNOWLEDGMENTS",
  "TRANSLATOR'S NOTE",
  "TRANSLATOR'S NOTES",
  "EDITOR'S NOTE",
  "EDITOR'S NOTES",
  "REDACTOR'S NOTE",
  "REDACTOR'S NOTES",
  "AUTHOR'S NOTE",
  "AUTHOR'S NOTES",
  "ABOUT THE AUTHOR",
  "ABOUT THE AUTHORS",
  "AFTERWORD",
  "APPENDIX",
  "GLOSSARY",
  "INDEX",
  "BIBLIOGRAPHY",
  "REFERENCES",
  "DEDICATION",
  "ALSO BY",
  "OTHER BOOKS BY",
  "COLOPHON",
  "ENDNOTES",
  "NOTES",
]);

const META_SECTION_PREFIXES = [
  "APPENDIX ",
  "TRANSLATOR'S NOTE",
  "EDITOR'S NOTE",
  "REDACTOR'S NOTE",
  "AUTHOR'S NOTE",
  "ABOUT THE AUTHOR",
  "ALSO BY ",
  "OTHER BOOKS BY ",
];
const GENERATED_CONTENT_KINDS = new Set<GeneratedContentKind>([
  "heading",
  "paragraph",
  "list",
  "quote",
]);

const isSkippedSectionTitle = (title: unknown): boolean => {
  return (
    typeof title === "string" &&
    SKIPPED_SECTION_TITLES.has(title.trim().toUpperCase())
  );
};

const isMetaSectionTitle = (title: unknown): boolean => {
  if (typeof title !== "string") {
    return false;
  }

  const normalized = title.trim().toUpperCase();
  if (META_SECTION_TITLES.has(normalized)) {
    return true;
  }

  return META_SECTION_PREFIXES.some((prefix) => normalized.startsWith(prefix));
};

export const extractContentMap = (
  parsed: unknown,
): Record<string, ParsedContentValue> => {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {};
  }

  const document = parsed as { content?: unknown; toc?: unknown };
  if (
    !document.content ||
    typeof document.content !== "object" ||
    Array.isArray(document.content)
  ) {
    return {};
  }

  if (!Array.isArray(document.toc)) {
    return {};
  }

  const contentEntries = document.content as Record<string, unknown>;
  const contentKeysInOrder: string[] = [];
  const seenContentKeys = new Set<string>();

  const visitSections = (sections: unknown[]): void => {
    for (const section of sections) {
      if (!section || typeof section !== "object" || Array.isArray(section)) {
        continue;
      }

      const parsedSection = section as ParsedSection;
      if (!isSkippedSectionTitle(parsedSection.title)) {
        const contentRef = parsedSection.content_ref;
        if (typeof contentRef === "number" || typeof contentRef === "string") {
          const contentKey = String(contentRef);
          if (
            !seenContentKeys.has(contentKey) &&
            contentKey in contentEntries
          ) {
            contentKeysInOrder.push(contentKey);
            seenContentKeys.add(contentKey);
          }
        }
      }

      if (Array.isArray(parsedSection.children)) {
        visitSections(parsedSection.children);
      }
    }
  };

  visitSections(document.toc);

  const result: Record<string, ParsedContentValue> = {};
  for (const contentKey of contentKeysInOrder) {
    const value = contentEntries[contentKey];
    if (typeof value === "string") {
      result[contentKey] = value;
      continue;
    }

    if (Array.isArray(value)) {
      result[contentKey] = value.filter(
        (entry): entry is ParsedContentBlock =>
          Boolean(entry) && typeof entry === "object" && !Array.isArray(entry),
      );
    }
  }

  return result;
};

export type ExtractionResult = {
  bodyContentMap: Record<string, ParsedContentValue>;
  metaContentMap: Record<string, ParsedContentValue>;
  metaTitles: Record<string, string>;
};

export const extractContentAndMeta = (parsed: unknown): ExtractionResult => {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { bodyContentMap: {}, metaContentMap: {}, metaTitles: {} };
  }

  const document = parsed as { content?: unknown; toc?: unknown };
  if (
    !document.content ||
    typeof document.content !== "object" ||
    Array.isArray(document.content)
  ) {
    return { bodyContentMap: {}, metaContentMap: {}, metaTitles: {} };
  }

  if (!Array.isArray(document.toc)) {
    return { bodyContentMap: {}, metaContentMap: {}, metaTitles: {} };
  }

  const contentEntries = document.content as Record<string, unknown>;
  const bodyKeysInOrder: string[] = [];
  const metaKeysInOrder: string[] = [];
  const seenContentKeys = new Set<string>();
  const metaTitles: Record<string, string> = {};

  const visitSections = (sections: unknown[]): void => {
    for (const section of sections) {
      if (!section || typeof section !== "object" || Array.isArray(section)) {
        continue;
      }

      const parsedSection = section as ParsedSection;

      if (!isSkippedSectionTitle(parsedSection.title)) {
        const contentRef = parsedSection.content_ref;
        if (typeof contentRef === "number" || typeof contentRef === "string") {
          const contentKey = String(contentRef);
          if (
            !seenContentKeys.has(contentKey) &&
            contentKey in contentEntries
          ) {
            seenContentKeys.add(contentKey);

            if (isMetaSectionTitle(parsedSection.title)) {
              metaKeysInOrder.push(contentKey);
              if (typeof parsedSection.title === "string") {
                metaTitles[contentKey] = parsedSection.title.trim();
              }
            } else {
              bodyKeysInOrder.push(contentKey);
            }
          }
        }
      }

      if (Array.isArray(parsedSection.children)) {
        visitSections(parsedSection.children);
      }
    }
  };

  visitSections(document.toc);

  const buildMap = (
    keys: string[],
  ): Record<string, ParsedContentValue> => {
    const result: Record<string, ParsedContentValue> = {};
    for (const contentKey of keys) {
      const value = contentEntries[contentKey];
      if (typeof value === "string") {
        result[contentKey] = value;
        continue;
      }

      if (Array.isArray(value)) {
        result[contentKey] = value.filter(
          (entry): entry is ParsedContentBlock =>
            Boolean(entry) && typeof entry === "object" && !Array.isArray(entry),
        );
      }
    }
    return result;
  };

  return {
    bodyContentMap: buildMap(bodyKeysInOrder),
    metaContentMap: buildMap(metaKeysInOrder),
    metaTitles,
  };
};

const contentValueForGeneration = (value: ParsedContentValue): string => {
  if (typeof value === "string") {
    return value;
  }

  return toToon(value);
};

const parseGeneratedContent = (raw: string): GeneratedContentBlock[] => {
  const cleaned = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/```(?:toon|json)?/gi, "")
    .trim();

  let parsed: unknown;

  // Try TOON first (primary), then JSON as fallback
  try {
    parsed = fromToon(cleaned);
  } catch {
    // Not valid TOON, try JSON
  }

  if (parsed === undefined) {
    const start = cleaned.indexOf("[");
    const end = cleaned.lastIndexOf("]");
    if (start !== -1 && end !== -1 && end > start) {
      try {
        parsed = JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        // Not valid JSON either
      }
    }
  }

  if (parsed === undefined || !Array.isArray(parsed)) {
    throw new Error("generated content is not valid TOON or JSON");
  }

  return parsed.map((entry, index) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      throw new Error(`generated content block ${index} must be an object`);
    }

    const block = entry as Record<string, unknown>;
    const kind = block.kind;
    if (
      typeof kind !== "string" ||
      !GENERATED_CONTENT_KINDS.has(kind as GeneratedContentKind)
    ) {
      throw new Error(`generated content block ${index} has invalid kind`);
    }

    const content = block.content;
    if (content != null && typeof content !== "string") {
      throw new Error(`generated content block ${index} has invalid content`);
    }

    let items = block.items;
    if (
      !Array.isArray(items) ||
      items.some((item) => typeof item !== "string")
    ) {
      items = [] as string[];
    }

    const normalizedItems = items as string[];
    const rawLevel = block.level;
    let level =
      rawLevel === null
        ? null
        : typeof rawLevel === "number" &&
            Number.isInteger(rawLevel) &&
            rawLevel >= 1
          ? rawLevel
          : undefined;
    if (level === undefined) {
      level = 1;
    }

    return {
      kind: kind as GeneratedContentKind,
      content,
      items: normalizedItems,
      level,
    } as GeneratedContentBlock;
  });
};

export const rebuildContentMap = (
  fullContentJson: string,
): Record<string, ParsedContentValue> => {
  const entries = JSON.parse(fullContentJson) as Record<string, string>;
  const contentMap: Record<string, ParsedContentValue> = {};
  for (const [key, value] of Object.entries(entries)) {
    try {
      contentMap[key] = JSON.parse(value) as ParsedContentBlock[];
    } catch {
      contentMap[key] = value;
    }
  }
  return contentMap;
};

export const enqueueChapterTasks = async (
  store: IngestionStore,
  ingestionId: string,
  contentKeys: string[],
): Promise<void> => {
  for (const contentKey of contentKeys) {
    await store.enqueueTask(config.SERVICE_NAME, ROUTES.API_PROCESS_INGESTION, {
      ingestionId,
      contentKey,
      type: "abridged",
    });
    await store.enqueueTask(config.SERVICE_NAME, ROUTES.API_PROCESS_INGESTION, {
      ingestionId,
      contentKey,
      type: "bitesize",
    });
  }
};

export const processChapter = async (
  store: IngestionStore,
  ingestionId: string,
  contentKey: string,
  type: "abridged" | "bitesize",
): Promise<void> => {
  const fullContentJson = await store.getBookContent(ingestionId, "full");
  if (!fullContentJson) {
    throw new ApiServiceError(
      "full content not found",
      "CONTENT_NOT_READY",
      409,
    );
  }

  const contentMap = rebuildContentMap(fullContentJson);
  const contentValue = contentMap[contentKey];
  if (!contentValue) {
    throw new ApiServiceError(
      `content key "${contentKey}" not found`,
      "CONTENT_NOT_READY",
      409,
    );
  }

  await store.updateStatus(ingestionId, "processing");

  const prompts = await loadPrompts();
  const promptInput = contentValueForGeneration(contentValue);
  const prompt = type === "abridged" ? prompts.summary : prompts.bite;
  const generated = parseGeneratedContent(
    await generateWithLlama(prompt, promptInput),
  );

  await store.storeGeneratedContentByKey(
    ingestionId,
    type,
    contentKey,
    JSON.stringify(generated),
  );

  // Update type-level status (idempotent)
  const statusKey = type === "abridged" ? "abridged_ready" : "bitesize_ready";
  await store.updateStatus(ingestionId, statusKey);

  // Check if all chapters are done for both types
  const allContentKeys = Object.keys(contentMap);
  const abridgedDone = await store.hasAllContentKeys(
    ingestionId,
    "abridged",
    allContentKeys,
  );
  const bitesizeDone = await store.hasAllContentKeys(
    ingestionId,
    "bite",
    allContentKeys,
  );

  if (abridgedDone && bitesizeDone) {
    await store.updateStatus(ingestionId, "completed");
  }
};
