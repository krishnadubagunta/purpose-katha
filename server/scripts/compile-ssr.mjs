import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "..", "..");
const clientNodeModules = path.resolve(repoRoot, "client", "node_modules");

const babelCorePath = path.resolve(
  clientNodeModules,
  "@babel/core",
  "lib",
  "index.js",
);
const presetSolidPath = path.resolve(
  clientNodeModules,
  "babel-preset-solid",
  "index.js",
);
const presetTypescriptPath = path.resolve(
  clientNodeModules,
  "@babel/preset-typescript",
  "lib",
  "index.js",
);

const babel = await import(pathToFileURL(babelCorePath).href);
const presetSolidMod = await import(pathToFileURL(presetSolidPath).href);
const presetTypescriptMod = await import(
  pathToFileURL(presetTypescriptPath).href
);

const presetSolid = presetSolidMod.default ?? presetSolidMod;
const presetTypescript = presetTypescriptMod.default ?? presetTypescriptMod;

const files = [
  {
    src: path.resolve(repoRoot, "client/src/components/AppHeader.server.tsx"),
    out: path.resolve(
      repoRoot,
      "server/dist/client/src/components/AppHeader.server.js",
    ),
  },
  {
    src: path.resolve(repoRoot, "client/src/components/BookCard.server.tsx"),
    out: path.resolve(
      repoRoot,
      "server/dist/client/src/components/BookCard.server.js",
    ),
  },
  {
    src: path.resolve(repoRoot, "client/src/components/PageFrame.server.tsx"),
    out: path.resolve(
      repoRoot,
      "server/dist/client/src/components/PageFrame.server.js",
    ),
  },
  {
    src: path.resolve(repoRoot, "client/src/LibraryApp.server.tsx"),
    out: path.resolve(repoRoot, "server/dist/client/src/LibraryApp.server.js"),
  },
  {
    src: path.resolve(repoRoot, "client/src/ReaderApp.server.tsx"),
    out: path.resolve(repoRoot, "server/dist/client/src/ReaderApp.server.js"),
  },
  {
    src: path.resolve(repoRoot, "client/src/UploadApp.server.tsx"),
    out: path.resolve(repoRoot, "server/dist/client/src/UploadApp.server.js"),
  },
];

for (const file of files) {
  const result = await babel.transformFileAsync(file.src, {
    babelrc: false,
    configFile: false,
    presets: [
      [presetTypescript, { allExtensions: true, isTSX: true }],
      [presetSolid, { generate: "ssr", hydratable: true }],
    ],
    sourceMaps: false,
    sourceType: "module",
  });

  if (!result?.code) {
    throw new Error(`Failed to compile SSR component: ${file.src}`);
  }

  await mkdir(path.dirname(file.out), { recursive: true });
  await writeFile(file.out, result.code, "utf8");
}

console.log("compiled solid SSR components for server runtime");
