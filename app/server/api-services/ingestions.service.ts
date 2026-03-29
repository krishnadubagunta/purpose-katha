import { mkdir, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { config } from '../config'
import { IngestionStore } from '../db/store'
import type { ContentType, IngestionRecord, IngestionStatus } from '../types/ingestion'
import { ApiServiceError } from '../errors'
import { generatedContentTypeSchema } from '../schemas/journey'
import { buildIngestionListItems } from './ingestion-list.service'
import { parseWithKatha } from '../services/katha'
import { extractContentMap, extractContentAndMeta, enqueueChapterTasks, rebuildContentMap } from './processing.service'

const allowedExtensions = new Set(['epub', 'pdf', 'docx'])

export const queueIngestion = async (
  store: IngestionStore,
  fileInput: unknown,
): Promise<{
  ingestionId: string
  bookId: string
  status: IngestionStatus
}> => {
  const file = Array.isArray(fileInput) ? fileInput[0] : fileInput

  if (!(file instanceof File)) {
    throw new ApiServiceError('`file` is required in multipart form-data', 'VALIDATION_FILE_MISSING')
  }

  if (file.size <= 0) {
    throw new ApiServiceError('uploaded file is empty', 'VALIDATION_EMPTY_FILE')
  }

  if (file.size > config.MAX_UPLOAD_BYTES) {
    throw new ApiServiceError('uploaded file exceeds configured limit', 'VALIDATION_FILE_TOO_LARGE', 413)
  }

  const fileName = file.name || 'upload.bin'
  const ext = path.extname(fileName).toLowerCase().replace('.', '')
  if (!allowedExtensions.has(ext)) {
    throw new ApiServiceError('unsupported file type. Allowed: epub, pdf, docx', 'VALIDATION_UNSUPPORTED_FILETYPE')
  }

  const ingestionId = crypto.randomUUID()
  await mkdir(config.UPLOAD_DIR, { recursive: true })
  const tempPath = path.join(config.UPLOAD_DIR, `${ingestionId}.${ext}`)
  const bytes = Buffer.from(await file.arrayBuffer())
  await writeFile(tempPath, bytes)

  const now = new Date().toISOString()
  const record: IngestionRecord = {
    id: ingestionId,
    filename: fileName,
    filetype: ext,
    filePath: tempPath,
    title: null,
    author: null,
    coverImage: null,
    status: 'queued',
    error: null,
    createdAt: now,
    updatedAt: now,
  }

  await store.createIngestion(record)

  try {
    await store.updateStatus(ingestionId, 'processing')

    const parsed = await parseWithKatha(tempPath)
    const parsedJson = JSON.stringify(parsed)
    await store.storeParsedDocument(ingestionId, parsedJson)

    const { bodyContentMap, metaContentMap, metaTitles } = extractContentAndMeta(parsed)
    const bodyContentKeys = Object.keys(bodyContentMap)
    if (bodyContentKeys.length === 0) {
      throw new Error('parsed document content map is empty')
    }

    // Overwrite full content with body-only keys (exclude meta sections)
    const serializedBodyMap: Record<string, string> = {}
    for (const [key, value] of Object.entries(bodyContentMap)) {
      serializedBodyMap[key] = typeof value === 'string' ? value : JSON.stringify(value)
    }
    await store.replaceFullContent(ingestionId, serializedBodyMap)

    // Store meta sections separately
    if (Object.keys(metaContentMap).length > 0) {
      const serializedMetaMap: Record<string, string> = {}
      for (const [key, value] of Object.entries(metaContentMap)) {
        serializedMetaMap[key] = typeof value === 'string' ? value : JSON.stringify(value)
      }
      await store.storeMetaContent(ingestionId, serializedMetaMap, metaTitles)
    }

    try { await unlink(tempPath) } catch { /* already removed */ }

    await store.updateStatus(ingestionId, 'parsed')
    await enqueueChapterTasks(store, ingestionId, bodyContentKeys)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unknown ingestion failure'
    try { await unlink(tempPath) } catch { /* already removed */ }
    await store.updateStatus(ingestionId, 'failed', message)
    throw new ApiServiceError(message, 'INGESTION_PARSE_FAILED')
  }

  return {
    ingestionId,
    bookId: ingestionId,
    status: 'parsed',
  }
}

export const requeueIngestion = async (
  store: IngestionStore,
  id: string,
): Promise<{
  ingestionId: string
  bookId: string
  status: IngestionStatus
}> => {
  const ingestion = await store.getIngestion(id)
  if (!ingestion) {
    throw new ApiServiceError('ingestion not found', 'INGESTION_NOT_FOUND', 404)
  }

  if (ingestion.status === 'processing') {
    throw new ApiServiceError('ingestion is already processing', 'INGESTION_ALREADY_PROCESSING', 409)
  }

  const fullContentJson = await store.getBookContent(id, 'full')
  if (!fullContentJson) {
    await store.deleteIngestion(id)
    throw new ApiServiceError(
      'Source file is no longer available and no parsed content exists. The book has been removed.',
      'INGESTION_NO_CONTENT',
      410,
    )
  }

  const contentMap = rebuildContentMap(fullContentJson)
  const contentKeys = Object.keys(contentMap)

  await store.updateStatus(id, 'parsed', null)
  await enqueueChapterTasks(store, id, contentKeys)

  return {
    ingestionId: id,
    bookId: id,
    status: 'parsed',
  }
}

export const listIngestions = async (store: IngestionStore) => ({
  items: await buildIngestionListItems(store),
})

export const getIngestionStatus = async (store: IngestionStore, id: string) => {
  const ingestion = await store.getIngestion(id)
  if (!ingestion) {
    throw new ApiServiceError('ingestion not found', 'INGESTION_NOT_FOUND', 404)
  }

  return {
    ingestionId: ingestion.id,
    bookId: ingestion.id,
    title: ingestion.title,
    status: ingestion.status,
    filetype: ingestion.filetype,
    filename: ingestion.filename,
    coverImage: ingestion.coverImage,
    error: ingestion.error,
    createdAt: ingestion.createdAt,
    updatedAt: ingestion.updatedAt,
  }
}

export const getParsedDocument = async (store: IngestionStore, id: string): Promise<unknown> => {
  const ingestion = await store.getIngestion(id)
  if (!ingestion) {
    throw new ApiServiceError('ingestion not found', 'INGESTION_NOT_FOUND', 404)
  }

  const parsed = await store.getParsedDocument(id)
  if (!parsed) {
    throw new ApiServiceError('parsed document not ready', 'PARSED_NOT_READY', 409)
  }

  return JSON.parse(parsed)
}

export const deleteIngestion = async (store: IngestionStore, id: string) => {
  const ingestion = await store.getIngestion(id)
  if (!ingestion) {
    throw new ApiServiceError('ingestion not found', 'INGESTION_NOT_FOUND', 404)
  }

  await store.deleteIngestion(id)
  return { deleted: true, ingestionId: id }
}

export const getGeneratedContent = async (store: IngestionStore, id: string, typeInput: string) => {
  const parsedType = generatedContentTypeSchema.safeParse(typeInput)
  if (!parsedType.success) {
    throw new ApiServiceError('content type must be abridged or bitesize', 'VALIDATION_BAD_CONTENT_TYPE')
  }

  const ingestion = await store.getIngestion(id)
  if (!ingestion) {
    throw new ApiServiceError('ingestion not found', 'INGESTION_NOT_FOUND', 404)
  }

  const type = parsedType.data as ContentType
  const content = await store.getGeneratedContent(id, type)
  if (!content) {
    throw new ApiServiceError('requested content is not ready', 'CONTENT_NOT_READY', 409)
  }

  return {
    ingestionId: id,
    bookId: id,
    type,
    content,
  }
}
