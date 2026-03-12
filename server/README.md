# PurposeAI Async Ingestion Server

Hono server that accepts document uploads (`epub`, `pdf`, `docx`), queues ingestion immediately, parses in background using `katha` CLI, then generates `abridged` and `bitesize` content via llama.cpp on port `9000`.

## Behavior

1. Client uploads file with `POST /api/v1/ingestions`.
2. API validates file type and returns `202` with `ingestionId` and `queued` status.
3. Worker processes in background:
   - run `katha` CLI
   - store parsed JSON as `full` book content
   - delete uploaded temp file immediately after parsed JSON is stored
   - generate abridged + bitesize using llama.cpp
4. Data model links all three content types (`full`, `abridged`, `bitesize`) under one `Book` node.
5. Client polls status via `GET /api/v1/ingestions/:id`.
6. Client can persist and fetch user reading journey by book/content type.

## Setup

1. Copy `.env.example` to `.env` and update if needed.
2. Install dependencies:
   - `npm install`
3. Run dev server:
   - `npm run dev`

## Environment Variables

- `PORT`: HTTP port (default `3000`)
- `KATHA_CLI_PATH`: path to `katha` binary
- `UPLOAD_DIR`: temp upload directory
- `MAX_UPLOAD_BYTES`: upload limit in bytes
- `FALKOR_REDIS_URL`: redis/falkordb URL (default `redis://127.0.0.1:6379`)
- `FALKOR_GRAPH_NAME`: graph name
- `LLAMA_BASE_URL`: llama.cpp base URL (default `http://127.0.0.1:9000`)
- `LLAMA_MODEL`: model name for OpenAI-compatible llama.cpp endpoint
- `LLAMA_TEMPERATURE`: generation temperature
- `SUMMARY_PROMPT_FILE`: summary prompt markdown file path
- `BITE_PROMPT_FILE`: bite-sized prompt markdown file path

## API

### POST `/api/v1/ingestions`
Multipart form-data:
- `file`: document upload

Response `202`:
```json
{
  "success": true,
  "data": {
    "ingestionId": "uuid",
    "bookId": "uuid",
    "status": "queued"
  }
}
```

### GET `/api/v1/ingestions/:id`
Returns ingestion status (`queued`, `processing`, `parsed`, `abridged_ready`, `bitesize_ready`, `completed`, `failed`).

### GET `/api/v1/ingestions/:id/parsed`
Returns parsed `katha` JSON when available (`full` content representation).

### GET `/api/v1/ingestions/:id/content/:type`
`type` is `abridged` or `bitesize`.

### POST `/api/v1/books/:id/journey`
Persist user reading journey for a book.

Body:
```json
{
  "userId": "user-123",
  "contentType": "full",
  "event": "start",
  "progress": 12.5,
  "position": "chapter:2"
}
```

### GET `/api/v1/books/:id/journey/:userId`
Fetch latest journey state and recent event history (up to 20 latest entries).

## Example

```bash
curl -X POST http://127.0.0.1:3000/api/v1/ingestions \
  -F "file=@/path/to/book.epub"
```

```bash
curl -X POST http://127.0.0.1:3000/api/v1/books/<bookId>/journey \
  -H "content-type: application/json" \
  -d '{"userId":"u1","contentType":"abridged","event":"switch","progress":35}'
```
