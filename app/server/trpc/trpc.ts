import { initTRPC, TRPCError } from '@trpc/server'
import superjson from 'superjson'
import { ApiServiceError } from '../errors'
import type { Context } from './context'

const t = initTRPC.context<Context>().create({
  transformer: superjson,
})

const errorHandlingMiddleware = t.middleware(async ({ next }) => {
  try {
    return await next()
  } catch (error) {
    if (error instanceof ApiServiceError) {
      const codeMap: Record<number, TRPCError['code']> = {
        404: 'NOT_FOUND',
        409: 'CONFLICT',
        410: 'NOT_FOUND',
        413: 'PAYLOAD_TOO_LARGE',
      }
      throw new TRPCError({
        code: codeMap[error.status] ?? 'BAD_REQUEST',
        message: error.message,
        cause: error,
      })
    }
    throw error
  }
})

export const router = t.router
export const publicProcedure = t.procedure.use(errorHandlingMiddleware)
