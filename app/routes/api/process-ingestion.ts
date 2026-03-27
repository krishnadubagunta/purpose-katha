import { createFileRoute } from '@tanstack/react-router'
import { getServerSingletons } from '../../server/trpc/context'
import { processChapter } from '../../server/api-services/processing.service'

export const Route = createFileRoute('/api/process-ingestion')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { store } = await getServerSingletons()

        let body: { ingestionId?: string; contentKey?: string; type?: string }
        try {
          body = await request.json()
        } catch {
          return new Response(JSON.stringify({ error: 'invalid JSON body' }), {
            status: 400,
            headers: { 'content-type': 'application/json' },
          })
        }

        const { ingestionId, contentKey, type } = body
        if (!ingestionId || !contentKey || !type) {
          return new Response(
            JSON.stringify({ error: 'ingestionId, contentKey, and type are required' }),
            { status: 400, headers: { 'content-type': 'application/json' } },
          )
        }

        if (type !== 'abridged' && type !== 'bitesize') {
          return new Response(
            JSON.stringify({ error: 'type must be "abridged" or "bitesize"' }),
            { status: 400, headers: { 'content-type': 'application/json' } },
          )
        }

        try {
          await processChapter(store, ingestionId, contentKey, type)
          return new Response(
            JSON.stringify({ success: true, ingestionId, contentKey, type }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          )
        } catch (error) {
          const message = error instanceof Error ? error.message : 'unknown processing failure'
          return new Response(
            JSON.stringify({ error: message }),
            { status: 500, headers: { 'content-type': 'application/json' } },
          )
        }
      },
    },
  },
})
