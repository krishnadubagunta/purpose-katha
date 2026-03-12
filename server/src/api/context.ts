import { IngestionStore } from '../db/store.js';
import { IngestionWorker } from '../worker/ingestion-worker.js';

export interface ApiContext {
  store: IngestionStore;
  worker: IngestionWorker;
}
