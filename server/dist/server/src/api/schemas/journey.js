import { z } from 'zod';
export const journeySchema = z.object({
    userId: z.string().min(1),
    contentType: z.enum(['full', 'abridged', 'bitesize']),
    event: z.enum(['start', 'continue', 'switch', 'complete']),
    progress: z.number().min(0).max(100).optional(),
    position: z.string().max(500).optional()
});
export const generatedContentTypeSchema = z.enum(['abridged', 'bitesize']);
