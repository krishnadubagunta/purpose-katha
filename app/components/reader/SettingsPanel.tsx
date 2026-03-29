import {
  RiCloseLine,
  RiFontFamily,
  RiFontSize2,
  RiLineHeight,
} from "@remixicon/react";
import { cn } from "@/lib/utils";

type FontOption =
  | "Bookerly"
  | "Literata"
  | "Palatino"
  | "Garamond"
  | "Atkinson Hyperlegible Next";

const FONT_OPTIONS: FontOption[] = [
  "Bookerly",
  "Literata",
  "Palatino",
  "Garamond",
  "Atkinson Hyperlegible Next",
];

const sliderThumbClasses = cn(
  "[&::-webkit-slider-thumb]:appearance-none",
  "[&::-webkit-slider-thumb]:h-4",
  "[&::-webkit-slider-thumb]:w-4",
  "[&::-webkit-slider-thumb]:rounded-full",
  "[&::-webkit-slider-thumb]:bg-primary",
  "[&::-webkit-slider-thumb]:cursor-pointer",
  "[&::-webkit-slider-thumb]:transition-transform",
  "[&::-webkit-slider-thumb]:hover:scale-110",
);

export function SettingsPanel(props: {
  open: boolean;
  onClose: () => void;
  fontFamily: FontOption;
  onFontFamilyChange: (font: FontOption) => void;
  fontSize: number;
  onFontSizeChange: (size: number) => void;
  lineHeight: number;
  onLineHeightChange: (height: number) => void;
}) {
  return (
    <>
      {/* Backdrop */}
      <div
        className={cn(
          "fixed inset-0 z-40 bg-foreground/10 backdrop-blur-sm",
          "transition-opacity duration-300",
          props.open
            ? "opacity-100"
            : "pointer-events-none opacity-0",
        )}
        onClick={props.onClose}
      />

      {/* Panel */}
      <aside
        className={cn(
          "fixed right-0 top-0 z-50 h-full w-full max-w-sm",
          "border-l border-border bg-card",
          "shadow-2xl",
          "transition-transform duration-300 ease-out",
          props.open ? "translate-x-0" : "translate-x-full",
        )}
      >
        <div className="flex h-full flex-col">
          {/* Header */}
          <header className="flex items-center justify-between border-b border-border px-6 py-4">
            <h2 className="text-lg font-medium">Reading Settings</h2>
            <button
              type="button"
              onClick={props.onClose}
              className="rounded-lg p-2 transition-colors hover:bg-secondary"
              aria-label="Close settings"
            >
              <RiCloseLine size={20} />
            </button>
          </header>

          {/* Content */}
          <div className="flex-1 space-y-8 overflow-y-auto p-6">
            {/* Font Family */}
            <section>
              <div className="mb-4 flex items-center gap-2">
                <RiFontFamily size={16} className="text-primary" />
                <h3 className="text-sm font-medium uppercase tracking-wider text-muted-foreground">
                  Font Family
                </h3>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {FONT_OPTIONS.map((font) => (
                  <button
                    key={font}
                    type="button"
                    onClick={() => props.onFontFamilyChange(font)}
                    className={cn(
                      "flex flex-col items-center gap-2 rounded-lg border p-4 transition-all",
                      props.fontFamily === font
                        ? "border-primary bg-primary/10"
                        : "border-border hover:border-primary/50",
                    )}
                  >
                    <span className="text-xs">{font}</span>
                  </button>
                ))}
              </div>
            </section>

            {/* Font Size */}
            <section>
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <RiFontSize2 size={16} className="text-primary" />
                  <h3 className="text-sm font-medium uppercase tracking-wider text-muted-foreground">
                    Font Size
                  </h3>
                </div>
                <span className="text-sm text-muted-foreground">
                  {props.fontSize}px
                </span>
              </div>
              <input
                type="range"
                min={16}
                max={30}
                step={1}
                value={props.fontSize}
                onChange={(e) =>
                  props.onFontSizeChange(Number(e.target.value))
                }
                className={cn(
                  "h-2 w-full cursor-pointer appearance-none rounded-full bg-secondary",
                  sliderThumbClasses,
                )}
              />
              <div className="mt-2 flex justify-between text-xs text-muted-foreground">
                <span>Small</span>
                <span>Large</span>
              </div>
            </section>

            {/* Line Height */}
            <section>
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <RiLineHeight size={16} className="text-primary" />
                  <h3 className="text-sm font-medium uppercase tracking-wider text-muted-foreground">
                    Line Height
                  </h3>
                </div>
                <span className="text-sm text-muted-foreground">
                  {props.lineHeight.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={1.45}
                max={2.2}
                step={0.05}
                value={props.lineHeight}
                onChange={(e) =>
                  props.onLineHeightChange(Number(e.target.value))
                }
                className={cn(
                  "h-2 w-full cursor-pointer appearance-none rounded-full bg-secondary",
                  sliderThumbClasses,
                )}
              />
              <div className="mt-2 flex justify-between text-xs text-muted-foreground">
                <span>Compact</span>
                <span>Spacious</span>
              </div>
            </section>
          </div>
        </div>
      </aside>
    </>
  );
}
