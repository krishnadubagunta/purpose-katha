import { IngestionStore } from '../db/store'
import { IngestionWorker } from '../worker/ingestion-worker'

type Singletons = { store: IngestionStore; worker: IngestionWorker }

declare global {
  // eslint-disable-next-line no-var
  var __ingestionSingletons: Promise<Singletons> | undefined
}

function initSingletons(): Promise<Singletons> {
  if (!globalThis.__ingestionSingletons) {
    globalThis.__ingestionSingletons = (async () => {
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
  return globalThis.__ingestionSingletons
}

export type Context = Awaited<ReturnType<typeof initSingletons>>

export async function getServerSingletons() {
  return initSingletons()
}

export async function createContext(): Promise<Context> {
  return initSingletons()
}
