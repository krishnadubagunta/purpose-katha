import { getBasePath } from './base-path'

export const ROUTES = {
  API_TRPC: '/api/trpc',
  API_UPLOAD: '/api/upload',
  API_HEALTH: '/api/health',
  API_PROCESS_INGESTION: '/api/process-ingestion',
} as const

export function makeRoute(route: string): string {
  return `${getBasePath()}${route}`
}
