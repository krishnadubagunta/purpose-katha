import { config } from '../config'

const buildTraefikTags = (serviceName: string, basePath: string): string[] => {
  if (!basePath) return []
  const prefix = `/${basePath}`
  return [
    'traefik.enable=true',
    `traefik.http.routers.${serviceName}.rule=PathPrefix(\`${prefix}\`)`,
    `traefik.http.middlewares.${serviceName}-strip.stripprefix.prefixes=${prefix}`,
    `traefik.http.routers.${serviceName}.middlewares=${serviceName}-strip`,
  ]
}

export async function registerService(): Promise<void> {
  if (!config.CONSUL_URL) return

  const serviceName = config.SERVICE_NAME
  const serviceHost = config.SERVICE_HOST
  const port = config.PORT
  const basePath = config.BASE_PATH

  const registration = {
    ID: serviceName,
    Name: serviceName,
    Port: port,
    Address: serviceHost,
    Tags: buildTraefikTags(serviceName, basePath),
    Meta: {
      base_path: basePath ? `/${basePath}` : '/',
    },
    Check: {
      HTTP: `http://${serviceHost}:${port}/api/health`,
      Interval: '10s',
      Timeout: '5s',
      DeregisterCriticalServiceAfter: '30s',
    },
  }

  const url = `${config.CONSUL_URL}/v1/agent/service/register`
  const resp = await fetch(url, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(registration),
  })

  if (!resp.ok) {
    const body = await resp.text()
    console.error(`[consul] failed to register service: ${resp.status} ${body}`)
  } else {
    console.log(`[consul] registered service "${serviceName}" at ${serviceHost}:${port}`)
  }
}

export async function deregisterService(): Promise<void> {
  if (!config.CONSUL_URL) return

  const url = `${config.CONSUL_URL}/v1/agent/service/deregister/${config.SERVICE_NAME}`
  try {
    const resp = await fetch(url, { method: 'PUT' })
    if (!resp.ok) {
      const body = await resp.text()
      console.error(`[consul] failed to deregister service: ${resp.status} ${body}`)
    } else {
      console.log(`[consul] deregistered service "${config.SERVICE_NAME}"`)
    }
  } catch (err) {
    console.error(`[consul] deregister error:`, err)
  }
}
