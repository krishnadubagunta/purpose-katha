import { IngestionStore } from '../../db/store.js';
import type { IngestionListItem, IngestionRecord } from '../../types/ingestion.js';

const titleFromFilename = (filename: string): string => {
  const withoutExt = filename.replace(/\.[^/.]+$/, '').trim();
  return withoutExt.length > 0 ? withoutExt : filename;
};

const readBookMetadata = (
  ingestion: IngestionRecord,
  parsedDocument: string | null
): { title: string; author: string; coverImage: string | null } => {
  const fallbackTitle = titleFromFilename(ingestion.filename);
  const fallbackAuthor = 'Unknown author';

  const title = ingestion.title && ingestion.title.trim().length > 0 ? ingestion.title : fallbackTitle;
  const author = ingestion.author && ingestion.author.trim().length > 0 ? ingestion.author : fallbackAuthor;

  if (!parsedDocument) {
    return { title, author, coverImage: ingestion.coverImage };
  }

  try {
    const parsed = JSON.parse(parsedDocument) as { cover_image?: unknown };
    const parsedCoverImage =
      typeof parsed.cover_image === 'string' && parsed.cover_image.trim().length > 0 ? parsed.cover_image : null;

    return {
      title,
      author,
      coverImage: ingestion.coverImage ?? parsedCoverImage
    };
  } catch {
    return { title, author, coverImage: ingestion.coverImage };
  }
};

export const buildIngestionListItems = async (store: IngestionStore): Promise<IngestionListItem[]> => {
  const ingestions = await store.listIngestions();

  return Promise.all(
    ingestions.map(async (ingestion) => {
      const shouldReadParsed = !['queued', 'processing', 'failed'].includes(ingestion.status);
      const parsed = shouldReadParsed ? await store.getParsedDocument(ingestion.id) : null;
      const metadata = readBookMetadata(ingestion, parsed);

      return {
        ingestionId: ingestion.id,
        bookId: ingestion.id,
        title: metadata.title,
        author: metadata.author,
        coverImage: metadata.coverImage,
        filename: ingestion.filename,
        filetype: ingestion.filetype,
        status: ingestion.status,
        error: ingestion.error,
        createdAt: ingestion.createdAt,
        updatedAt: ingestion.updatedAt
      };
    })
  );
};
