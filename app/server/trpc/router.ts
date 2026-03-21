import { router } from './trpc'
import { ingestionsRouter } from './routers/ingestions'
import { booksRouter } from './routers/books'
import { journeyRouter } from './routers/journey'
import { createContext } from './context'

export const appRouter = router({
  ingestions: ingestionsRouter,
  books: booksRouter,
  journey: journeyRouter,
})

export type AppRouter = typeof appRouter

export async function getServerCaller() {
  const ctx = await createContext()
  return appRouter.createCaller(ctx)
}
