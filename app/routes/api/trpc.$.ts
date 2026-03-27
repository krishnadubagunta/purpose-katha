import { createFileRoute } from '@tanstack/react-router'
import { fetchRequestHandler } from '@trpc/server/adapters/fetch'
import { createContext } from '../../server/trpc/context'
import { makeRoute, ROUTES } from '../../routes'

const handler = async ({ request }: { request: Request }) => {
  const { appRouter } = await import('../../server/trpc/router')
  return fetchRequestHandler({
    endpoint: makeRoute(ROUTES.API_TRPC),
    req: request,
    router: appRouter,
    createContext,
  })
}

export const Route = createFileRoute('/api/trpc/$')({
  server: {
    handlers: {
      GET: handler,
      POST: handler,
    },
  },
})
