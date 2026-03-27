import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import type { IngestionListItem } from '../types'
import { coverImageSrc, resolveUiBookStatus, statusLabel } from './book-card.shared'

export const BookCard = (props: {
  item: IngestionListItem
  onRead?: (bookId: string) => void
  onRetry?: (ingestionId: string) => void
  onDelete?: (ingestionId: string) => void
  retryPending?: boolean
  deletePending?: boolean
}) => {
  const src = coverImageSrc(props.item.coverImage)
  const uiStatus = resolveUiBookStatus(props.item.status)
  const statusText = statusLabel(props.item.status)

  return (
    <Card className="w-full rounded-2xl border-zinc-200 bg-white/90 text-left backdrop-blur-sm transition hover:-translate-y-0.5 hover:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-900/80 dark:hover:border-zinc-500">
      <CardContent className="p-5">
        <button className="w-full text-left" onClick={() => props.onRead?.(props.item.bookId)} type="button">
          <div className="flex items-start gap-4">
            {src ? (
              <img
                alt={`${props.item.title} cover`}
                className="h-28 w-20 shrink-0 rounded-lg border border-zinc-200 object-cover dark:border-zinc-700"
                src={src}
              />
            ) : (
              <div className="flex h-28 w-20 shrink-0 items-center justify-center rounded-lg border border-dashed border-zinc-300 bg-zinc-100 text-[10px] uppercase tracking-[0.18em] text-zinc-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400">
                No cover
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500 dark:text-zinc-400">
                    {props.item.filetype.toUpperCase()}
                  </p>
                  <h3 className="mt-3 text-xl font-semibold text-zinc-900 dark:text-zinc-50">{props.item.title}</h3>
                  <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">{props.item.author}</p>
                </div>

                <span
                  aria-label={statusText}
                  className="inline-flex h-6 w-6 items-center justify-center"
                  title={statusText}
                >
                  {uiStatus === 'complete' ? (
                    <svg aria-hidden="true" className="h-5 w-5 text-emerald-600" fill="none" viewBox="0 0 24 24">
                      <path
                        d="M5 13l4 4L19 7"
                        stroke="currentColor"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2.5"
                      />
                    </svg>
                  ) : uiStatus === 'processing' ? (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
                  ) : (
                    <span className="h-3 w-3 rounded-full bg-amber-400" />
                  )}
                </span>
              </div>
            </div>
          </div>
        </button>

        {props.item.error ? (
          <p className="mt-4 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/20 dark:text-rose-300">
            {props.item.error}
          </p>
        ) : null}

        {(props.item.status === 'failed' && props.onRetry) || props.onDelete ? (
          <div className="mt-4 flex items-center gap-2">
            {props.item.status === 'failed' && props.onRetry ? (
              <Button
                className="h-8 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-500"
                disabled={props.retryPending}
                onClick={() => props.onRetry?.(props.item.ingestionId)}
                type="button"
              >
                {props.retryPending ? 'Retrying...' : 'Retry ingestion'}
              </Button>
            ) : null}
            {props.onDelete ? (
              <Button
                className="ml-auto h-8 rounded-lg border border-zinc-300 bg-transparent px-3 text-xs font-semibold text-zinc-500 hover:border-rose-400 hover:text-rose-600 dark:border-zinc-600 dark:text-zinc-400 dark:hover:border-rose-500 dark:hover:text-rose-400"
                disabled={props.deletePending}
                onClick={() => {
                  if (window.confirm(`Delete "${props.item.title}"? This cannot be undone.`)) {
                    props.onDelete?.(props.item.ingestionId)
                  }
                }}
                type="button"
              >
                {props.deletePending ? (
                  'Deleting...'
                ) : (
                  <span className="flex items-center gap-1.5">
                    <svg aria-hidden="true" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24">
                      <path
                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                        stroke="currentColor"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                      />
                    </svg>
                    Delete
                  </span>
                )}
              </Button>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}
