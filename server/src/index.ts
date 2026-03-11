import { access, readFile } from 'node:fs/promises';
import { constants as fsConstants } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { renderToString } from 'react-dom/server';
import { config } from './config.js';
import { buildIngestionListItems } from './api/services/ingestion-list.service.js';
import { buildRoutes } from './api/routes.js';
import { IngestionStore } from './db/store.js';
import { IngestionWorker } from './worker/ingestion-worker.js';

import { LibrarySsrScreen } from '../../client/src/LibraryApp.server.js';
import { ReaderSsrScreen } from '../../client/src/ReaderApp.server.js';
import { UploadSsrScreen } from '../../client/src/UploadApp.server.js';

const mimeByExt: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};

const contentTypeFor = (filePath: string): string => {
  const ext = path.extname(filePath).toLowerCase();
  return mimeByExt[ext] ?? 'application/octet-stream';
};

const injectAppShell = (template: string, initialIngestions: unknown, rootHtml?: string): string => {
  const payload = JSON.stringify({ initialIngestions }).replace(/</g, '\\u003c');
  const root = rootHtml === undefined ? '<div id="root"></div>' : `<div id="root">${rootHtml}</div>`;
  const replacement = `${root}<script>window.__APP_CONFIG__=${payload};</script>`;
  return template.replace('<div id="root"></div>', replacement);
};

const isReadable = async (targetPath: string): Promise<boolean> => {
  try {
    await access(targetPath, fsConstants.R_OK);
    return true;
  } catch {
    return false;
  }
};

const resolveClientDistRoot = async (): Promise<string | null> => {
  const moduleDir = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(process.cwd(), 'client/dist'),
    path.resolve(process.cwd(), '../client/dist'),
    path.resolve(moduleDir, '../../../../client/dist')
  ];

  for (const candidate of candidates) {
    if (await isReadable(path.resolve(candidate, 'index.html'))) {
      return candidate;
    }
  }

  return null;
};

const serveClientAsset = async (clientDistRoot: string, requestPath: string) => {
  const resolvedPath = path.resolve(clientDistRoot, requestPath);
  if (!resolvedPath.startsWith(clientDistRoot)) {
    return null;
  }

  try {
    const fileBody = await readFile(resolvedPath);
    return { fileBody, contentType: contentTypeFor(resolvedPath) };
  } catch {
    return null;
  }
};

type FrontendPageResult = { html: string } | { error: readonly [string, 404 | 500] };

const renderFrontendPage = async (opts: {
  clientDistRoot: string | null;
  store: IngestionStore;
  mode: 'library' | 'upload' | 'reader';
  bookId?: string;
}): Promise<FrontendPageResult> => {
  const { clientDistRoot, store, mode, bookId } = opts;

  if (!clientDistRoot) {
    return { error: ['Client bundle not found. Build /client first.', 404] as const };
  }

  let template: string;
  try {
    template = await readFile(path.resolve(clientDistRoot, 'index.html'), 'utf8');
  } catch (error) {
    console.error('failed to read client index.html', error);
    return { error: ['Client bundle not found. Build /client first.', 404] as const };
  }

  let items: Awaited<ReturnType<typeof buildIngestionListItems>>;
  try {
    items = await buildIngestionListItems(store);
  } catch (error) {
    console.error('failed to build ingestion list items for SSR', error);
    return { error: ['Failed to load library data.', 500] as const };
  }

  try {
    const rootHtml =
      mode === 'upload'
        ? renderToString(UploadSsrScreen())
        : mode === 'reader'
          ? renderToString(ReaderSsrScreen({ bookId }))
          : renderToString(LibrarySsrScreen({ items }));

    return { html: injectAppShell(template, items, rootHtml) };
  } catch (error) {
    console.error('failed to render SSR root', error);
    return { error: ['Failed to render app shell.', 500] as const };
  }
};

const main = async (): Promise<void> => {
  const store = new IngestionStore();
  await store.connect();

  const worker = new IngestionWorker(store);
  await worker.bootstrap();

  const clientDistRoot = await resolveClientDistRoot();

  const app = new Hono();
  app.route('/', buildRoutes(store, worker));

  app.get('/favicon.ico', async (c) => {
    if (!clientDistRoot) {
      return c.text('Client bundle not found. Build /client first.', 404);
    }

    const asset = await serveClientAsset(clientDistRoot, 'favicon.ico');
    if (!asset) {
      return c.notFound();
    }

    return c.body(asset.fileBody, 200, {
      'content-type': asset.contentType
    });
  });

  app.get('/static/*', async (c) => {
    if (!clientDistRoot) {
      return c.text('Client bundle not found. Build /client first.', 404);
    }

    const staticPath = c.req.path.slice(1);
    const asset = await serveClientAsset(clientDistRoot, staticPath);
    if (!asset) {
      return c.notFound();
    }

    return c.body(asset.fileBody, 200, {
      'content-type': asset.contentType
    });
  });

  app.get('/', (c) => c.redirect('/library', 302));

  app.get('/library', async (c) => {
    const page = await renderFrontendPage({ clientDistRoot, store, mode: 'library' });
    if ('error' in page) {
      return c.text(page.error[0], page.error[1]);
    }
    return c.html(page.html);
  });

  app.get('/upload', async (c) => {
    const page = await renderFrontendPage({ clientDistRoot, store, mode: 'upload' });
    if ('error' in page) {
      return c.text(page.error[0], page.error[1]);
    }
    return c.html(page.html);
  });

  app.get('/reader', async (c) => {
    const page = await renderFrontendPage({ clientDistRoot, store, mode: 'reader' });
    if ('error' in page) {
      return c.text(page.error[0], page.error[1]);
    }
    return c.html(page.html);
  });

  app.get('/reader/:bookId', async (c) => {
    const page = await renderFrontendPage({
      clientDistRoot,
      store,
      mode: 'reader',
      bookId: decodeURIComponent(c.req.param('bookId'))
    });
    if ('error' in page) {
      return c.text(page.error[0], page.error[1]);
    }
    return c.html(page.html);
  });

  app.notFound((c) => c.redirect('/library', 302));

  serve({
    fetch: app.fetch,
    port: config.PORT
  });

  console.log(`purposeai server listening on http://127.0.0.1:${config.PORT}`);

  const shutdown = async () => {
    await store.disconnect();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
};

main().catch((error) => {
  console.error('fatal server boot failure', error);
  process.exit(1);
});
