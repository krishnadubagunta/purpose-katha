import { QueryClient } from '@tanstack/react-query'
import { createRouter as createTanStackRouter } from '@tanstack/react-router'
import { routerWithQueryClient } from '@tanstack/react-router-with-query'
import { createTRPCOptionsProxy } from '@trpc/tanstack-react-query'
import { getBasePath } from './base-path'
import { routeTree } from './routeTree.gen'
import { createTRPCVanillaClient, type AppRouter } from './trpc'

export function getRouter() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: 1,
        gcTime: 5 * 60 * 1000,
        refetchOnReconnect: true,
      },
      mutations: {
        retry: 0,
      },
    },
  })

  const trpcClient = createTRPCVanillaClient()
  const trpcOptions = createTRPCOptionsProxy<AppRouter>({
    client: trpcClient,
    queryClient,
  })

  return routerWithQueryClient(
    createTanStackRouter({
      routeTree,
      basepath: getBasePath() || undefined,
      defaultPreload: 'intent',
      context: { queryClient, trpcClient, trpcOptions },
    }),
    queryClient,
  )
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
