import { useEffect, useMemo, useRef, useState } from "react";
import {
  RiArrowLeftSLine,
  RiArrowRightSLine,
} from "@remixicon/react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Button } from "../components/ui/button";
import { ReaderHeader } from "../components/reader/ReaderHeader";
import { ContentHeader } from "../components/reader/ContentHeader";
import { SettingsPanel } from "../components/reader/SettingsPanel";

type FontOption =
  | "Bookerly"
  | "Literata"
  | "Palatino"
  | "Garamond"
  | "Atkinson Hyperlegible Next";
type ContentToggleOption = "full" | "abriged" | "bite";

type ReaderContentMode = "full" | "abridged" | "bite";

interface ReaderContentBlock {
  kind?: string;
  content?: string;
  level?: number;
  items?: string[];
}

const FONT_STACKS: Record<FontOption, string> = {
  Bookerly: '"Bookerly", "Literata", Georgia, serif',
  Literata: '"Literata", Georgia, serif',
  Palatino: 'Palatino, "Palatino Linotype", "Book Antiqua", serif',
  Garamond: 'Garamond, "EB Garamond", serif',
  "Atkinson Hyperlegible Next":
    '"Atkinson Hyperlegible Next", "Atkinson Hyperlegible", sans-serif',
};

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

  const key = "purpose-katha.reader.user-id";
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

export const Route = createFileRoute("/reader/$bookId")({
  component: ReaderPage,
});

function ReaderPage() {
  const { bookId } = Route.useParams();
  const { trpcClient, trpcOptions } = Route.useRouteContext();

  const [settingsPanelOpen, setSettingsPanelOpen] = useState(false);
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
    ...trpcOptions.ingestions.get.queryOptions({ id: bookId }),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    retry: 1,
  });

  const chapterTitlesQuery = useQuery({
    ...trpcOptions.books.listChapterTitles.queryOptions({ bookId }),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: 1,
  });

  const chapterWindowQuery = useQuery({
    ...trpcOptions.books.getChapterWindow.queryOptions({
      bookId,
      index: currentChapterIndex,
      window: 1,
      type: mapToggleToReaderMode(contentMode),
    }),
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
  }, [currentItem?.contentKey, fontSizePx, lineHeight, settingsPanelOpen]);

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
      event: event as "start" | "continue" | "complete",
      progress: Number(computedProgress.toFixed(2)),
      position: `chapter:${data.currentIndex + 1};page:${currentPage}/${pageCount}`,
    };

    const signature = `${bookId}|${contentMode}|${payload.event}|${payload.progress}|${payload.position}`;
    if (signature === lastJourneySignatureRef.current) {
      return;
    }

    const timer = window.setTimeout(() => {
      void trpcClient.journey.upsert
        .mutate({
          bookId,
          payload,
        })
        .catch(() => {
          // Keep reading uninterrupted if journey sync fails.
        });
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

  const renderStructuredContent = (blocks: ReaderContentBlock[]) => {
    return blocks.map((block, index) => {
      if (block.kind === "heading" && typeof block.content === "string") {
        const level = Math.min(6, Math.max(1, Number(block.level) || 1));
        const headingClassName =
          level === 1
            ? "mt-8 mb-4 text-3xl font-semibold leading-tight text-foreground"
            : level === 2
              ? "mt-7 mb-4 text-2xl font-semibold leading-tight text-foreground"
              : level === 3
                ? "mt-6 mb-3 text-xl font-semibold leading-snug text-foreground"
                : "mt-5 mb-3 text-lg font-semibold leading-snug text-foreground";

        const Tag = `h${level}` as keyof JSX.IntrinsicElements;
        return (
          <Tag key={index} className={headingClassName}>
            {block.content}
          </Tag>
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
            className="my-4 list-disc space-y-2 pl-6 text-foreground/80 marker:text-muted-foreground"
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
            className="mx-auto my-8 max-w-prose text-center text-xl italic leading-relaxed text-muted-foreground"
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
            className="my-4 text-[1em] leading-[inherit] text-foreground/80"
          >
            {block.content}
          </p>
        );
      }

      return null;
    });
  };

  return (
    <div className="flex h-screen flex-col bg-background text-foreground transition-colors duration-300">
      <ReaderHeader
        currentChapterIndex={data?.currentIndex ?? currentChapterIndex}
        totalChapters={data?.totalChapters ?? 0}
        currentChapterTitle={currentItem?.title ?? "Loading..."}
        bookTitle={bookTitle}
        chapters={chapterTitlesQuery.data ?? []}
        contentMode={contentMode}
        onModeChange={(mode) => {
          setContentMode(mode);
          setCurrentPage(1);
          setSelectionPreview("");
        }}
        onChapterSelect={(index) => {
          setCurrentChapterIndex(index);
          setCurrentPage(1);
          setSelectionPreview("");
        }}
        onSettingsOpen={() => setSettingsPanelOpen(true)}
      />

      <main className="flex-1 overflow-hidden">
        <section className="grid h-full grid-rows-[minmax(0,1fr)_auto]">
          <section
            ref={contentViewportRef}
            className="min-h-0 overflow-hidden px-4 py-8 md:px-8"
            onMouseUp={onTextSelection}
          >
            {chapterWindowQuery.isLoading ? (
              <div className="mx-auto max-w-[700px] p-2 text-sm text-muted-foreground">
                Loading content...
              </div>
            ) : chapterWindowQuery.error instanceof Error ? (
              <div className="mx-auto max-w-[700px] p-2 text-sm text-destructive">
                {chapterWindowQuery.error.message}
              </div>
            ) : currentItem ? (
              <div
                ref={contentFlowRef}
                className="mx-auto max-w-[700px]"
                style={{
                  fontFamily: FONT_STACKS[fontFamily],
                  fontSize: `${fontSizePx}px`,
                  lineHeight,
                  transform: `translateY(-${(currentPage - 1) * viewportPageHeight}px)`,
                  transition: "transform 180ms ease-out",
                  willChange: "transform",
                }}
              >
                <ContentHeader
                  title={currentItem.title}
                  mode={contentMode}
                  body={currentItem.body}
                  fontFamily={FONT_STACKS[fontFamily]}
                />

                {typeof currentItem.body === "string" ? (
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {currentItem.body}
                  </ReactMarkdown>
                ) : (
                  renderStructuredContent(
                    currentItem.body as ReaderContentBlock[],
                  )
                )}
              </div>
            ) : (
              <div className="mx-auto max-w-[700px] p-2 text-sm text-muted-foreground">
                No chapter content found.
              </div>
            )}
          </section>

          {/* Bottom bar: progress + page nav */}
          <footer className="flex items-center justify-center gap-4 border-t border-border/50 px-3 py-2 md:justify-between md:px-6">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>{progressPercent}%</span>
              <span className="h-1 w-16 rounded bg-secondary md:w-24">
                <span
                  className="block h-1 rounded bg-primary"
                  style={{ width: `${progressPercent}%` }}
                />
              </span>
            </div>

            <div className="flex items-center gap-1 md:gap-2">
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
              <span className="min-w-[3.5rem] text-center text-xs text-muted-foreground">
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

            {selectionPreview ? (
              <span className="hidden max-w-[200px] truncate text-xs text-muted-foreground md:inline">
                Selected: &ldquo;{selectionPreview}&rdquo;
              </span>
            ) : (
              <div className="hidden md:block md:w-[200px]" />
            )}
          </footer>
        </section>
      </main>

      <SettingsPanel
        open={settingsPanelOpen}
        onClose={() => setSettingsPanelOpen(false)}
        fontFamily={fontFamily}
        onFontFamilyChange={setFontFamily}
        fontSize={fontSizePx}
        onFontSizeChange={setFontSizePx}
        lineHeight={lineHeight}
        onLineHeightChange={setLineHeight}
      />
    </div>
  );
}
