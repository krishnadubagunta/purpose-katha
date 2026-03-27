import { createFileRoute } from '@tanstack/react-router'

const handler = () => {
  return new Response(JSON.stringify({ status: 'ok', service: 'katha' }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  })
}

export const Route = createFileRoute('/api/health')({
  server: {
    handlers: {
      GET: handler,
    },
  },
})
