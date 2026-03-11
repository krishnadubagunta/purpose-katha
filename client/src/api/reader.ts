import { apiGetJson } from './http';

export type ReaderContentMode = 'full' | 'abridged' | 'bite';

export interface ReaderContentBlock {
  kind?: string;
  content?: string;
  level?: number;
  items?: string[];
}

export interface ReaderChapterWindowItem {
  index: number;
  relative: number;
  contentKey: string;
  title: string;
  body: string | ReaderContentBlock[];
}

export interface ReaderChapterWindow {
  bookId: string;
  currentIndex: number;
  totalChapters: number;
  window: number;
  type: ReaderContentMode;
  items: ReaderChapterWindowItem[];
}

interface ReaderChapterWindowResponse {
  data?: ReaderChapterWindow;
}

export const fetchReaderChapterWindow = async (
  bookId: string,
  index: number,
  window = 1,
  type: ReaderContentMode = 'full'
): Promise<ReaderChapterWindow> => {
  const query = new URLSearchParams({
    index: String(index),
    window: String(window),
    type
  });

  const payload = await apiGetJson<ReaderChapterWindowResponse>(
    `/api/v1/books/${encodeURIComponent(bookId)}/chapters?${query}`
  );
  if (!payload.data) {
    throw new Error('Reader chapter window response is missing data.');
  }

  return payload.data;
};
