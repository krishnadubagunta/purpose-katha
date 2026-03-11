import { apiGetJson, apiPostForm, apiPostJson } from './http';
import type { IngestionListItem } from '../types';

interface IngestionsListResponse {
  data?: {
    items?: IngestionListItem[];
  };
}

interface UploadIngestionResponse {
  data?: {
    ingestionId?: string;
  };
}

interface RequeueIngestionResponse {
  data?: {
    ingestionId?: string;
  };
}

interface IngestionStatusResponse {
  data?: {
    ingestionId?: string;
    bookId?: string;
    title?: string | null;
    status?: string;
    filetype?: string;
    filename?: string;
    coverImage?: string | null;
    error?: string | null;
    createdAt?: string;
    updatedAt?: string;
  };
}

export const fetchIngestions = async (): Promise<IngestionListItem[]> => {
  const payload = await apiGetJson<IngestionsListResponse>('/api/v1/ingestions');
  return payload.data?.items ?? [];
};

export const fetchIngestion = async (
  ingestionId: string,
): Promise<{ title: string | null }> => {
  const payload = await apiGetJson<IngestionStatusResponse>(
    `/api/v1/ingestions/${encodeURIComponent(ingestionId)}`,
  );

  return {
    title: payload.data?.title ?? null,
  };
};

export const uploadIngestion = async (file: File): Promise<void> => {
  const body = new FormData();
  body.append('file', file);
  await apiPostForm<UploadIngestionResponse>('/api/v1/ingestions', body);
};

export const requeueIngestion = async (ingestionId: string): Promise<void> => {
  await apiPostJson<RequeueIngestionResponse>(`/api/v1/ingestions/${ingestionId}/requeue`);
};
