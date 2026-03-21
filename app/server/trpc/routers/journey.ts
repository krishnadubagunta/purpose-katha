import { z } from 'zod'
import { router, publicProcedure } from '../trpc'
import { upsertJourney, getJourney } from '../../api-services/journey.service'

export const journeyRouter = router({
  upsert: publicProcedure
    .input(
      z.object({
        bookId: z.string().min(1),
        payload: z.object({
          userId: z.string().min(1),
          contentType: z.enum(['full', 'abridged', 'bitesize']),
          event: z.enum(['start', 'continue', 'switch', 'complete']),
          progress: z.number().min(0).max(100).optional(),
          position: z.string().max(500).optional(),
        }),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return upsertJourney(ctx.store, input.bookId, input.payload)
    }),

  get: publicProcedure
    .input(
      z.object({
        bookId: z.string().min(1),
        userId: z.string().min(1),
      }),
    )
    .query(async ({ ctx, input }) => {
      return getJourney(ctx.store, input.bookId, input.userId)
    }),
})
