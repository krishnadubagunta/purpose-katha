import { Link } from "react-router-dom";
import { ThemeModeSelect } from "./ThemeModeSelect";
import { cn } from "@/lib/utils";

export const AppHeader = (props: { activeRoute: "library" | "upload" }) => (
  <header className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between">
    <div>
      <p className="text-xs uppercase tracking-[0.24em] text-zinc-500 dark:text-zinc-400">
        PurposeAI
      </p>
      <h1 className="mt-2 text-2xl font-semibold">Katha</h1>
    </div>

    <div className="flex flex-wrap items-center gap-2">
      <Link
        className={cn(
          "rounded-xl px-4 py-2 text-sm font-medium transition",
          props.activeRoute === "library"
            ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
            : "bg-zinc-200/80 text-zinc-700 hover:bg-zinc-300 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700",
        )}
        to="/library"
      >
        Library
      </Link>
      <Link
        className={cn(
          "rounded-xl px-4 py-2 text-sm font-medium transition",
          props.activeRoute === "upload"
            ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
            : "bg-zinc-200/80 text-zinc-700 hover:bg-zinc-300 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700",
        )}
        to="/upload"
      >
        Upload
      </Link>
      <ThemeModeSelect />
    </div>
  </header>
);
