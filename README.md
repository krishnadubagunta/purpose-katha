# purpose-katha

`purpose-katha` is a local document ingestion and reading system built around `katha` parsing, generated alternate reading modes, and a browser reader.

It ingests `epub`, `pdf`, and `docx` files, parses them into a normalized document structure, stores full content plus generated variants, and serves a reader UI that can switch between:

- `full`
- `abridged`
- `bite`

## Project Layout

- `client/`: React reader and library UI
- `server/`: Hono API, ingestion worker, Redis/FalkorDB persistence, SSR entrypoints
- `prompts/`: LLM prompts for abridged and bite-sized generation
- `db/`: database-related local assets
- `Makefile`: top-level build and run shortcuts

## How It Works

1. Upload a document through the client or `POST /api/v1/ingestions`.
2. The server stores an ingestion record and queues background processing.
3. The worker calls `katha` to parse the file into normalized `toc` and `content`.
4. Full content is stored by `content_ref`.
5. The worker traverses the parsed TOC, skips front matter like `COVER` and `TITLE PAGE`, and sends section content to the LLM.
6. The LLM returns structured JSON content blocks for `abridged` and `bite`.
7. The reader loads chapters using `full` as the canonical chapter order and falls back to full content when generated content for a given `content_ref` is missing.

## Requirements

- Node.js and npm
- Redis / FalkorDB
- A built `katha` CLI binary available locally
- LM Studio running a loaded model with its local OpenAI-compatible API enabled

## Environment

The repo includes a root `.env`, and the server reads its runtime configuration from `server/src/config.ts`.

Important settings:

- `PORT`: server port
- `KATHA_CLI_PATH`: path to the `katha` binary
- `FALKOR_REDIS_URL`: Redis / FalkorDB connection string
- `FALKOR_GRAPH_NAME`: graph name
- `LLAMA_BASE_URL`: LM Studio base URL, typically `http://127.0.0.1:1234`
- `LLAMA_MODEL`: loaded LM Studio model identifier
- `LLAMA_TEMPERATURE`: generation temperature
- `SUMMARY_PROMPT_FILE`: summary prompt path
- `BITE_PROMPT_FILE`: bite prompt path

For server-specific API details, see [server/README.md](./server/README.md).

## Install

Install dependencies in both apps:

```bash
cd client && npm install
cd ../server && npm install
```

## Build

Build both apps from the repo root:

```bash
make build
```

Or individually:

```bash
cd client && npm run build
cd ../server && npm run build
```

## Run

Preview the client and start the built server together:

```bash
make run
```

Run them separately if needed:

```bash
make run-client
make run-server
```

For local development:

```bash
cd client && npm run dev
cd ../server && npm run dev
```

## Reader Behavior

- The reader fetches chapter windows from `GET /api/v1/books/:id/chapters`.
- `full` content defines the canonical chapter index.
- `abridged` and `bite` content are aligned by `content_ref`.
- If generated content is missing for a chapter, the reader shows the full-content chapter body instead of shifting chapter numbering.

## Generated Content Format

Generated `abridged` and `bite` content is stored as JSON arrays of content blocks using the same block shape as parsed document content:

```json
[
  {
    "kind": "paragraph",
    "content": "...",
    "items": [],
    "level": null
  }
]
```

Supported block kinds:

- `heading`
- `paragraph`
- `list`
- `quote`

## Notes

- Existing generated content created before the structured-output change may still be stored as raw strings.
- Existing graph content nodes may not have `contentRef` until they are regenerated or backfilled.
- The ingestion worker deletes uploaded temp files after successful parsing.
