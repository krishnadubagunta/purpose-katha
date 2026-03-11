import { ApiServiceError } from '../errors.js';
import { journeySchema } from '../schemas/journey.js';
export const upsertJourney = async (store, bookId, payload) => {
    const ingestion = await store.getIngestion(bookId);
    if (!ingestion) {
        throw new ApiServiceError('book not found', 'BOOK_NOT_FOUND', 404);
    }
    const parsed = journeySchema.safeParse(payload);
    if (!parsed.success) {
        throw new ApiServiceError('invalid journey payload', 'VALIDATION_INVALID_JOURNEY');
    }
    return store.upsertJourney(bookId, parsed.data);
};
export const getJourney = async (store, bookId, userId) => {
    const ingestion = await store.getIngestion(bookId);
    if (!ingestion) {
        throw new ApiServiceError('book not found', 'BOOK_NOT_FOUND', 404);
    }
    const journey = await store.getJourney(bookId, userId);
    if (!journey) {
        throw new ApiServiceError('journey not found for user/book', 'JOURNEY_NOT_FOUND', 404);
    }
    return journey;
};
