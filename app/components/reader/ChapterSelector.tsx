import { useEffect, useRef, useState } from "react";
import { RiArrowDownSLine, RiCheckLine } from "@remixicon/react";
import { cn } from "@/lib/utils";

interface ChapterInfo {
  index: number;
  title: string;
}

export function ChapterSelector(props: {
  currentIndex: number;
  totalChapters: number;
  currentTitle: string;
  chapters: ChapterInfo[];
  onChapterSelect: (index: number) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = (index: number) => {
    props.onChapterSelect(index);
    setIsOpen(false);
  };

  const chapterList =
    props.chapters.length > 0
      ? props.chapters
      : Array.from({ length: props.totalChapters }, (_, i) => ({
          index: i,
          title: `Chapter ${i + 1}`,
        }));

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "flex items-center gap-2 rounded-lg px-3 py-1.5",
          "text-sm text-muted-foreground",
          "transition-colors hover:bg-secondary hover:text-foreground",
        )}
      >
        <span className="max-w-[200px] truncate">{props.currentTitle}</span>
        <RiArrowDownSLine
          size={16}
          className={cn(
            "transition-transform",
            isOpen && "rotate-180",
          )}
        />
      </button>

      <div
        className={cn(
          "absolute left-0 top-full z-50 mt-2",
          "max-h-[70vh] min-w-[320px] overflow-y-auto py-2",
          "rounded-lg border border-border bg-card shadow-lg",
          "transition-all duration-200",
          isOpen
            ? "translate-y-0 opacity-100"
            : "pointer-events-none -translate-y-2 opacity-0",
        )}
      >
        {chapterList.map((chapter) => (
          <button
            key={chapter.index}
            type="button"
            onClick={() => handleSelect(chapter.index)}
            className={cn(
              "flex w-full items-center gap-3 px-4 py-3",
              "text-left transition-colors hover:bg-secondary",
              props.currentIndex === chapter.index && "bg-secondary",
            )}
          >
            <span
              className={cn(
                "flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
                "text-xs font-medium",
                props.currentIndex === chapter.index
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground",
              )}
            >
              {props.currentIndex === chapter.index ? (
                <RiCheckLine size={12} />
              ) : (
                chapter.index + 1
              )}
            </span>
            <span className="truncate text-sm">{chapter.title}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
