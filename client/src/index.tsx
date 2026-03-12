import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '@/components/theme-provider';
import { ErrorPage } from './ErrorPage';
import { LibraryApp } from './LibraryApp';
import { ReaderApp } from './ReaderApp';
import { UploadApp } from './UploadApp';
import './styles.css';
import type { AppConfig } from './types';

declare global {
  interface Window {
    __APP_CONFIG__?: AppConfig;
  }
}

const root = document.getElementById('root');
if (!root) {
  throw new Error('Root element not found.');
}

const initialIngestions = window.__APP_CONFIG__?.initialIngestions ?? [];

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      gcTime: 5 * 60 * 1000,
      refetchOnReconnect: true
    },
    mutations: {
      retry: 0
    }
  }
});

const AppRouter = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/library" replace />} />
          <Route path="/library" element={<LibraryApp initialIngestions={initialIngestions} />} />
          <Route path="/upload" element={<UploadApp />} />
          <Route path="/reader/:bookId" element={<ReaderApp />} />
          <Route path="/reader" element={<ReaderApp />} />
          <Route path="*" element={<ErrorPage />} />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  </QueryClientProvider>
);

if (root.hasChildNodes()) {
  hydrateRoot(root, <AppRouter />);
} else {
  createRoot(root).render(<AppRouter />);
}
