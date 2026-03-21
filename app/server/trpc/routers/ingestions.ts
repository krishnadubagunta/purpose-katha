import { z } from 'zod'
import { router, publicProcedure } from '../trpc'
import {
  listIngestions,
  getIngestionStatus,
  getParsedDocument,
  getGeneratedContent,
  requeueIngestion,
} from '../../api-services/ingestions.service'

export const ingestionsRouter = router({
  list: publicProcedure.query(async ({ ctx }) => {
    return listIngestions(ctx.store)
  }),

  get: publicProcedure.input(z.object({ id: z.string().min(1) })).query(async ({ ctx, input }) => {
    return getIngestionStatus(ctx.store, input.id)
  }),

  getParsed: publicProcedure.input(z.object({ id: z.string().min(1) })).query(async ({ ctx, input }) => {
    return getParsedDocument(ctx.store, input.id)
  }),

  getContent: publicProcedure
    .input(z.object({ id: z.string().min(1), type: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      return getGeneratedContent(ctx.store, input.id, input.type)
    }),

  requeue: publicProcedure.input(z.object({ id: z.string().min(1) })).mutation(async ({ ctx, input }) => {
    return requeueIngestion(ctx.store, ctx.worker, input.id)
  }),

  delete: publicProcedure.input(z.object({ id: z.string().min(1) })).mutation(async ({ ctx, input }) => {
    const ingestion = await ctx.store.getIngestion(input.id)
    if (!ingestion) {
      throw new (await import('../../errors')).ApiServiceError('ingestion not found', 'INGESTION_NOT_FOUND', 404)
    }
    await ctx.store.deleteIngestion(input.id)
    return { deleted: true, ingestionId: input.id }
  }),
})
