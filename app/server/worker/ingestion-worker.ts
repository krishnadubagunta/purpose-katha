import { unlink } from 'node:fs/promises'
import { IngestionStore } from '../db/store'
import { parseWithKatha } from '../services/katha'
import { generateWithLlama } from '../services/llama'
import { loadPrompts } from '../services/prompts'
import type { IngestionRecord } from '../types/ingestion'

type ParsedContentBlock = Record<string, unknown>
type ParsedContentValue = string | ParsedContentBlock[]
type ParsedSection = {
  title?: unknown
  content_ref?: unknown
  children?: unknown
}

type GeneratedContentKind = 'heading' | 'paragraph' | 'list' | 'quote'
type GeneratedContentBlock = {
  kind: GeneratedContentKind
  content: string | null
  items: string[]
  level: number | null
}

const SKIPPED_SECTION_TITLES = new Set(['COVER', 'TITLE PAGE', 'COPYRIGHT', 'CONTENTS'])
const GENERATED_CONTENT_KINDS = new Set<GeneratedContentKind>(['heading', 'paragraph', 'list', 'quote'])

const isSkippedSectionTitle = (title: unknown): boolean => {
  return typeof title === 'string' && SKIPPED_SECTION_TITLES.has(title.trim().toUpperCase())
}

const extractContentMap = (parsed: unknown): Record<string, ParsedContentValue> => {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {}
  }

  const document = parsed as { content?: unknown; toc?: unknown }
  if (!document.content || typeof document.content !== 'object' || Array.isArray(document.content)) {
    return {}
  }

  if (!Array.isArray(document.toc)) {
    return {}
  }

  const contentEntries = document.content as Record<string, unknown>
  const contentKeysInOrder: string[] = []
  const seenContentKeys = new Set<string>()

  const visitSections = (sections: unknown[]): void => {
    for (const section of sections) {
      if (!section || typeof section !== 'object' || Array.isArray(section)) {
        continue
      }

      const parsedSection = section as ParsedSection
      if (!isSkippedSectionTitle(parsedSection.title)) {
        const contentRef = parsedSection.content_ref
        if (typeof contentRef === 'number' || typeof contentRef === 'string') {
          const contentKey = String(contentRef)
          if (!seenContentKeys.has(contentKey) && contentKey in contentEntries) {
            contentKeysInOrder.push(contentKey)
            seenContentKeys.add(contentKey)
          }
        }
      }

      if (Array.isArray(parsedSection.children)) {
        visitSections(parsedSection.children)
      }
    }
  }

  visitSections(document.toc)

  const result: Record<string, ParsedContentValue> = {}
  for (const contentKey of contentKeysInOrder) {
    const value = contentEntries[contentKey]
    if (typeof value === 'string') {
      result[contentKey] = value
      continue
    }

    if (Array.isArray(value)) {
      result[contentKey] = value.filter(
        (entry): entry is ParsedContentBlock =>
          Boolean(entry) && typeof entry === 'object' && !Array.isArray(entry),
      )
    }
  }

  return result
}

const contentValueForGeneration = (value: ParsedContentValue): string => {
  if (typeof value === 'string') {
    return value
  }

  return JSON.stringify(value, null, 2)
}

const parseGeneratedContent = (raw: string): GeneratedContentBlock[] => {
  const normalized = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/```(?:json)?/gi, '')
    .trim()

  const start = normalized.indexOf('[')
  const end = normalized.lastIndexOf(']')
  if (start === -1 || end === -1 || end < start) {
    throw new Error('generated content is not valid JSON')
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(normalized.slice(start, end + 1))
  } catch {
    throw new Error('generated content is not valid JSON')
  }

  if (!Array.isArray(parsed)) {
    throw new Error('generated content must be a JSON array')
  }

  return parsed.map((entry, index) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new Error(`generated content block ${index} must be an object`)
    }

    const block = entry as Record<string, unknown>
    const kind = block.kind
    if (typeof kind !== 'string' || !GENERATED_CONTENT_KINDS.has(kind as GeneratedContentKind)) {
      throw new Error(`generated content block ${index} has invalid kind`)
    }

    const content = block.content
    if (content !== null && typeof content !== 'string') {
      throw new Error(`generated content block ${index} has invalid content`)
    }

    let items = block.items
    if (!Array.isArray(items) || items.some((item) => typeof item !== 'string')) {
      items = [] as string[]
    }

    const normalizedItems = items as string[]
    const rawLevel = block.level
    let level =
      rawLevel === null
        ? null
        : typeof rawLevel === 'number' && Number.isInteger(rawLevel) && rawLevel >= 1
          ? rawLevel
          : undefined
    if (level === undefined) {
      level = 1
    }

    return {
      kind: kind as GeneratedContentKind,
      content,
      items: normalizedItems,
      level,
    }
  })
}

export class IngestionWorker {
  private queue: string[] = []
  private queued = new Set<string>()
  private running = false

  constructor(private readonly store: IngestionStore) {}

  async bootstrap(): Promise<void> {
    const pending = await this.store.findByStatuses(['queued', 'processing'])
    for (const ingestion of pending) {
      this.enqueue(ingestion.id)
    }
  }

  enqueue(ingestionId: string): void {
    if (this.queued.has(ingestionId)) {
      return
    }

    this.queue.push(ingestionId)
    this.queued.add(ingestionId)
    this.pump()
  }

  private pump(): void {
    if (this.running) {
      return
    }

    this.running = true
    void this.processLoop()
  }

  private async processLoop(): Promise<void> {
    while (this.queue.length > 0) {
      const ingestionId = this.queue.shift()
      if (!ingestionId) {
        continue
      }

      this.queued.delete(ingestionId)
      await this.processSingle(ingestionId)
    }

    this.running = false
  }

  private async processSingle(ingestionId: string): Promise<void> {
    const ingestion = await this.store.getIngestion(ingestionId)
    if (!ingestion) {
      return
    }

    try {
      await this.store.updateStatus(ingestionId, 'processing')

      const parsed = await parseWithKatha(ingestion.filePath)
      const parsedJson = JSON.stringify(parsed)
      await this.store.storeParsedDocument(ingestionId, parsedJson)

      const contentMap = extractContentMap(parsed)
      if (Object.keys(contentMap).length === 0) {
        throw new Error('parsed document content map is empty')
      }

      await this.deleteTempFile(ingestion)
      await this.store.updateStatus(ingestionId, 'parsed')

      await this.generateContent(ingestionId, contentMap)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'unknown ingestion failure'
      await this.deleteTempFile(ingestion)

      const recovered = await this.tryRecoverFromParsedDocument(ingestionId)
      if (!recovered) {
        await this.store.updateStatus(ingestionId, 'failed', message)
        await this.store.deleteIngestion(ingestionId)
      }
    }
  }

  private async tryRecoverFromParsedDocument(ingestionId: string): Promise<boolean> {
    const parsedJson = await this.store.getParsedDocument(ingestionId)
    if (!parsedJson) {
      return false
    }

    try {
      const contentEntries = JSON.parse(parsedJson) as Record<string, string>
      const contentMap: Record<string, ParsedContentValue> = {}

      for (const [key, value] of Object.entries(contentEntries)) {
        try {
          contentMap[key] = JSON.parse(value) as ParsedContentBlock[]
        } catch {
          contentMap[key] = value
        }
      }

      if (Object.keys(contentMap).length === 0) {
        return false
      }

      await this.store.updateStatus(ingestionId, 'parsed')
      await this.generateContent(ingestionId, contentMap)
      return true
    } catch {
      return false
    }
  }

  private async generateContent(ingestionId: string, contentMap: Record<string, ParsedContentValue>): Promise<void> {
    const prompts = await loadPrompts()

    let abridgedReady = false
    let bitesizeReady = false

    for (const [contentKey, contentValue] of Object.entries(contentMap)) {
      const promptInput = contentValueForGeneration(contentValue)

      const abridged = parseGeneratedContent(await generateWithLlama(prompts.summary, promptInput))
      await this.store.storeGeneratedContentByKey(ingestionId, 'abridged', contentKey, JSON.stringify(abridged))

      if (!abridgedReady) {
        await this.store.updateStatus(ingestionId, 'abridged_ready')
        abridgedReady = true
      }

      const bitesize = parseGeneratedContent(await generateWithLlama(prompts.bite, promptInput))
      await this.store.storeGeneratedContentByKey(ingestionId, 'bitesize', contentKey, JSON.stringify(bitesize))

      if (!bitesizeReady) {
        await this.store.updateStatus(ingestionId, 'bitesize_ready')
        bitesizeReady = true
      }
    }

    await this.store.updateStatus(ingestionId, 'completed')
  }

  private async deleteTempFile(ingestion: IngestionRecord): Promise<void> {
    try {
      await unlink(ingestion.filePath)
    } catch {
      // No-op when file is already removed.
    }
  }
}
