import type { createTRPCOptionsProxy } from '@trpc/tanstack-react-query'
import type { AppRouter } from './server/trpc/router'

export type TRPCOptionsProxy = ReturnType<typeof createTRPCOptionsProxy<AppRouter>>
