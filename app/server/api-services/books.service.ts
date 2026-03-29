import { IngestionStore } from '../db/store'
import { ApiServiceError } from '../errors'

/**
 * Process Layer — Books domain.
 *
 * Cross-domain calls (ingestion existence check) go through the tRPC
 * experience layer via a server-side caller to enforce layer boundaries.
 */

type BookContentEntry = {
  contentKey: string
  body: string | Array<Record<string, unknown>>
}

type ReaderContentMode = 'full' | 'abridged' | 'bite' | 'meta'

type ReaderChapterWindowItem = {
  index: number
  relative: number
  contentKey: string
  title: string
  body: string | Array<Record<string, unknown>>
}

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value))

const parseInteger = (raw: string | undefined, fallback: number, min: number, max: number): number => {
  if (raw === undefined) {
    return fallback
  }

  const parsed = Number.parseInt(raw, 10)
  if (!Number.isFinite(parsed)) {
    throw new ApiServiceError('query parameter must be an integer', 'VALIDATION_BAD_QUERY_PARAM')
  }

  return clamp(parsed, min, max)
}

const parseContentMode = (raw: string | undefined): ReaderContentMode => {
  if (!raw) {
    return 'full'
  }

  const normalized = raw.trim().toLowerCase()
  if (normalized === 'full') {
    return 'full'
  }
  if (normalized === 'abridged' || normalized === 'abriged') {
    return 'abridged'
  }
  if (normalized === 'bite' || normalized === 'bitesize') {
    return 'bite'
  }

  throw new ApiServiceError('type must be full, abridged, or bite', 'VALIDATION_BAD_QUERY_PARAM')
}

const sortContentEntries = (entries: BookContentEntry[]): BookContentEntry[] => {
  return [...entries].sort((left, right) => {
    const leftNum = Number.parseInt(left.contentKey, 10)
    const rightNum = Number.parseInt(right.contentKey, 10)
    const leftIsNum = Number.isFinite(leftNum)
    const rightIsNum = Number.isFinite(rightNum)

    if (leftIsNum && rightIsNum) {
      return leftNum - rightNum
    }

    if (leftIsNum) {
      return -1
    }

    if (rightIsNum) {
      return 1
    }

    return left.contentKey.localeCompare(right.contentKey, undefined, { numeric: true, sensitivity: 'base' })
  })
}

const bodyToLines = (body: string | Array<Record<string, unknown>>): string[] => {
  if (typeof body === 'string') {
    return body.split('\n').map((line) => line.trim())
  }

  return body.flatMap((block) => {
    if (typeof block.content === 'string') {
      return [block.content.trim()]
    }

    if (Array.isArray(block.items)) {
      return block.items.filter((item): item is string => typeof item === 'string').map((item) => item.trim())
    }

    return []
  })
}

const chapterTitleFromBody = (body: string | Array<Record<string, unknown>>, chapterNumber: number): string => {
  const firstLine = bodyToLines(body).find((line) => line.length > 0)

  if (!firstLine) {
    return `Chapter ${chapterNumber}`
  }

  const cleanLine = firstLine.replace(/^#+\s*/, '')
  if (cleanLine.length <= 80) {
    return cleanLine
  }

  return `${cleanLine.slice(0, 80)}...`
}

const parseStoredContent = (bookContentJson: string, type: ReaderContentMode): BookContentEntry[] => {
  let contentByKey: Record<string, unknown>
  try {
    contentByKey = JSON.parse(bookContentJson) as Record<string, unknown>
  } catch {
    throw new ApiServiceError('book content is invalid', 'BOOK_CONTENT_INVALID', 500)
  }

  return sortContentEntries(
    Object.entries(contentByKey).reduce<BookContentEntry[]>((entries, [contentKey, rawBody]) => {
      if (typeof rawBody !== 'string') {
        return entries
      }

      try {
        const parsedBody = JSON.parse(rawBody) as unknown
        if (Array.isArray(parsedBody)) {
          entries.push({
            contentKey,
            body: parsedBody.filter(
              (entry): entry is Record<string, unknown> =>
                Boolean(entry) && typeof entry === 'object' && !Array.isArray(entry),
            ),
          })
          return entries
        }
      } catch {
        // Keep backwards compatibility with older flat-string content.
      }

      entries.push({ contentKey, body: rawBody })
      return entries
    }, []),
  )
}

const getIngestionsCaller = async () => {
  const { getServerCaller } = await import('../trpc/router')
  const caller = await getServerCaller()
  return caller.ingestions
}

export const listChapterTitles = async (
  store: IngestionStore,
  bookId: string,
): Promise<{ index: number; title: string }[]> => {
  const fullContentJson = await store.getBookContent(bookId, 'full')
  if (!fullContentJson) {
    return []
  }

  const fullEntries = parseStoredContent(fullContentJson, 'full')
  return fullEntries.map((entry, index) => ({
    index,
    title: chapterTitleFromBody(entry.body, index + 1),
  }))
}

export const listMetaSections = async (
  store: IngestionStore,
  bookId: string,
): Promise<{ contentKey: string; title: string }[]> => {
  const metaTitles = await store.getBookMetaTitles(bookId)
  if (Object.keys(metaTitles).length === 0) {
    return []
  }

  const metaContentJson = await store.getBookContent(bookId, 'meta')
  if (!metaContentJson) {
    return []
  }

  const metaEntries = parseStoredContent(metaContentJson, 'meta')
  return metaEntries.map((entry) => ({
    contentKey: entry.contentKey,
    title: metaTitles[entry.contentKey] ?? chapterTitleFromBody(entry.body, 0),
  }))
}

export const getMetaSection = async (
  store: IngestionStore,
  bookId: string,
  contentKey: string,
): Promise<{ contentKey: string; title: string; body: string | Array<Record<string, unknown>> }> => {
  const metaTitles = await store.getBookMetaTitles(bookId)
  const metaContentJson = await store.getBookContent(bookId, 'meta')
  if (!metaContentJson) {
    throw new ApiServiceError('meta content not found', 'META_CONTENT_NOT_FOUND', 404)
  }

  const metaEntries = parseStoredContent(metaContentJson, 'meta')
  const entry = metaEntries.find((e) => e.contentKey === contentKey)
  if (!entry) {
    throw new ApiServiceError('meta section not found', 'META_SECTION_NOT_FOUND', 404)
  }

  return {
    contentKey: entry.contentKey,
    title: metaTitles[entry.contentKey] ?? chapterTitleFromBody(entry.body, 0),
    body: entry.body,
  }
}

export const getBookChapterWindow = async (
  store: IngestionStore,
  bookId: string,
  indexInput: string | undefined,
  windowInput: string | undefined,
  typeInput: string | undefined,
) => {
  // Cross-domain: verify book exists via ingestions experience layer
  await getIngestionsCaller().then((ingestions) => ingestions.get({ id: bookId }))

  const type = parseContentMode(typeInput)
  const fullContentJson = await store.getBookContent(bookId, 'full')
  if (!fullContentJson) {
    throw new ApiServiceError('book content is not ready', 'BOOK_CONTENT_NOT_READY', 409)
  }

  const fullEntries = parseStoredContent(fullContentJson, 'full')
  if (fullEntries.length === 0) {
    throw new ApiServiceError('book content is empty', 'BOOK_CONTENT_EMPTY', 409)
  }

  const requestedEntriesByKey = new Map<string, string | Array<Record<string, unknown>>>()
  if (type !== 'full') {
    const requestedContentJson = await store.getBookContent(bookId, type)
    if (requestedContentJson) {
      for (const entry of parseStoredContent(requestedContentJson, type)) {
        requestedEntriesByKey.set(entry.contentKey, entry.body)
      }
    }
  }

  const contentEntries = fullEntries.map((entry) => ({
    contentKey: entry.contentKey,
    titleBody: entry.body,
    body: type === 'full' ? entry.body : (requestedEntriesByKey.get(entry.contentKey) ?? entry.body),
  }))

  const window = parseInteger(windowInput, 1, 1, 1)
  const requestedIndex = parseInteger(indexInput, 0, 0, contentEntries.length - 1)
  const currentIndex = clamp(requestedIndex, 0, contentEntries.length - 1)

  const startIndex = Math.max(0, currentIndex - window)
  const endIndex = Math.min(contentEntries.length - 1, currentIndex + window)

  const items: ReaderChapterWindowItem[] = []
  for (let index = startIndex; index <= endIndex; index += 1) {
    const entry = contentEntries[index]
    items.push({
      index,
      relative: index - currentIndex,
      contentKey: entry.contentKey,
      title: chapterTitleFromBody(entry.titleBody, index + 1),
      body: entry.body,
    })
  }

  return {
    bookId,
    currentIndex,
    totalChapters: contentEntries.length,
    window,
    type,
    items,
  }
}
