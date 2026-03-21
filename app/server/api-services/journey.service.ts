import { IngestionStore } from '../db/store'
import { ApiServiceError } from '../errors'
import { journeySchema } from '../schemas/journey'

/**
 * Process Layer — Journey domain.
 *
 * Cross-domain calls (ingestion existence check) go through the tRPC
 * experience layer via a server-side caller to enforce layer boundaries.
 */

const getIngestionsCaller = async () => {
  const { getServerCaller } = await import('../trpc/router')
  const caller = await getServerCaller()
  return caller.ingestions
}

export const upsertJourney = async (store: IngestionStore, bookId: string, payload: unknown) => {
  // Cross-domain: verify book exists via ingestions experience layer
  await getIngestionsCaller().then((ingestions) => ingestions.get({ id: bookId }))

  const parsed = journeySchema.safeParse(payload)
  if (!parsed.success) {
    throw new ApiServiceError('invalid journey payload', 'VALIDATION_INVALID_JOURNEY')
  }

  return store.upsertJourney(bookId, parsed.data)
}

export const getJourney = async (store: IngestionStore, bookId: string, userId: string) => {
  // Cross-domain: verify book exists via ingestions experience layer
  await getIngestionsCaller().then((ingestions) => ingestions.get({ id: bookId }))

  const journey = await store.getJourney(bookId, userId)
  if (!journey) {
    throw new ApiServiceError('journey not found for user/book', 'JOURNEY_NOT_FOUND', 404)
  }

  return journey
}
