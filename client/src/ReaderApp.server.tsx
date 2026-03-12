import { PageFrameServer } from "./components/PageFrame.server.js";
import { AppHeaderServer } from "./components/AppHeader.server.js";

export const ReaderSsrScreen = (_props: { bookId?: string }) => (
  <PageFrameServer>
    <AppHeaderServer activeRoute="library" themeId="theme-reader" />

    <main className="mx-auto w-[92vw] max-w-none px-3 pb-4">
      <section className="grid min-h-[calc(100vh-10rem)] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden">
        <header className="px-4 py-2">
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
            <h2 className="min-w-0 truncate text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Reader
            </h2>

            <div className="flex min-w-0 flex-col items-center gap-1">
              <div className="text-xs text-zinc-700 dark:text-zinc-300">
                Reading progress
              </div>
              <span className="h-1 w-36 max-w-full rounded bg-zinc-200 dark:bg-zinc-700">
                <span className="block h-1 w-0 rounded bg-emerald-500" />
              </span>
            </div>

            <div className="flex items-center justify-end gap-2">
              <div className="inline-flex items-center gap-1 text-xs">
                <button
                  className="px-2 py-1 text-zinc-900 underline underline-offset-4 dark:text-zinc-100"
                  type="button"
                >
                  full
                </button>
                <button
                  className="px-2 py-1 text-zinc-500 dark:text-zinc-400"
                  type="button"
                >
                  abriged
                </button>
                <button
                  className="px-2 py-1 text-zinc-500 dark:text-zinc-400"
                  type="button"
                >
                  bite
                </button>
              </div>
              <button
                className="inline-flex h-7 items-center px-2 text-xs"
                type="button"
              >
                Settings
              </button>
              <button
                className="inline-flex h-7 w-7 items-center justify-center p-0 text-xs"
                type="button"
              >
                {"<"}
              </button>
              <span className="min-w-[72px] text-center text-xs text-zinc-500 dark:text-zinc-400">
                1 / 1
              </span>
              <button
                className="inline-flex h-7 w-7 items-center justify-center p-0 text-xs"
                type="button"
              >
                {">"}
              </button>
            </div>
          </div>
        </header>

        <section className="min-h-0 overflow-hidden px-4 py-2">
          <div className="mx-auto max-w-3xl text-zinc-700 dark:text-zinc-300">
            <article className="space-y-4">
              <h3 className="text-[1.25rem] font-semibold leading-tight text-zinc-900 dark:text-zinc-100">
                Reader preview
              </h3>
              <p>
                The hydrated client calculates chapter pages from the viewport
                height and swaps pages without scrolling.
              </p>
              <p>
                This server-rendered shell stays static and only mirrors the
                same clipped reading surface.
              </p>
              <blockquote className="mx-auto my-8 max-w-prose text-center text-xl italic leading-relaxed text-zinc-700 dark:text-zinc-300">
                "The only way to do great work is to love what you do." - Steve
                Jobs
              </blockquote>
            </article>
          </div>
        </section>

        <footer className="px-4 py-1">
          <div className="text-[11px] text-zinc-600 dark:text-zinc-300">
            Annotation actions are available here.
          </div>
        </footer>
      </section>
    </main>
  </PageFrameServer>
);
