import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AppHeader } from '../components/AppHeader'
import { PageFrame } from '../components/PageFrame'
import { makeRoute, ROUTES } from '../routes'

export const Route = createFileRoute('/upload')({
  component: UploadPage,
})

async function uploadFile(file: File): Promise<void> {
  const body = new FormData()
  body.append('file', file)
  const res = await fetch(makeRoute(ROUTES.API_UPLOAD), { method: 'POST', body })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Upload failed: ${text}`)
  }
}

function UploadPage() {
  const queryClient = useQueryClient()
  const { trpcOptions } = Route.useRouteContext()
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [validationMessage, setValidationMessage] = useState<string | null>(null)

  const uploadMutation = useMutation({
    mutationFn: uploadFile,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: trpcOptions.ingestions.list.queryOptions().queryKey })
    },
  })

  const onUpload = async () => {
    if (uploadMutation.isPending) {
      return
    }

    if (!selectedFile) {
      setValidationMessage('Select a book file before uploading.')
      setSuccessMessage(null)
      return
    }

    setValidationMessage(null)
    await uploadMutation.mutateAsync(selectedFile)
    setSelectedFile(null)
    setSuccessMessage(`Queued ingestion for ${selectedFile.name}`)
  }

  const errorMessage = uploadMutation.error instanceof Error ? uploadMutation.error.message : null

  return (
    <PageFrame>
      <AppHeader activeRoute="upload" />

      <main className="mx-auto max-w-4xl px-4 pb-10">
        <section className="rounded-3xl border border-zinc-200 bg-white/85 p-6 shadow-soft dark:border-zinc-700 dark:bg-zinc-900/80">
          <p className="mb-4 text-sm text-zinc-600 dark:text-zinc-300">
            Upload EPUB, PDF, or DOCX files to queue ingestion on the server.
          </p>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="w-full">
              <label
                className="mb-2 block text-sm font-medium text-zinc-700 dark:text-zinc-300"
                htmlFor="book-upload-screen"
              >
                Book file
              </label>
              <Input
                id="book-upload-screen"
                accept=".epub,.pdf,.docx"
                className="file:mr-3 file:rounded-lg file:border-0 file:bg-zinc-900 file:px-3 file:py-1.5 file:text-white dark:file:bg-zinc-100 dark:file:text-zinc-900"
                onChange={(event) => {
                  setSelectedFile(event.currentTarget.files?.[0] ?? null)
                  setValidationMessage(null)
                }}
                type="file"
              />
            </div>
            <Button disabled={uploadMutation.isPending} onClick={() => void onUpload()} type="button">
              {uploadMutation.isPending ? 'Uploading...' : 'Upload to Server'}
            </Button>
          </div>

          {validationMessage ? (
            <p className="mt-4 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/20 dark:text-amber-300">
              {validationMessage}
            </p>
          ) : null}

          {errorMessage ? (
            <p className="mt-4 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/20 dark:text-rose-300">
              {errorMessage}
            </p>
          ) : null}

          {successMessage ? (
            <p className="mt-4 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/20 dark:text-emerald-300">
              {successMessage}
            </p>
          ) : null}
        </section>
      </main>
    </PageFrame>
  )
}
