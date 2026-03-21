import { createFileRoute } from '@tanstack/react-router'
import { getServerSingletons } from '../../server/trpc/context'
import { queueIngestion } from '../../server/api-services/ingestions.service'

export const Route = createFileRoute('/api/upload')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { store, worker } = await getServerSingletons()
        const formData = await request.formData()
        const file = formData.get('file')
        const result = await queueIngestion(store, worker, file)
        return new Response(JSON.stringify({ success: true, data: result }), {
          status: 202,
          headers: { 'content-type': 'application/json' },
        })
      },
    },
  },
})
