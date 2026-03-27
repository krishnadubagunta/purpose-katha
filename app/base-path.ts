export function getBasePath(): string {
  const raw = import.meta.env.VITE_BASE_PATH || ''
  if (!raw) return ''
  return '/' + raw.replace(/^\/|\/$/g, '')
}
