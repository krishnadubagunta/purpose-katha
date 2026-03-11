import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AppHeader } from "./components/AppHeader";
import { BookCard } from "./components/BookCard";
import { EmptyState } from "./components/EmptyState";
import { PageFrame } from "./components/PageFrame";
import { useIngestions } from "./hooks/useIngestions";
import type { IngestionListItem } from "./types";

export const LibraryApp = (props: {
  initialIngestions: IngestionListItem[];
}) => {
  const { ingestionQuery, requeueMutation } = useIngestions(
    props.initialIngestions,
  );
  const navigate = useNavigate();
  const [retriesEnabled, setRetriesEnabled] = useState(false);

  useEffect(() => {
    setRetriesEnabled(true);
  }, []);

  const ingestionItems = ingestionQuery.data ?? [];
  const errorMessage =
    ingestionQuery.error instanceof Error ? ingestionQuery.error.message : null;
  const requeueErrorMessage =
    requeueMutation.error instanceof Error
      ? requeueMutation.error.message
      : null;
  const pendingRetryId = requeueMutation.isPending
    ? requeueMutation.variables
    : null;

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

        {ingestionItems.length > 0 ? (
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {ingestionItems.map((item) => (
              <BookCard
                key={item.ingestionId}
                item={item}
                onRead={(bookId) => navigate(`/reader/${bookId}`)}
                onRetry={
                  retriesEnabled
                    ? (ingestionId) =>
                        void requeueMutation.mutateAsync(ingestionId)
                    : undefined
                }
                retryPending={pendingRetryId === item.ingestionId}
              />
            ))}
          </section>
        ) : (
          <EmptyState message="No ingested books yet." />
        )}
      </main>
    </PageFrame>
  );
};
