import { Link } from '@tanstack/react-router'

export function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <h2 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-100">Page not found</h2>
      <p className="text-sm text-zinc-500 dark:text-zinc-400">The page you're looking for doesn't exist.</p>
      <Link to="/library" className="text-sm font-medium text-primary underline underline-offset-4">
        Go to Library
      </Link>
    </div>
  )
}
