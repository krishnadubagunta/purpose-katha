import { Hono } from 'hono';
import { IngestionStore } from '../db/store.js';
import { IngestionWorker } from '../worker/ingestion-worker.js';
import { ApiContext } from './context.js';
import { healthHandler } from './handlers/health.handler.js';
import {
  createIngestionHandler,
  getContentHandler,
  getIngestionHandler,
  getParsedHandler,
  listIngestionsHandler,
  requeueIngestionHandler
} from './handlers/ingestions.handler.js';
import { getJourneyHandler, postJourneyHandler } from './handlers/journey.handler.js';
import { getBookChaptersHandler } from './handlers/books.handler.js';

export const buildRoutes = (store: IngestionStore, worker: IngestionWorker): Hono => {
  const app = new Hono();
  const api: ApiContext = { store, worker };

  app.get('/health', healthHandler);

  app.post('/api/v1/ingestions', createIngestionHandler(api));
  app.post('/api/v1/ingestions/:id/requeue', requeueIngestionHandler(api));
  app.get('/api/v1/ingestions', listIngestionsHandler(api));
  app.get('/api/v1/ingestions/:id', getIngestionHandler(api));
  app.get('/api/v1/ingestions/:id/parsed', getParsedHandler(api));
  app.get('/api/v1/ingestions/:id/content/:type', getContentHandler(api));

  app.post('/api/v1/books/:id/journey', postJourneyHandler(api));
  app.get('/api/v1/books/:id/journey/:userId', getJourneyHandler(api));
  app.get('/api/v1/books/:id/chapters', getBookChaptersHandler(api));

  return app;
};
