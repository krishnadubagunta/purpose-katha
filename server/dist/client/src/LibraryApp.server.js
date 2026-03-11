import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { AppHeaderServer } from "./components/AppHeader.server.js";
import { BookCardServer } from "./components/BookCard.server.js";
import { PageFrameServer } from "./components/PageFrame.server.js";
export const LibrarySsrScreen = (props) => (_jsxs(PageFrameServer, { children: [_jsx(AppHeaderServer, { activeRoute: "library", themeId: "theme-library" }), _jsx("main", { className: "mx-auto max-w-7xl px-4 pb-10", children: props.items.length > 0 ? (_jsx("section", { className: "grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3", children: props.items.map((item) => (_jsx(BookCardServer, { item: item }, item.ingestionId))) })) : (_jsx("section", { className: "rounded-3xl border border-zinc-200 bg-white/80 p-8 text-center text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900/80 dark:text-zinc-400", children: "No ingested books yet." })) })] }));
