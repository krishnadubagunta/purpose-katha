import { RiSettings3Line } from "@remixicon/react";
import { cn } from "@/lib/utils";
import { ChapterSelector } from "./ChapterSelector";
import { ModeSwitcher } from "./ModeSwitcher";

type ContentToggleOption = "full" | "abriged" | "bite";

export function ReaderHeader(props: {
  currentChapterIndex: number;
  totalChapters: number;
  currentChapterTitle: string;
  bookTitle: string;
  chapters: { index: number; title: string }[];
  contentMode: ContentToggleOption;
  onModeChange: (mode: ContentToggleOption) => void;
  onChapterSelect: (index: number) => void;
  onSettingsOpen: () => void;
}) {
  return (
    <header
      className={cn(
        "sticky top-0 z-30",
        "border-b border-border/50",
        "bg-background/80 backdrop-blur-md",
      )}
    >
      {/* Top row: Katha | book title (center) | settings */}
      <div className="flex items-center justify-between px-3 py-2 md:px-6 md:py-3">
        {/* Left: Katha + chapter dropdown */}
        <div className="flex min-w-0 items-center gap-3">
          <span className="shrink-0 text-sm font-semibold tracking-tight">
            Katha
          </span>
          <div className="h-4 w-px bg-border" />
          <ChapterSelector
            currentIndex={props.currentChapterIndex}
            totalChapters={props.totalChapters}
            currentTitle={props.currentChapterTitle}
            chapters={props.chapters}
            onChapterSelect={props.onChapterSelect}
          />
        </div>

        {/* Center: Book title — hidden on mobile */}
        <div className="absolute left-1/2 hidden -translate-x-1/2 sm:block">
          <span className="max-w-[300px] truncate text-sm italic text-muted-foreground md:max-w-[400px]">
            {props.bookTitle}
          </span>
        </div>

        {/* Right: Settings */}
        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={props.onSettingsOpen}
            className={cn(
              "rounded-lg p-2",
              "text-muted-foreground hover:text-foreground",
              "transition-colors hover:bg-secondary",
            )}
            aria-label="Open settings"
          >
            <RiSettings3Line size={20} />
          </button>
        </div>
      </div>

      {/* Slim second row: Mode Switcher */}
      <div className="flex justify-center border-t border-border/30 px-3 py-1">
        <ModeSwitcher
          mode={props.contentMode}
          onModeChange={props.onModeChange}
        />
      </div>
    </header>
  );
}
