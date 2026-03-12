import type { IngestionStatus } from '../types.js';

export type UiBookStatus = 'pending' | 'processing' | 'complete';

export const resolveUiBookStatus = (status: IngestionStatus): UiBookStatus => {
  if (status === 'abridged_ready' || status === 'bitesize_ready' || status === 'processing') {
    return 'processing';
  }

  if (status === 'completed') {
    return 'complete';
  }

  return 'pending';
};

export const statusLabel = (status: IngestionStatus): string => {
  const ui = resolveUiBookStatus(status);
  if (ui === 'processing') {
    return 'Processing';
  }
  if (ui === 'complete') {
    return 'Complete';
  }
  return 'Pending';
};

export const coverImageSrc = (coverImage: string | null | undefined): string | null => {
  if (!coverImage || coverImage.trim().length === 0) {
    return null;
  }

  if (coverImage.startsWith('data:')) {
    return coverImage;
  }

  return `data:image/jpeg;base64,${coverImage}`;
};
