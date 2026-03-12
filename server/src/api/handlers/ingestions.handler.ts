import type { Context } from 'hono';
import { ApiContext } from '../context.js';
import { ApiServiceError, asErrorResponse } from '../errors.js';
import {
  getGeneratedContent,
  getIngestionStatus,
  getParsedDocument,
  listIngestions,
  queueIngestion,
  requeueIngestion
} from '../services/ingestions.service.js';

const requiredParam = (c: Context, key: string): string => {
  const value = c.req.param(key);
  if (!value) {
    throw new ApiServiceError(`missing route parameter: ${key}`, 'VALIDATION_MISSING_ROUTE_PARAM');
  }
  return value;
};

export const createIngestionHandler = (api: ApiContext) => async (c: Context) => {
  try {
    const body = await c.req.parseBody({ all: true });
    const result = await queueIngestion(api.store, api.worker, body.file);
    return c.json({ success: true, data: result }, 202);
  } catch (error) {
    return asErrorResponse(error);
  }
};

export const requeueIngestionHandler = (api: ApiContext) => async (c: Context) => {
  try {
    const result = await requeueIngestion(api.store, api.worker, requiredParam(c, 'id'));
    return c.json({ success: true, data: result }, 202);
  } catch (error) {
    return asErrorResponse(error);
  }
};

export const listIngestionsHandler = (api: ApiContext) => async (c: Context) => {
  try {
    const data = await listIngestions(api.store);
    return c.json({ success: true, data });
  } catch (error) {
    return asErrorResponse(error);
  }
};

export const getIngestionHandler = (api: ApiContext) => async (c: Context) => {
  try {
    const data = await getIngestionStatus(api.store, requiredParam(c, 'id'));
    return c.json({ success: true, data });
  } catch (error) {
    return asErrorResponse(error);
  }
};

export const getParsedHandler = (api: ApiContext) => async (c: Context) => {
  try {
    const data = await getParsedDocument(api.store, requiredParam(c, 'id'));
    return c.json({ success: true, data });
  } catch (error) {
    return asErrorResponse(error);
  }
};

export const getContentHandler = (api: ApiContext) => async (c: Context) => {
  try {
    const data = await getGeneratedContent(api.store, requiredParam(c, 'id'), requiredParam(c, 'type'));
    return c.json({ success: true, data });
  } catch (error) {
    return asErrorResponse(error);
  }
};
