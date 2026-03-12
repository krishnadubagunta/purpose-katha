export type ThemeMode = 'system' | 'light' | 'dark';

export type IngestionStatus =
  | 'queued'
  | 'processing'
  | 'parsed'
  | 'abridged_ready'
  | 'bitesize_ready'
  | 'completed'
  | 'failed';

export interface IngestionListItem {
  ingestionId: string;
  bookId: string;
  title: string;
  author: string;
  coverImage: string | null;
  filename: string;
  filetype: string;
  status: IngestionStatus;
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AppConfig {
  initialIngestions: IngestionListItem[];
}
