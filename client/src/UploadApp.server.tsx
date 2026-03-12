import { PageFrameServer } from "./components/PageFrame.server.js";
import { AppHeaderServer } from "./components/AppHeader.server.js";

export const UploadSsrScreen = () => (
  <PageFrameServer>
    <AppHeaderServer activeRoute="upload" themeId="theme-upload" />

    <main className="mx-auto max-w-4xl px-4 pb-10">
      <section className="rounded-3xl border border-zinc-200 bg-white/85 p-6 shadow-soft dark:border-zinc-700 dark:bg-zinc-900/80">
        <p className="mb-4 text-sm text-zinc-600 dark:text-zinc-300">
          Upload EPUB, PDF, or DOCX files to queue ingestion on the server.
        </p>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <div className="w-full">
            <label
              className="mb-2 block text-sm font-medium text-zinc-700 dark:text-zinc-300"
              htmlFor="book-upload-screen"
            >
              Book file
            </label>
            <input
              accept=".epub,.pdf,.docx"
              className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-zinc-900 file:px-3 file:py-1.5 file:text-white dark:border-zinc-700 dark:bg-zinc-950 dark:file:bg-zinc-100 dark:file:text-zinc-900"
              id="book-upload-screen"
              type="file"
            />
          </div>
          <button
            className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-zinc-400"
            type="button"
            disabled
          >
            Upload to Server
          </button>
        </div>
      </section>
    </main>
  </PageFrameServer>
);
