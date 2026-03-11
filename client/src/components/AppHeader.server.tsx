const tabClass = (active: boolean): string =>
  active
    ? "rounded-xl px-4 py-2 text-sm font-medium transition bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
    : "rounded-xl px-4 py-2 text-sm font-medium transition bg-zinc-200/80 text-zinc-700 hover:bg-zinc-300 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700";

export const AppHeaderServer = (props: {
  activeRoute: "library" | "upload";
  themeId: string;
}) => (
  <header className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between">
    <div>
      <p className="text-xs uppercase tracking-[0.24em] text-zinc-500 dark:text-zinc-400">
        PurposeAI
      </p>
      <h1 className="mt-2 text-2xl font-semibold">Katha</h1>
    </div>

    <div className="flex flex-wrap items-center gap-2">
      <a className={tabClass(props.activeRoute === "library")} href="/library">
        Library
      </a>
      <a className={tabClass(props.activeRoute === "upload")} href="/upload">
        Upload
      </a>

      <label className="sr-only" htmlFor={props.themeId}>
        Theme mode
      </label>
      <select
        className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
        id={props.themeId}
        defaultValue="system"
      >
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </div>
  </header>
);
