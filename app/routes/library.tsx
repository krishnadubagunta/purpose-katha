import { useEffect, useState } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { AppHeader } from '../components/AppHeader'
import { BookCard } from '../components/BookCard'
import { EmptyState } from '../components/EmptyState'
import { PageFrame } from '../components/PageFrame'

const prefetchIngestions = createServerFn({ method: 'GET' }).handler(async () => {
  const { getServerCaller } = await import('../server/trpc/router')
  const caller = await getServerCaller()
  return caller.ingestions.list()
})

export const Route = createFileRoute('/library')({
  loader: async ({ context }) => {
    const data = await prefetchIngestions()
    context.queryClient.setQueryData(
      context.trpcOptions.ingestions.list.queryOptions().queryKey,
      data,
    )
  },
  component: LibraryPage,
})

function LibraryPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { trpcClient, trpcOptions } = Route.useRouteContext()
  const [retriesEnabled, setRetriesEnabled] = useState(false)

  useEffect(() => {
    setRetriesEnabled(true)
  }, [])

  const ingestionQuery = useQuery({
    ...trpcOptions.ingestions.list.queryOptions(),
    staleTime: 2_000,
    refetchInterval: 5_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  })

  const requeueMutation = useMutation({
    mutationFn: (id: string) => trpcClient.ingestions.requeue.mutate({ id }),
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: trpcOptions.ingestions.list.queryOptions().queryKey })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => trpcClient.ingestions.delete.mutate({ id }),
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: trpcOptions.ingestions.list.queryOptions().queryKey })
    },
  })

  const ingestionItems = ingestionQuery.data?.items ?? []
  const errorMessage = ingestionQuery.error instanceof Error ? ingestionQuery.error.message : null
  const requeueErrorMessage = requeueMutation.error instanceof Error ? requeueMutation.error.message : null
  const deleteErrorMessage = deleteMutation.error instanceof Error ? deleteMutation.error.message : null
  const pendingRetryId = requeueMutation.isPending ? requeueMutation.variables : null
  const pendingDeleteId = deleteMutation.isPending ? deleteMutation.variables : null

  return (
    <PageFrame>
      <AppHeader activeRoute="library" />

      <main className="mx-auto max-w-7xl px-4 pb-10">
        {errorMessage ? (
          <p className="mb-6 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/20 dark:text-rose-300">
            {errorMessage}
          </p>
        ) : null}

        {requeueErrorMessage ? (
          <p className="mb-6 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/20 dark:text-rose-300">
            {requeueErrorMessage}
          </p>
        ) : null}

        {deleteErrorMessage ? (
          <p className="mb-6 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/20 dark:text-rose-300">
            {deleteErrorMessage}
          </p>
        ) : null}

        {ingestionItems.length > 0 ? (
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {ingestionItems.map((item) => (
              <BookCard
                key={item.ingestionId}
                item={item}
                onRead={(bookId) => navigate({ to: '/reader/$bookId', params: { bookId } })}
                onRetry={
                  retriesEnabled ? (ingestionId) => void requeueMutation.mutateAsync(ingestionId) : undefined
                }
                onDelete={(ingestionId) => void deleteMutation.mutateAsync(ingestionId)}
                retryPending={pendingRetryId === item.ingestionId}
                deletePending={pendingDeleteId === item.ingestionId}
              />
            ))}
          </section>
        ) : (
          <EmptyState message="No ingested books yet." />
        )}
      </main>
    </PageFrame>
  )
}
