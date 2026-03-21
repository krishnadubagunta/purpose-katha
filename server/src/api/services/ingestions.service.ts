import { constants as fsConstants } from "node:fs";
import { access, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { config } from "../../config.js";
import { IngestionStore } from "../../db/store.js";
import type {
  ContentType,
  IngestionRecord,
  IngestionStatus,
} from "../../types/ingestion.js";
import { IngestionWorker } from "../../worker/ingestion-worker.js";
import { ApiServiceError } from "../errors.js";
import { generatedContentTypeSchema } from "../schemas/journey.js";
import { buildIngestionListItems } from "./ingestion-list.service.js";

const allowedExtensions = new Set(["epub", "pdf", "docx"]);

const isFileReadable = async (targetPath: string): Promise<boolean> => {
  try {
    await access(targetPath, fsConstants.R_OK);
    return true;
  } catch {
    return false;
  }
};

export const queueIngestion = async (
  store: IngestionStore,
  worker: IngestionWorker,
  fileInput: unknown,
): Promise<{
  ingestionId: string;
  bookId: string;
  status: IngestionStatus;
}> => {
  const file = Array.isArray(fileInput) ? fileInput[0] : fileInput;

  if (!(file instanceof File)) {
    throw new ApiServiceError(
      "`file` is required in multipart form-data",
      "VALIDATION_FILE_MISSING",
    );
  }

  if (file.size <= 0) {
    throw new ApiServiceError(
      "uploaded file is empty",
      "VALIDATION_EMPTY_FILE",
    );
  }

  if (file.size > config.MAX_UPLOAD_BYTES) {
    throw new ApiServiceError(
      "uploaded file exceeds configured limit",
      "VALIDATION_FILE_TOO_LARGE",
      413,
    );
  }

  const fileName = file.name || "upload.bin";
  const ext = path.extname(fileName).toLowerCase().replace(".", "");
  if (!allowedExtensions.has(ext)) {
    throw new ApiServiceError(
      "unsupported file type. Allowed: epub, pdf, docx",
      "VALIDATION_UNSUPPORTED_FILETYPE",
    );
  }

  const ingestionId = crypto.randomUUID();
  await mkdir(config.UPLOAD_DIR, { recursive: true });
  const tempPath = path.join(config.UPLOAD_DIR, `${ingestionId}.${ext}`);
  const bytes = Buffer.from(await file.arrayBuffer());
  await writeFile(tempPath, bytes);

  const now = new Date().toISOString();
  const record: IngestionRecord = {
    id: ingestionId,
    filename: fileName,
    filetype: ext,
    filePath: tempPath,
    title: null,
    author: null,
    coverImage: null,
    status: "queued",
    error: null,
    createdAt: now,
    updatedAt: now,
  };

  await store.createIngestion(record);
  worker.enqueue(ingestionId);

  return {
    ingestionId,
    bookId: ingestionId,
    status: "queued",
  };
};

export const requeueIngestion = async (
  store: IngestionStore,
  worker: IngestionWorker,
  id: string,
): Promise<{
  ingestionId: string;
  bookId: string;
  status: IngestionStatus;
}> => {
  const ingestion = await store.getIngestion(id);
  if (!ingestion) {
    throw new ApiServiceError(
      "ingestion not found",
      "INGESTION_NOT_FOUND",
      404,
    );
  }

  if (ingestion.status === "processing") {
    throw new ApiServiceError(
      "ingestion is already processing",
      "INGESTION_ALREADY_PROCESSING",
      409,
    );
  }

  await store.updateStatus(id, "queued", null);
  worker.enqueue(id);

  return {
    ingestionId: id,
    bookId: id,
    status: "queued",
  };
};

export const listIngestions = async (store: IngestionStore) => ({
  items: await buildIngestionListItems(store),
});

export const getIngestionStatus = async (store: IngestionStore, id: string) => {
  const ingestion = await store.getIngestion(id);
  if (!ingestion) {
    throw new ApiServiceError(
      "ingestion not found",
      "INGESTION_NOT_FOUND",
      404,
    );
  }

  return {
    ingestionId: ingestion.id,
    bookId: ingestion.id,
    title: ingestion.title,
    status: ingestion.status,
    filetype: ingestion.filetype,
    filename: ingestion.filename,
    coverImage: ingestion.coverImage,
    error: ingestion.error,
    createdAt: ingestion.createdAt,
    updatedAt: ingestion.updatedAt,
  };
};

export const getParsedDocument = async (
  store: IngestionStore,
  id: string,
): Promise<unknown> => {
  const ingestion = await store.getIngestion(id);
  if (!ingestion) {
    throw new ApiServiceError(
      "ingestion not found",
      "INGESTION_NOT_FOUND",
      404,
    );
  }

  const parsed = await store.getParsedDocument(id);
  if (!parsed) {
    throw new ApiServiceError(
      "parsed document not ready",
      "PARSED_NOT_READY",
      409,
    );
  }

  return JSON.parse(parsed);
};

export const getGeneratedContent = async (
  store: IngestionStore,
  id: string,
  typeInput: string,
) => {
  const parsedType = generatedContentTypeSchema.safeParse(typeInput);
  if (!parsedType.success) {
    throw new ApiServiceError(
      "content type must be abridged or bitesize",
      "VALIDATION_BAD_CONTENT_TYPE",
    );
  }

  const ingestion = await store.getIngestion(id);
  if (!ingestion) {
    throw new ApiServiceError(
      "ingestion not found",
      "INGESTION_NOT_FOUND",
      404,
    );
  }

  const type = parsedType.data as ContentType;
  const content = await store.getGeneratedContent(id, type);
  if (!content) {
    throw new ApiServiceError(
      "requested content is not ready",
      "CONTENT_NOT_READY",
      409,
    );
  }

  return {
    ingestionId: id,
    bookId: id,
    type,
    content,
  };
};
