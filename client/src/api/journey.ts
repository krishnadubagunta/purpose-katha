import { apiPostJson } from "./http";

export type JourneyEvent = "start" | "continue" | "complete";

export interface JourneyUpsertPayload {
  userId: string;
  contentType: "full" | "abridged" | "bitesize";
  event: JourneyEvent;
  progress: number;
  position: string;
}

interface JourneyUpsertResponse {
  data?: unknown;
}

export const upsertReaderJourney = async (
  bookId: string,
  payload: JourneyUpsertPayload,
): Promise<void> => {
  await apiPostJson<JourneyUpsertResponse>(
    `/api/v1/books/${encodeURIComponent(bookId)}/journey`,
    payload,
  );
};
