import { z } from 'zod'
import { router, publicProcedure } from '../trpc'
import { getBookChapterWindow, getMetaSection, listChapterTitles, listMetaSections } from '../../api-services/books.service'

export const booksRouter = router({
  listChapterTitles: publicProcedure
    .input(z.object({ bookId: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      return listChapterTitles(ctx.store, input.bookId)
    }),

  listMetaSections: publicProcedure
    .input(z.object({ bookId: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      return listMetaSections(ctx.store, input.bookId)
    }),

  getMetaSection: publicProcedure
    .input(z.object({ bookId: z.string().min(1), contentKey: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      return getMetaSection(ctx.store, input.bookId, input.contentKey)
    }),

  getChapterWindow: publicProcedure
    .input(
      z.object({
        bookId: z.string().min(1),
        index: z.number().int().min(0).optional(),
        window: z.number().int().min(1).max(1).optional(),
        type: z.enum(['full', 'abridged', 'bite', 'bitesize']).optional(),
      }),
    )
    .query(async ({ ctx, input }) => {
      return getBookChapterWindow(
        ctx.store,
        input.bookId,
        input.index?.toString(),
        input.window?.toString(),
        input.type,
      )
    }),
})
