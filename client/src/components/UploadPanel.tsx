import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const UploadPanel = (props: {
  selectedFile: File | null;
  setSelectedFile: (file: File | null) => void;
  isUploading: boolean;
  isRefreshing: boolean;
  isError: boolean;
  errorMessage: string | null;
  totalBooks: number;
  onUpload: () => void;
  onRefresh: () => void;
}) => (
  <section className="mb-6 rounded-3xl border border-zinc-200 bg-white/85 p-5 shadow-soft dark:border-zinc-700 dark:bg-zinc-900/80">
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
      <div className="w-full align-middle">
        <label
          className="mb-2 block text-sm font-medium text-zinc-700 dark:text-zinc-300"
          htmlFor="book-upload"
        >
          Select file to ingest
        </label>
        <Input
          id="book-upload"
          accept=".epub,.pdf,.docx"
          className="file:mr-3 file:rounded-lg file:border-0 file:bg-zinc-900 file:px-3 file:py-1.5 file:text-white dark:file:bg-zinc-100 dark:file:text-zinc-900"
          onChange={(event) =>
            props.setSelectedFile(event.currentTarget.files?.[0] ?? null)
          }
          type="file"
        />
      </div>
      <Button
        disabled={!props.selectedFile || props.isUploading}
        onClick={props.onUpload}
        className="h-12"
        type="button"
      >
        {props.isUploading ? "Uploading..." : "Ingest file"}
      </Button>
    </div>

    <div className="mt-4 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
      <span>
        {props.isRefreshing ? "Refreshing..." : `Books: ${props.totalBooks}`}
      </span>
      <button className="underline" onClick={props.onRefresh} type="button">
        Refresh now
      </button>
    </div>

    {props.isError ? (
      <p className="mt-3 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/20 dark:text-rose-300">
        {props.errorMessage}
      </p>
    ) : null}
  </section>
);
