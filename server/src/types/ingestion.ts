export type IngestionStatus =
  | 'queued'
  | 'processing'
  | 'parsed'
  | 'abridged_ready'
  | 'bitesize_ready'
  | 'completed'
  | 'failed';

export type ContentType = 'abridged' | 'bitesize';
export type JourneyContentType = 'full' | 'abridged' | 'bitesize';
export type JourneyEventType = 'start' | 'continue' | 'switch' | 'complete';

export interface IngestionRecord {
  id: string;
  filename: string;
  filetype: string;
  filePath: string;
  title: string | null;
  author: string | null;
  coverImage: string | null;
  status: IngestionStatus;
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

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

export interface JourneyUpdateInput {
  userId: string;
  contentType: JourneyContentType;
  event: JourneyEventType;
  progress?: number;
  position?: string;
}

export interface JourneyState {
  userId: string;
  bookId: string;
  activeContentType: JourneyContentType;
  lastEvent: JourneyEventType;
  progress: number;
  position: string;
  updatedAt: string;
}
