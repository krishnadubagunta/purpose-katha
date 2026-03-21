import { IngestionStore } from '../db/store'
import { IngestionWorker } from '../worker/ingestion-worker'

let initPromise: Promise<{ store: IngestionStore; worker: IngestionWorker }> | null = null

function initSingletons() {
  if (!initPromise) {
    initPromise = (async () => {
      const store = new IngestionStore()
      await store.connect()
      const worker = new IngestionWorker(store)
      await worker.bootstrap()

      const shutdown = async () => {
        await store.disconnect()
        process.exit(0)
      }

      process.on('SIGINT', shutdown)
      process.on('SIGTERM', shutdown)

      return { store, worker }
    })()
  }
  return initPromise
}

export type Context = Awaited<ReturnType<typeof initSingletons>>

export async function getServerSingletons() {
  return initSingletons()
}

export async function createContext(): Promise<Context> {
  return initSingletons()
}
