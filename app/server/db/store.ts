import { Database, aql } from 'arangojs'
import {
  type ContentType,
  type IngestionRecord,
  type IngestionStatus,
  type JourneyState,
  type JourneyUpdateInput,
} from '../types/ingestion'
import { config } from '../config'

type StoredContentType = 'full' | 'abridged' | 'bite' | 'meta'

const DOCUMENT_COLLECTIONS = [
  'ingestions',
  'books',
  'parsed_documents',
  'book_content',
  'users',
  'journeys',
  'journey_events',
  'task_queue',
] as const

const EDGE_COLLECTIONS = [
  'ingests',
  'parsed_from',
  'has_content',
  'reading',
  'logged',
  'for_book',
] as const

const GRAPH_NAME = 'purpose-katha'

const EDGE_DEFINITIONS = [
  { collection: 'ingests', from: ['ingestions'], to: ['books'] },
  { collection: 'parsed_from', from: ['parsed_documents'], to: ['ingestions'] },
  { collection: 'has_content', from: ['books'], to: ['book_content'] },
  { collection: 'reading', from: ['users'], to: ['books'] },
  { collection: 'logged', from: ['users'], to: ['journey_events'] },
  { collection: 'for_book', from: ['journey_events'], to: ['books'] },
]

const clampProgress = (value: number): number => {
  if (Number.isNaN(value)) {
    return 0
  }
  return Math.max(0, Math.min(100, value))
}

const normalizeGeneratedType = (type: ContentType): 'abridged' | 'bite' =>
  type === 'bitesize' ? 'bite' : 'abridged'

const parseDocument = (
  documentJson: string,
): {
  title: string | null
  author: string | null
  coverImage: string | null
  contentMap: Record<string, string>
} => {
  try {
    const parsed = JSON.parse(documentJson) as {
      title?: unknown
      author?: unknown
      cover_image?: unknown
      content?: unknown
    }

    const title = typeof parsed.title === 'string' && parsed.title.trim().length > 0 ? parsed.title : null
    const author = typeof parsed.author === 'string' && parsed.author.trim().length > 0 ? parsed.author : null
    const coverImage =
      typeof parsed.cover_image === 'string' && parsed.cover_image.trim().length > 0 ? parsed.cover_image : null

    const rawContent =
      parsed.content && typeof parsed.content === 'object' && !Array.isArray(parsed.content)
        ? (parsed.content as Record<string, unknown>)
        : {}

    const contentMap: Record<string, string> = {}
    for (const [contentKey, value] of Object.entries(rawContent)) {
      if (typeof value === 'string') {
        contentMap[contentKey] = value
        continue
      }

      if (Array.isArray(value)) {
        contentMap[contentKey] = JSON.stringify(value)
      }
    }

    return { title, author, coverImage, contentMap }
  } catch {
    return { title: null, author: null, coverImage: null, contentMap: {} }
  }
}

const docId = (collection: string, key: string): string => `${collection}/${key}`

export class IngestionStore {
  private db!: Database

  async connect(): Promise<void> {
    const systemDb = new Database({
      url: config.ARANGO_URL,
      auth: { username: config.ARANGO_USERNAME, password: config.ARANGO_PASSWORD },
    })

    const databases = await systemDb.listDatabases()
    if (!databases.includes(config.ARANGO_DB_NAME)) {
      await systemDb.createDatabase(config.ARANGO_DB_NAME)
    }

    this.db = systemDb.database(config.ARANGO_DB_NAME)

    await this.ensureCollections()
    await this.ensureGraph()
    await this.ensureIndexes()
  }

  async disconnect(): Promise<void> {
    this.db.close()
  }

  // ── Ingestion CRUD ──

  async createIngestion(record: IngestionRecord): Promise<void> {
    const ingestions = this.db.collection('ingestions')
    const books = this.db.collection('books')
    const ingestsEdge = this.db.collection('ingests')

    await ingestions.save({
      _key: record.id,
      filename: record.filename,
      filetype: record.filetype,
      filePath: record.filePath,
      title: record.title ?? '',
      author: record.author ?? '',
      coverImage: record.coverImage ?? '',
      status: record.status,
      error: '',
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    })

    await books.save({
      _key: record.id,
      filename: record.filename,
      filetype: record.filetype,
      status: record.status,
      error: '',
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    })

    await ingestsEdge.save({
      _from: docId('ingestions', record.id),
      _to: docId('books', record.id),
    })
  }

  async deleteIngestion(id: string): Promise<void> {
    const ingestionId = docId('ingestions', id)
    const bookId = docId('books', id)

    // Remove edges from ingests
    await this.db.query(aql`FOR e IN ingests FILTER e._from == ${ingestionId} REMOVE e IN ingests`)

    // Remove parsed_documents and their edges
    await this.db.query(aql`
      FOR pd IN parsed_documents FILTER pd.ingestionId == ${id}
        FOR e IN parsed_from FILTER e._from == pd._id REMOVE e IN parsed_from
        REMOVE pd IN parsed_documents
    `)

    // Remove book_content and their edges
    await this.db.query(aql`
      FOR bc IN book_content FILTER bc.ingestionId == ${id}
        FOR e IN has_content FILTER e._to == bc._id REMOVE e IN has_content
        REMOVE bc IN book_content
    `)

    // Remove journey_events and their edges
    await this.db.query(aql`
      FOR je IN journey_events FILTER je.bookId == ${id}
        FOR e IN logged FILTER e._to == je._id REMOVE e IN logged
        FOR e2 IN for_book FILTER e2._from == je._id REMOVE e2 IN for_book
        REMOVE je IN journey_events
    `)

    // Remove reading edges pointing to this book
    await this.db.query(aql`FOR e IN reading FILTER e._to == ${bookId} REMOVE e IN reading`)

    // Remove journeys for this book
    await this.db.query(aql`FOR j IN journeys FILTER j.bookId == ${id} REMOVE j IN journeys`)

    // Remove pending/failed tasks for this ingestion
    await this.db.query(aql`
      FOR task IN task_queue
      FILTER task.payload.ingestionId == ${id}
      REMOVE task IN task_queue
    `)

    // Remove the book and ingestion docs
    await this.db.query(aql`REMOVE ${id} IN books OPTIONS { ignoreErrors: true }`)
    await this.db.query(aql`REMOVE ${id} IN ingestions OPTIONS { ignoreErrors: true }`)
  }

  async getIngestion(id: string): Promise<IngestionRecord | null> {
    try {
      const doc = await this.db.collection('ingestions').document(id)
      return this.toIngestionRecord(doc)
    } catch {
      return null
    }
  }

  async listIngestions(): Promise<IngestionRecord[]> {
    const cursor = await this.db.query(aql`
      FOR doc IN ingestions
      SORT doc.createdAt DESC
      RETURN doc
    `)
    const docs = await cursor.all()
    return docs.map((doc: Record<string, unknown>) => this.toIngestionRecord(doc))
  }

  async updateStatus(id: string, status: IngestionStatus, error: string | null = null): Promise<void> {
    const updatedAt = new Date().toISOString()
    const errorMessage = error ?? ''

    const ingestions = this.db.collection('ingestions')
    const books = this.db.collection('books')

    await ingestions.update(id, { status, error: errorMessage, updatedAt })
    await books.update(id, { status, error: errorMessage, updatedAt })
  }

  async findByStatuses(statuses: IngestionStatus[]): Promise<IngestionRecord[]> {
    const cursor = await this.db.query(aql`
      FOR doc IN ingestions
      FILTER doc.status IN ${statuses}
      SORT doc.createdAt ASC
      RETURN doc
    `)
    const docs = await cursor.all()
    return docs.map((doc: Record<string, unknown>) => this.toIngestionRecord(doc))
  }

  // ── Parsed Documents ──

  async storeParsedDocument(id: string, documentJson: string): Promise<void> {
    const createdAt = new Date().toISOString()
    const parsedDocument = parseDocument(documentJson)

    // Update ingestion metadata
    await this.db.collection('ingestions').update(id, {
      title: parsedDocument.title ?? '',
      author: parsedDocument.author ?? '',
      coverImage: parsedDocument.coverImage ?? '',
      updatedAt: createdAt,
    })

    // Create parsed_document node + edge
    const pdDoc = await this.db.collection('parsed_documents').save({
      ingestionId: id,
      createdAt,
    })

    await this.db.collection('parsed_from').save({
      _from: pdDoc._id,
      _to: docId('ingestions', id),
    })

    // Store full content as book_content
    const contentKey = `${id}:full`
    const bookContent = this.db.collection('book_content')

    try {
      await bookContent.remove(contentKey)
    } catch {
      // doesn't exist yet
    }

    const bcDoc = await bookContent.save({
      _key: contentKey,
      ingestionId: id,
      type: 'full',
      contentMap: parsedDocument.contentMap,
      createdAt,
    })

    await this.db.collection('has_content').save({
      _from: docId('books', id),
      _to: bcDoc._id,
    })
  }

  async getParsedDocument(id: string): Promise<string | null> {
    return this.getBookContent(id, 'full')
  }

  // ── Book Content ──

  async hasBookContent(id: string, type: StoredContentType = 'full'): Promise<boolean> {
    const contentKey = `${id}:${type}`
    try {
      await this.db.collection('book_content').document(contentKey, { graceful: false })
      return true
    } catch {
      return false
    }
  }

  async hasAllContentKeys(id: string, type: StoredContentType, contentKeys: string[]): Promise<boolean> {
    const docKey = `${id}:${type}`
    try {
      const doc = await this.db.collection('book_content').document(docKey)
      if (!doc.contentMap) return false
      return contentKeys.every((key) => key in doc.contentMap)
    } catch {
      return false
    }
  }

  async getBookContent(id: string, type: StoredContentType = 'full'): Promise<string | null> {
    const contentKey = `${id}:${type}`
    try {
      const doc = await this.db.collection('book_content').document(contentKey)
      if (!doc.contentMap || Object.keys(doc.contentMap).length === 0) {
        return null
      }
      return JSON.stringify(doc.contentMap)
    } catch {
      return null
    }
  }

  async storeGeneratedContentByKey(id: string, type: ContentType, contentKey: string, content: string): Promise<void> {
    const createdAt = new Date().toISOString()
    const normalizedType = normalizeGeneratedType(type)
    const docKey = `${id}:${normalizedType}`
    const bookContentCol = this.db.collection('book_content')

    try {
      // Try to update existing doc by merging the new content key
      const existing = await bookContentCol.document(docKey)
      const updatedMap = { ...existing.contentMap, [contentKey]: content }
      await bookContentCol.update(docKey, { contentMap: updatedMap })
    } catch {
      // Document doesn't exist — create it
      const bcDoc = await bookContentCol.save({
        _key: docKey,
        ingestionId: id,
        type: normalizedType,
        contentMap: { [contentKey]: content },
        createdAt,
      })

      // Create has_content edge
      await this.db.collection('has_content').save({
        _from: docId('books', id),
        _to: bcDoc._id,
      })
    }
  }

  async storeGeneratedContent(id: string, type: ContentType, contentByKey: Record<string, string>): Promise<void> {
    const normalizedType = normalizeGeneratedType(type)
    const docKey = `${id}:${normalizedType}`
    const bookContentCol = this.db.collection('book_content')

    try {
      await bookContentCol.remove(docKey)
      // Also remove has_content edge for this doc
      await this.db.query(aql`
        FOR e IN has_content
        FILTER e._to == ${docId('book_content', docKey)}
        REMOVE e IN has_content
      `)
    } catch {
      // didn't exist
    }

    for (const [contentKey, content] of Object.entries(contentByKey)) {
      await this.storeGeneratedContentByKey(id, type, contentKey, content)
    }
  }

  async getGeneratedContent(id: string, type: ContentType): Promise<string | null> {
    const normalizedType = normalizeGeneratedType(type)
    return this.getBookContent(id, normalizedType)
  }

  // ── Meta Content ──

  async storeMetaContent(id: string, contentMap: Record<string, string>, metaTitles: Record<string, string>): Promise<void> {
    const createdAt = new Date().toISOString()
    const contentKey = `${id}:meta`
    const bookContentCol = this.db.collection('book_content')

    try {
      await bookContentCol.remove(contentKey)
      await this.db.query(aql`
        FOR e IN has_content
        FILTER e._to == ${docId('book_content', contentKey)}
        REMOVE e IN has_content
      `)
    } catch {
      // didn't exist
    }

    const bcDoc = await bookContentCol.save({
      _key: contentKey,
      ingestionId: id,
      type: 'meta',
      contentMap,
      metaTitles,
      createdAt,
    })

    await this.db.collection('has_content').save({
      _from: docId('books', id),
      _to: bcDoc._id,
    })
  }

  async replaceFullContent(id: string, contentMap: Record<string, string>): Promise<void> {
    const contentKey = `${id}:full`
    await this.db.collection('book_content').update(contentKey, { contentMap })
  }

  async getBookMetaTitles(id: string): Promise<Record<string, string>> {
    const contentKey = `${id}:meta`
    try {
      const doc = await this.db.collection('book_content').document(contentKey)
      return (doc.metaTitles as Record<string, string>) ?? {}
    } catch {
      return {}
    }
  }

  // ── Journey ──

  async upsertJourney(bookId: string, input: JourneyUpdateInput): Promise<JourneyState> {
    const journeyKey = `${bookId}:${input.userId}`
    const journeysCol = this.db.collection('journeys')
    const usersCol = this.db.collection('users')

    // Ensure user exists
    try {
      await usersCol.document(input.userId)
    } catch {
      await usersCol.save({ _key: input.userId, createdAt: new Date().toISOString() })
    }

    // Ensure reading edge exists
    const readingCol = this.db.collection('reading')
    const existingEdge = await this.db.query(aql`
      FOR e IN reading
      FILTER e._from == ${docId('users', input.userId)} AND e._to == ${docId('books', bookId)}
      LIMIT 1
      RETURN e
    `)
    const edgeResult = await existingEdge.all()
    if (edgeResult.length === 0) {
      await readingCol.save({
        _from: docId('users', input.userId),
        _to: docId('books', bookId),
      })
    }

    // Get existing state for defaults
    let currentProgress = 0
    let currentPosition = ''
    try {
      const existing = await journeysCol.document(journeyKey)
      currentProgress = typeof existing.progress === 'number' ? existing.progress : Number.parseFloat(existing.progress || '0')
      currentPosition = existing.position || ''
    } catch {
      // no existing journey
    }

    const progress = clampProgress(input.progress !== undefined ? input.progress : currentProgress)
    const position = input.position ?? currentPosition
    const updatedAt = new Date().toISOString()

    const state: JourneyState = {
      userId: input.userId,
      bookId,
      activeContentType: input.contentType,
      lastEvent: input.event,
      progress,
      position,
      updatedAt,
    }

    // Upsert journey state
    try {
      await journeysCol.update(journeyKey, {
        userId: state.userId,
        bookId: state.bookId,
        activeContentType: state.activeContentType,
        lastEvent: state.lastEvent,
        progress: state.progress,
        position: state.position,
        updatedAt: state.updatedAt,
      })
    } catch {
      await journeysCol.save({
        _key: journeyKey,
        userId: state.userId,
        bookId: state.bookId,
        activeContentType: state.activeContentType,
        lastEvent: state.lastEvent,
        progress: state.progress,
        position: state.position,
        updatedAt: state.updatedAt,
      })
    }

    // Create journey event
    const eventId = `${bookId}:${input.userId}:${Date.now()}`
    const jeDoc = await this.db.collection('journey_events').save({
      _key: eventId,
      userId: state.userId,
      bookId: state.bookId,
      activeContentType: state.activeContentType,
      lastEvent: state.lastEvent,
      progress: state.progress,
      position: state.position,
      updatedAt: state.updatedAt,
    })

    // Create logged and for_book edges
    await this.db.collection('logged').save({
      _from: docId('users', input.userId),
      _to: jeDoc._id,
    })
    await this.db.collection('for_book').save({
      _from: jeDoc._id,
      _to: docId('books', bookId),
    })

    // Trim old events (keep last 100)
    await this.db.query(aql`
      LET events = (
        FOR je IN journey_events
        FILTER je.bookId == ${bookId} AND je.userId == ${input.userId}
        SORT je.updatedAt DESC
        RETURN je
      )
      LET toRemove = SLICE(events, 100)
      FOR je IN toRemove
        FOR e IN logged FILTER e._to == je._id REMOVE e IN logged
        FOR e2 IN for_book FILTER e2._from == je._id REMOVE e2 IN for_book
        REMOVE je IN journey_events
    `)

    return state
  }

  async getJourney(bookId: string, userId: string): Promise<{ state: JourneyState; events: unknown[] } | null> {
    const journeyKey = `${bookId}:${userId}`

    let stateDoc: Record<string, unknown>
    try {
      stateDoc = await this.db.collection('journeys').document(journeyKey)
    } catch {
      return null
    }

    if (!stateDoc.userId) {
      return null
    }

    const state: JourneyState = {
      userId: stateDoc.userId as string,
      bookId: stateDoc.bookId as string,
      activeContentType: stateDoc.activeContentType as JourneyState['activeContentType'],
      lastEvent: stateDoc.lastEvent as JourneyState['lastEvent'],
      progress: clampProgress(
        typeof stateDoc.progress === 'number' ? stateDoc.progress : Number.parseFloat(String(stateDoc.progress || '0')),
      ),
      position: (stateDoc.position as string) || '',
      updatedAt: stateDoc.updatedAt as string,
    }

    const cursor = await this.db.query(aql`
      FOR je IN journey_events
      FILTER je.bookId == ${bookId} AND je.userId == ${userId}
      SORT je.updatedAt DESC
      LIMIT 20
      RETURN je
    `)
    const events = await cursor.all()

    return { state, events: events.reverse() }
  }

  // ── Task Queue ──

  async enqueueTask(service: string, path: string, payload: object): Promise<string> {
    const doc = await this.db.collection('task_queue').save({
      service,
      path,
      url: `/${service}${path}`,
      payload,
      status: 'pending',
      createdAt: new Date().toISOString(),
    })
    return doc._key
  }

  // ── Private helpers ──

  private toIngestionRecord(doc: Record<string, unknown>): IngestionRecord {
    return {
      id: doc._key as string,
      filename: doc.filename as string,
      filetype: doc.filetype as string,
      filePath: doc.filePath as string,
      title: (doc.title as string) || null,
      author: (doc.author as string) || null,
      coverImage: (doc.coverImage as string) || null,
      status: doc.status as IngestionStatus,
      error: (doc.error as string) || null,
      createdAt: doc.createdAt as string,
      updatedAt: doc.updatedAt as string,
    }
  }

  private async ensureCollections(): Promise<void> {
    for (const name of DOCUMENT_COLLECTIONS) {
      const col = this.db.collection(name)
      if (!(await col.exists())) {
        await this.db.createCollection(name)
      }
    }

    for (const name of EDGE_COLLECTIONS) {
      const col = this.db.collection(name)
      if (!(await col.exists())) {
        await this.db.createEdgeCollection(name)
      }
    }
  }

  private async ensureGraph(): Promise<void> {
    const graph = this.db.graph(GRAPH_NAME)
    if (!(await graph.exists())) {
      await graph.create(EDGE_DEFINITIONS)
    }
  }

  private async ensureIndexes(): Promise<void> {
    await this.db.collection('ingestions').ensureIndex({
      type: 'persistent',
      fields: ['status'],
    })

    await this.db.collection('journey_events').ensureIndex({
      type: 'persistent',
      fields: ['bookId', 'userId'],
    })

    await this.db.collection('book_content').ensureIndex({
      type: 'persistent',
      fields: ['ingestionId', 'type'],
    })
  }
}
