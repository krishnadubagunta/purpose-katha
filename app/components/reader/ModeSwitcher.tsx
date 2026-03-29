import { cn } from "@/lib/utils";

type ContentToggleOption = "full" | "abriged" | "bite";

const modes: { value: ContentToggleOption; label: string }[] = [
  { value: "abriged", label: "Abridged" },
  { value: "bite", label: "Bite" },
  { value: "full", label: "Full" },
];

export function ModeSwitcher(props: {
  mode: ContentToggleOption;
  onModeChange: (mode: ContentToggleOption) => void;
}) {
  return (
    <div className="flex items-center rounded-full bg-secondary p-1">
      {modes.map((m) => (
        <button
          key={m.value}
          type="button"
          onClick={() => props.onModeChange(m.value)}
          className={cn(
            "rounded-full px-3 py-1 text-xs font-medium transition-all duration-300 md:px-4 md:py-1.5 md:text-sm",
            props.mode === m.value
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}
