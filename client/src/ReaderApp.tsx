import { useEffect, useMemo, useRef, useState } from "react";
import {
  RiArrowLeftSLine,
  RiArrowRightSLine,
  RiEqualizer3Line,
} from "@remixicon/react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { JourneyUpsertPayload, upsertReaderJourney } from "./api/journey";
import { fetchIngestion } from "./api/ingestions";
import {
  fetchReaderChapterWindow,
  type ReaderContentBlock,
  type ReaderContentMode,
} from "./api/reader";
import { AppHeader } from "./components/AppHeader";
import { PageFrame } from "./components/PageFrame";
import { Button } from "./components/ui/button";

type FontOption =
  | "Bookerly"
  | "Literata"
  | "Palatino"
  | "Garamond"
  | "Atkinson Hyperlegible Next";
type ContentToggleOption = "full" | "abriged" | "bite";

const FONT_OPTIONS: FontOption[] = [
  "Bookerly",
  "Literata",
  "Palatino",
  "Garamond",
  "Atkinson Hyperlegible Next",
];
const CONTENT_TOGGLE_OPTIONS: ContentToggleOption[] = [
  "full",
  "abriged",
  "bite",
];

const FONT_STACKS: Record<FontOption, string> = {
  Bookerly: '"Bookerly", "Literata", Georgia, serif',
  Literata: '"Literata", Georgia, serif',
  Palatino: 'Palatino, "Palatino Linotype", "Book Antiqua", serif',
  Garamond: 'Garamond, "EB Garamond", serif',
  "Atkinson Hyperlegible Next":
    '"Atkinson Hyperlegible Next", "Atkinson Hyperlegible", sans-serif',
};

// const MARKDOWN_CLASS =
//   "max-w-none break-words [&_h1]:my-5 [&_h1]:text-3xl [&_h1]:font-semibold [&_h2]:my-4 [&_h2]:text-2xl [&_h2]:font-semibold [&_h3]:my-4 [&_h3]:text-xl [&_h3]:font-semibold [&_p]:my-4 [&_ul]:my-4 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_blockquote]:my-4 [&_blockquote]:border-l-4 [&_blockquote]:border-zinc-300 [&_blockquote]:pl-4 [&_blockquote]:italic dark:[&_blockquote]:border-zinc-600 [&_pre]:my-4 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-zinc-900 [&_pre]:p-4 [&_pre]:text-zinc-100 [&_code]:rounded [&_code]:bg-zinc-100 [&_code]:px-1 [&_code]:py-0.5 dark:[&_code]:bg-zinc-800/80";

const mapToggleToReaderMode = (
  option: ContentToggleOption,
): ReaderContentMode => {
  if (option === "abriged") {
    return "abridged";
  }
  return option;
};

const mapToggleToJourneyContentType = (
  option: ContentToggleOption,
): "full" | "abridged" | "bitesize" => {
  if (option === "abriged") {
    return "abridged";
  }
  if (option === "bite") {
    return "bitesize";
  }
  return "full";
};

const getOrCreateReaderUserId = (): string => {
  if (typeof window === "undefined") {
    return "reader-anonymous";
  }

  const key = "purposeai.reader.user-id";
  const existing = window.localStorage.getItem(key);
  if (existing) {
    return existing;
  }

  const created =
    typeof window.crypto?.randomUUID === "function"
      ? window.crypto.randomUUID()
      : `reader-${Date.now()}`;
  window.localStorage.setItem(key, created);
  return created;
};

export const ReaderApp = () => {
  const params = useParams<{ bookId?: string }>();
  const bookId = params.bookId;

  const [isControlsOpen, setIsControlsOpen] = useState(false);
  const [currentChapterIndex, setCurrentChapterIndex] = useState(0);
  const [fontFamily, setFontFamily] = useState<FontOption>("Literata");
  const [fontSizePx, setFontSizePx] = useState(21);
  const [lineHeight, setLineHeight] = useState(1.85);
  const [selectionPreview, setSelectionPreview] = useState<string>("");
  const [pageCount, setPageCount] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [viewportPageHeight, setViewportPageHeight] = useState(1);
  const [scrollToEndOnChapterLoad, setScrollToEndOnChapterLoad] =
    useState(false);
  const [contentMode, setContentMode] = useState<ContentToggleOption>("full");

  const contentViewportRef = useRef<HTMLElement | null>(null);
  const contentFlowRef = useRef<HTMLDivElement | null>(null);
  const lastJourneySignatureRef = useRef<string>("");
  const readerUserId = useMemo(() => getOrCreateReaderUserId(), []);

  const bookQuery = useQuery({
    queryKey: ["reader-book", bookId],
    queryFn: () => fetchIngestion(bookId ?? ""),
    enabled: Boolean(bookId),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    retry: 1,
  });

  const chapterWindowQuery = useQuery({
    queryKey: ["reader-window", bookId, currentChapterIndex, contentMode],
    queryFn: () =>
      fetchReaderChapterWindow(
        bookId ?? "",
        currentChapterIndex,
        1,
        mapToggleToReaderMode(contentMode),
      ),
    enabled: Boolean(bookId),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    retry: 1,
  });

  useEffect(() => {
    if (
      chapterWindowQuery.data &&
      chapterWindowQuery.data.currentIndex !== currentChapterIndex
    ) {
      setCurrentChapterIndex(chapterWindowQuery.data.currentIndex);
    }
  }, [chapterWindowQuery.data, currentChapterIndex]);

  useEffect(() => {
    lastJourneySignatureRef.current = "";
  }, [bookId, contentMode]);

  const data = chapterWindowQuery.data;
  const bookTitle = bookQuery.data?.title?.trim() || "Untitled Book";
  const currentItem = useMemo(
    () => data?.items.find((item) => item.relative === 0) ?? null,
    [data],
  );

  const recalcPages = (targetPage?: "start" | "end") => {
    const viewport = contentViewportRef.current;
    const flow = contentFlowRef.current;
    if (!viewport || !flow) {
      return;
    }

    const viewportHeight = Math.max(1, viewport.clientHeight);
    const contentHeight = Math.max(
      flow.scrollHeight,
      Math.ceil(flow.getBoundingClientRect().height),
    );
    const calculatedPageCount = Math.max(
      1,
      Math.ceil(contentHeight / viewportHeight),
    );

    setViewportPageHeight(viewportHeight);
    setPageCount(calculatedPageCount);
    setCurrentPage((page) => {
      if (targetPage === "start") {
        return 1;
      }

      if (targetPage === "end") {
        return calculatedPageCount;
      }

      return Math.min(calculatedPageCount, Math.max(1, page));
    });
  };

  useEffect(() => {
    const viewport = contentViewportRef.current;
    const flow = contentFlowRef.current;
    if (!viewport || !flow) {
      return;
    }

    const onResize = () => recalcPages();
    window.addEventListener("resize", onResize);

    const observer = new ResizeObserver(() => recalcPages());
    observer.observe(viewport);
    observer.observe(flow);

    requestAnimationFrame(() => recalcPages());

    return () => {
      window.removeEventListener("resize", onResize);
      observer.disconnect();
    };
  }, [currentItem?.contentKey, fontSizePx, lineHeight, isControlsOpen]);

  useEffect(() => {
    if (!currentItem) {
      return;
    }

    requestAnimationFrame(() => {
      recalcPages(scrollToEndOnChapterLoad ? "end" : "start");
      if (scrollToEndOnChapterLoad) {
        setScrollToEndOnChapterLoad(false);
      }
    });
  }, [currentItem, scrollToEndOnChapterLoad]);

  useEffect(() => {
    if (!bookId || !data) {
      return;
    }

    const computedProgress = Math.min(
      100,
      Math.max(
        0,
        ((data.currentIndex + (currentPage - 1) / Math.max(1, pageCount) + 1) /
          data.totalChapters) *
          100,
      ),
    );

    const atEnd =
      data.currentIndex >= data.totalChapters - 1 && currentPage >= pageCount;
    const event =
      lastJourneySignatureRef.current.length === 0
        ? "start"
        : atEnd
          ? "complete"
          : "continue";

    const payload = {
      userId: readerUserId,
      contentType: mapToggleToJourneyContentType(contentMode),
      event,
      progress: Number(computedProgress.toFixed(2)),
      position: `chapter:${data.currentIndex + 1};page:${currentPage}/${pageCount}`,
    };

    const signature = `${bookId}|${contentMode}|${payload.event}|${payload.progress}|${payload.position}`;
    if (signature === lastJourneySignatureRef.current) {
      return;
    }

    const timer = window.setTimeout(() => {
      void upsertReaderJourney(bookId, payload as JourneyUpsertPayload).catch(
        () => {
          // Keep reading uninterrupted if journey sync fails.
        },
      );
      lastJourneySignatureRef.current = signature;
    }, 250);

    return () => window.clearTimeout(timer);
  }, [bookId, contentMode, currentPage, data, pageCount, readerUserId]);

  const stepPage = (direction: "next" | "prev") => {
    if (!data) {
      return;
    }

    if (direction === "next") {
      if (currentPage < pageCount) {
        setCurrentPage((page) => Math.min(page + 1, pageCount));
        return;
      }

      if (data.currentIndex < data.totalChapters - 1) {
        setCurrentChapterIndex((index) =>
          Math.min(index + 1, data.totalChapters - 1),
        );
        setSelectionPreview("");
      }
      return;
    }

    if (currentPage > 1) {
      setCurrentPage((page) => Math.max(page - 1, 1));
      return;
    }

    if (data.currentIndex > 0) {
      setScrollToEndOnChapterLoad(true);
      setCurrentChapterIndex((index) => Math.max(index - 1, 0));
      setSelectionPreview("");
    }
  };

  const onTextSelection = () => {
    const selection = window.getSelection();
    const text = selection?.toString().trim() ?? "";

    if (!text) {
      setSelectionPreview("");
      return;
    }

    setSelectionPreview(text.length > 120 ? `${text.slice(0, 120)}...` : text);
  };

  const progressPercent =
    data && data.totalChapters > 0
      ? Math.round(
          ((data.currentIndex + (currentPage - 1) / pageCount + 1) /
            data.totalChapters) *
            100,
        )
      : 0;
  const currentLabel =
    data && data.totalChapters > 0
      ? `Chapter ${data.currentIndex + 1} of ${data.totalChapters}`
      : "No chapter loaded";

  const renderStructuredContent = (blocks: ReaderContentBlock[]) => {
    return blocks.map((block, index) => {
      if (block.kind === "heading" && typeof block.content === "string") {
        const level = Math.min(6, Math.max(1, Number(block.level) || 1));
        const headingClassName =
          level === 1
            ? "mt-8 mb-4 text-3xl font-semibold leading-tight text-zinc-900 dark:text-zinc-100"
            : level === 2
              ? "mt-7 mb-4 text-2xl font-semibold leading-tight text-zinc-900 dark:text-zinc-100"
              : level === 3
                ? "mt-6 mb-3 text-xl font-semibold leading-snug text-zinc-900 dark:text-zinc-100"
                : "mt-5 mb-3 text-lg font-semibold leading-snug text-zinc-900 dark:text-zinc-100";

        if (level === 1) {
          return (
            <h1 key={index} className={headingClassName}>
              {block.content}
            </h1>
          );
        }

        if (level === 2) {
          return (
            <h2 key={index} className={headingClassName}>
              {block.content}
            </h2>
          );
        }

        if (level === 3) {
          return (
            <h3 key={index} className={headingClassName}>
              {block.content}
            </h3>
          );
        }

        if (level === 4) {
          return (
            <h4 key={index} className={headingClassName}>
              {block.content}
            </h4>
          );
        }

        if (level === 5) {
          return (
            <h5 key={index} className={headingClassName}>
              {block.content}
            </h5>
          );
        }

        return (
          <h6 key={index} className={headingClassName}>
            {block.content}
          </h6>
        );
      }

      if (block.kind === "list" && Array.isArray(block.items)) {
        const items = block.items.filter(
          (item): item is string =>
            typeof item === "string" && item.trim().length > 0,
        );
        if (items.length === 0) {
          return null;
        }

        return (
          <ul
            key={index}
            className="my-4 list-disc space-y-2 pl-6 text-zinc-800 marker:text-zinc-500 dark:text-zinc-200 dark:marker:text-zinc-400"
          >
            {items.map((item, itemIndex) => (
              <li key={`${index}-${itemIndex}`}>{item}</li>
            ))}
          </ul>
        );
      }

      if (
        block.kind === "quote" &&
        typeof block.content === "string" &&
        block.content.trim().length > 0
      ) {
        return (
          <blockquote
            key={index}
            className="mx-auto my-8 max-w-prose text-center text-xl italic leading-relaxed text-zinc-700 dark:text-zinc-300"
          >
            {block.content}
          </blockquote>
        );
      }

      if (
        typeof block.content === "string" &&
        block.content.trim().length > 0
      ) {
        return (
          <p
            key={index}
            className="my-4 text-[1em] leading-[inherit] text-zinc-800 dark:text-zinc-200"
          >
            {block.content}
          </p>
        );
      }

      return null;
    });
  };

  return (
    <PageFrame>
      <AppHeader activeRoute="library" />

      <main className="mx-auto w-[92vw] max-w-none px-3 pb-4">
        <section className="grid min-h-[calc(100vh-10rem)] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden">
          {isControlsOpen ? (
            <div className="grid gap-2 px-4 pb-2 sm:grid-cols-2 lg:grid-cols-3">
              <label className="flex flex-col gap-1 text-[11px] font-medium uppercase tracking-[0.15em] text-zinc-600 dark:text-zinc-300">
                Font
                <select
                  className="h-9 bg-transparent px-2 text-sm normal-case text-zinc-900 dark:text-zinc-100"
                  value={fontFamily}
                  onChange={(event) =>
                    setFontFamily(event.target.value as FontOption)
                  }
                >
                  {FONT_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-[11px] font-medium uppercase tracking-[0.15em] text-zinc-600 dark:text-zinc-300">
                Font Size
                <input
                  className="h-9"
                  type="range"
                  min={16}
                  max={30}
                  value={fontSizePx}
                  onChange={(event) =>
                    setFontSizePx(Number(event.target.value))
                  }
                />
              </label>

              <label className="flex flex-col gap-1 text-[11px] font-medium uppercase tracking-[0.15em] text-zinc-600 dark:text-zinc-300">
                Line Height
                <input
                  className="h-9"
                  type="range"
                  min={1.45}
                  max={2.2}
                  step={0.05}
                  value={lineHeight}
                  onChange={(event) =>
                    setLineHeight(Number(event.target.value))
                  }
                />
              </label>
            </div>
          ) : null}

          <header className="px-4 py-2">
            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
              <div className="min-w-0">
                <div className="truncate text-[11px] font-medium uppercase tracking-[0.15em] text-zinc-500 dark:text-zinc-400">
                  {bookTitle}
                </div>
                <h2 className="truncate text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  {currentLabel}
                </h2>
              </div>

              <div className="flex min-w-0 flex-col items-center gap-1">
                <div className="text-xs text-zinc-700 dark:text-zinc-300">
                  {progressPercent}% read
                </div>
                <span className="h-1 w-36 max-w-full rounded bg-zinc-200 dark:bg-zinc-700">
                  <span
                    className="block h-1 rounded bg-emerald-500"
                    style={{ width: `${progressPercent}%` }}
                  />
                </span>
              </div>

              <div className="flex items-center justify-end gap-2">
                <div className="inline-flex items-center gap-1 text-xs">
                  {CONTENT_TOGGLE_OPTIONS.map((option) => (
                    <button
                      key={option}
                      type="button"
                      className={
                        option === contentMode
                          ? "px-2 py-1 text-zinc-900 underline underline-offset-4 dark:text-zinc-100"
                          : "px-2 py-1 text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
                      }
                      onClick={() => {
                        setContentMode(option);
                        setCurrentPage(1);
                        setSelectionPreview("");
                      }}
                    >
                      {option}
                    </button>
                  ))}
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-xs"
                  onClick={() => setIsControlsOpen((open) => !open)}
                >
                  <RiEqualizer3Line size={15} />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 w-7 p-0"
                  onClick={() => stepPage("prev")}
                  disabled={
                    !data || (data.currentIndex <= 0 && currentPage <= 1)
                  }
                  aria-label="Previous page"
                >
                  <RiArrowLeftSLine size={16} />
                </Button>
                <span className="min-w-[72px] text-center text-xs text-zinc-500 dark:text-zinc-400">
                  {currentPage} / {pageCount}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 w-7 p-0"
                  onClick={() => stepPage("next")}
                  disabled={
                    !data ||
                    (data.currentIndex >= data.totalChapters - 1 &&
                      currentPage >= pageCount)
                  }
                  aria-label="Next page"
                >
                  <RiArrowRightSLine size={16} />
                </Button>
              </div>
            </div>
          </header>

          <section
            ref={contentViewportRef}
            className="min-h-0 overflow-hidden px-4 py-2"
            onMouseUp={onTextSelection}
          >
            {!bookId ? (
              <div className="mx-auto max-w-3xl p-2 text-sm text-zinc-600 dark:text-zinc-300">
                Choose a book from the library to start reading.
              </div>
            ) : chapterWindowQuery.isLoading ? (
              <div className="mx-auto max-w-3xl p-2 text-sm text-zinc-600 dark:text-zinc-300">
                Loading content...
              </div>
            ) : chapterWindowQuery.error instanceof Error ? (
              <div className="mx-auto max-w-3xl p-2 text-sm text-rose-700 dark:text-rose-300">
                {chapterWindowQuery.error.message}
              </div>
            ) : currentItem ? (
              <div
                ref={contentFlowRef}
                className="mx-auto max-w-3xl"
                style={{
                  fontFamily: FONT_STACKS[fontFamily],
                  fontSize: `${fontSizePx}px`,
                  lineHeight,
                  transform: `translateY(-${(currentPage - 1) * viewportPageHeight}px)`,
                  transition: "transform 180ms ease-out",
                  willChange: "transform",
                }}
              >
                {typeof currentItem.body === "string" ? (
                  <>
                    <h3 className="mb-5 text-[1.25rem] font-semibold leading-tight text-zinc-900 dark:text-zinc-100">
                      {currentItem.title}
                    </h3>
                    <ReactMarkdown
                      // className={MARKDOWN_CLASS}
                      remarkPlugins={[remarkGfm]}
                    >
                      {currentItem.body}
                    </ReactMarkdown>
                  </>
                ) : (
                  renderStructuredContent(currentItem.body)
                )}
              </div>
            ) : (
              <div className="mx-auto max-w-3xl p-2 text-sm text-zinc-600 dark:text-zinc-300">
                No chapter content found.
              </div>
            )}
          </section>

          <footer className="px-4 py-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-600 dark:text-zinc-300">
              <Button
                size="sm"
                variant="ghost"
                className="h-7 px-2 text-xs"
                disabled
              >
                Highlight
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-7 px-2 text-xs"
                disabled
              >
                Note
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-7 px-2 text-xs"
                disabled
              >
                Bookmark
              </Button>
              {selectionPreview ? (
                <span className="truncate">Selected: "{selectionPreview}"</span>
              ) : null}
            </div>
          </footer>
        </section>
      </main>
    </PageFrame>
  );
};
