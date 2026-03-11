import { Link } from 'react-router-dom';
import { AppHeader } from './components/AppHeader';
import { PageFrame } from './components/PageFrame';

export const ErrorPage = () => {
  return (
    <PageFrame>
      <AppHeader activeRoute="library" title="Page Not Found" />

      <main className="mx-auto flex min-h-[70vh] w-full max-w-3xl items-center justify-center px-4 pb-10 text-center">
        <section className="w-full rounded-3xl border border-zinc-300 bg-white/80 p-8 dark:border-zinc-700 dark:bg-zinc-900/80">
          <p className="text-zinc-600 dark:text-zinc-300">The page you requested does not exist.</p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <Link
              to="/library"
              className="rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
            >
              Go to Library
            </Link>
            <Link
              to="/upload"
              className="rounded-xl border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 dark:border-zinc-600 dark:text-zinc-200"
            >
              Go to Upload
            </Link>
          </div>
        </section>
      </main>
    </PageFrame>
  );
};
