import type { IngestionListItem } from "./types.js";
import { AppHeaderServer } from "./components/AppHeader.server.js";
import { BookCardServer } from "./components/BookCard.server.js";
import { PageFrameServer } from "./components/PageFrame.server.js";

export const LibrarySsrScreen = (props: { items: IngestionListItem[] }) => (
  <PageFrameServer>
    <AppHeaderServer activeRoute="library" themeId="theme-library" />

    <main className="mx-auto max-w-7xl px-4 pb-10">
      {props.items.length > 0 ? (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {props.items.map((item) => (
            <BookCardServer key={item.ingestionId} item={item} />
          ))}
        </section>
      ) : (
        <section className="rounded-3xl border border-zinc-200 bg-white/80 p-8 text-center text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900/80 dark:text-zinc-400">
          No ingested books yet.
        </section>
      )}
    </main>
  </PageFrameServer>
);
