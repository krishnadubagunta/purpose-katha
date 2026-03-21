import { IngestionStore } from '../db/store'
import { IngestionWorker } from '../worker/ingestion-worker'

let store: IngestionStore | null = null
let worker: IngestionWorker | null = null

export async function getServerSingletons() {
  if (!store) {
    store = new IngestionStore()
    await store.connect()
    worker = new IngestionWorker(store)
    await worker.bootstrap()

    const shutdown = async () => {
      if (store) {
        await store.disconnect()
      }
      process.exit(0)
    }

    process.on('SIGINT', shutdown)
    process.on('SIGTERM', shutdown)
  }
  return { store, worker: worker! }
}

export type Context = Awaited<ReturnType<typeof getServerSingletons>>

export async function createContext(): Promise<Context> {
  return getServerSingletons()
}
