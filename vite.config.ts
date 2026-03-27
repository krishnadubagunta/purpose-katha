import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

const basePath = process.env.BASE_PATH || "";
const base = basePath ? `/${basePath}/` : "/";

export default defineConfig({
  base,
  define: {
    "import.meta.env.VITE_BASE_PATH": JSON.stringify(basePath),
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "app"),
    },
  },
  plugins: [
    tailwindcss(),
    ...tanstackStart({
      srcDirectory: "app",
    }),
  ],
});
