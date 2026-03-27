import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { join, extname } from 'node:path'
import { toNodeHandler, createApp } from 'h3-v2'

const port = parseInt(process.env.PORT || '3000', 10)
const consulUrl = process.env.CONSUL_URL || ''
const serviceName = process.env.SERVICE_NAME || 'katha'
const serviceHost = process.env.SERVICE_HOST || serviceName
const basePath = process.env.BASE_PATH || ''

const { default: entry } = await import('./dist/server/server.js')

const MIME_TYPES = {
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

const prefix = basePath ? `/${basePath}` : ''
const assetsPrefix = `${prefix}/assets/`

async function handleFetch(request) {
  const url = new URL(request.url)

  // Serve static assets from dist/client/assets/
  if (url.pathname.startsWith(assetsPrefix)) {
    const fileName = url.pathname.slice(assetsPrefix.length)
    // Prevent directory traversal
    if (fileName.includes('..')) return new Response('Not found', { status: 404 })
    const filePath = join(process.cwd(), 'dist', 'client', 'assets', fileName)
    try {
      const data = await readFile(filePath)
      const ext = extname(fileName)
      return new Response(data, {
        headers: {
          'content-type': MIME_TYPES[ext] || 'application/octet-stream',
          'cache-control': 'public, max-age=31536000, immutable',
        },
      })
    } catch {
      return new Response('Not found', { status: 404 })
    }
  }

  return entry.fetch(request)
}

const app = createApp()
app.fetch = handleFetch

const handler = toNodeHandler(app)
const server = createServer(handler)

async function registerWithConsul() {
  if (!consulUrl) return

  const prefix = basePath ? `/${basePath}` : ''
  const tags = basePath
    ? [
        'traefik.enable=true',
        `traefik.http.routers.${serviceName}.rule=PathPrefix(\`${prefix}\`)`,
      ]
    : []

  const registration = {
    ID: serviceName,
    Name: serviceName,
    Port: port,
    Address: serviceHost,
    Tags: tags,
    Meta: { base_path: prefix || '/' },
    Check: {
      HTTP: `http://${serviceHost}:${port}${prefix}/api/health`,
      Interval: '10s',
      Timeout: '5s',
      DeregisterCriticalServiceAfter: '30s',
    },
  }

  try {
    const resp = await fetch(`${consulUrl}/v1/agent/service/register`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(registration),
    })
    if (!resp.ok) {
      const body = await resp.text()
      console.error(`[consul] failed to register: ${resp.status} ${body}`)
    } else {
      console.log(`[consul] registered "${serviceName}" at ${serviceHost}:${port}`)
    }
  } catch (err) {
    console.error(`[consul] registration error:`, err)
  }
}

async function deregisterFromConsul() {
  if (!consulUrl) return
  try {
    await fetch(`${consulUrl}/v1/agent/service/deregister/${serviceName}`, {
      method: 'PUT',
    })
    console.log(`[consul] deregistered "${serviceName}"`)
  } catch {}
}

server.listen(port, '0.0.0.0', async () => {
  console.log(`katha listening on http://0.0.0.0:${port}`)
  await registerWithConsul()
})

process.on('SIGINT', async () => {
  await deregisterFromConsul()
  process.exit(0)
})
process.on('SIGTERM', async () => {
  await deregisterFromConsul()
  process.exit(0)
})
