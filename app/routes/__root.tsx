import type { QueryClient } from '@tanstack/react-query'
import type { TRPCClient } from '@trpc/client'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { createRootRouteWithContext, HeadContent, Outlet, Scripts } from '@tanstack/react-router'
import { NotFound } from '../components/NotFound'
import { ThemeProvider } from '../components/theme-provider'
import type { AppRouter } from '../trpc'
import type { TRPCOptionsProxy } from '../trpc-react'
import '../styles.css'

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient
  trpcClient: TRPCClient<AppRouter>
  trpcOptions: TRPCOptionsProxy
}>()({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Katha - PurposeAI' },
    ],
  }),
  component: RootComponent,
  notFoundComponent: NotFound,
})

function RootComponent() {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <Outlet />
        </ThemeProvider>
        <Scripts />
        <ReactQueryDevtools buttonPosition="bottom-left" />
      </body>
    </html>
  )
}
