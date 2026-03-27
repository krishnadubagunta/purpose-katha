import { createFileRoute } from '@tanstack/react-router'
import { getServerSingletons } from '../../server/trpc/context'
import { queueIngestion } from '../../server/api-services/ingestions.service'

export const Route = createFileRoute('/api/upload')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { store } = await getServerSingletons()
          const formData = await request.formData()
          const file = formData.get('file')
          const result = await queueIngestion(store, file)
          return new Response(JSON.stringify({ success: true, data: result }), {
            status: 202,
            headers: { 'content-type': 'application/json' },
          })
        } catch (error) {
          const message = error instanceof Error ? error.message : 'unknown upload failure'
          return new Response(JSON.stringify({ error: message }), {
            status: 400,
            headers: { 'content-type': 'application/json' },
          })
        }
      },
    },
  },
})
