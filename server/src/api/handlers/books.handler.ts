import type { Context } from 'hono';
import { ApiContext } from '../context.js';
import { ApiServiceError, asErrorResponse } from '../errors.js';
import { getBookChapterWindow } from '../services/books.service.js';

const requiredParam = (c: Context, key: string): string => {
  const value = c.req.param(key);
  if (!value) {
    throw new ApiServiceError(`missing route parameter: ${key}`, 'VALIDATION_MISSING_ROUTE_PARAM');
  }
  return value;
};

export const getBookChaptersHandler = (api: ApiContext) => async (c: Context) => {
  try {
    const data = await getBookChapterWindow(
      api.store,
      requiredParam(c, 'id'),
      c.req.query('index'),
      c.req.query('window'),
      c.req.query('type')
    );
    return c.json({ success: true, data });
  } catch (error) {
    return asErrorResponse(error);
  }
};
