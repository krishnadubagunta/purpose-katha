import { cn } from "@/lib/utils";

type ContentToggleOption = "full" | "abriged" | "bite";

const modeLabels: Record<ContentToggleOption, string> = {
  full: "Full Content",
  abriged: "AI Summarized",
  bite: "Quick Overview",
};

function estimateMinRead(body: string | unknown[]): number {
  let text: string;
  if (typeof body === "string") {
    text = body;
  } else if (Array.isArray(body)) {
    text = body
      .map((block: Record<string, unknown>) => {
        if (typeof block.content === "string") return block.content;
        if (Array.isArray(block.items)) return (block.items as string[]).join(" ");
        return "";
      })
      .join(" ");
  } else {
    return 1;
  }
  const wordCount = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(wordCount / 200));
}

export function ContentHeader(props: {
  title: string;
  mode: ContentToggleOption;
  body: string | unknown[];
  fontFamily?: string;
}) {
  const minRead = estimateMinRead(props.body);

  return (
    <header className="mb-12">
      <h1
        className={cn(
          "text-2xl font-medium tracking-tight text-balance md:text-3xl",
          "text-foreground",
        )}
        style={props.fontFamily ? { fontFamily: props.fontFamily } : undefined}
      >
        {props.title}
      </h1>
      <div className="mt-4 flex items-center gap-3 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-primary" />
          {modeLabels[props.mode]}
        </span>
        <span>&middot;</span>
        <span>{minRead} min read</span>
      </div>
    </header>
  );
}
