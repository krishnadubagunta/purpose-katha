import { createTRPCClient, httpBatchLink } from '@trpc/client'
import superjson from 'superjson'
import { makeRoute, ROUTES } from './routes'
import type { AppRouter } from './server/trpc/router'

export function createTRPCVanillaClient() {
  return createTRPCClient<AppRouter>({
    links: [
      httpBatchLink({
        url: makeRoute(ROUTES.API_TRPC),
        transformer: superjson,
      }),
    ],
  })
}

export type { AppRouter }
