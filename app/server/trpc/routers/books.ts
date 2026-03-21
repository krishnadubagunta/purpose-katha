import { z } from 'zod'
import { router, publicProcedure } from '../trpc'
import { getBookChapterWindow } from '../../api-services/books.service'

export const booksRouter = router({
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
