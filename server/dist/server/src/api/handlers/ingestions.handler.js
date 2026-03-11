import { ApiServiceError, asErrorResponse } from '../errors.js';
import { getGeneratedContent, getIngestionStatus, getParsedDocument, listIngestions, queueIngestion, requeueIngestion } from '../services/ingestions.service.js';
const requiredParam = (c, key) => {
    const value = c.req.param(key);
    if (!value) {
        throw new ApiServiceError(`missing route parameter: ${key}`, 'VALIDATION_MISSING_ROUTE_PARAM');
    }
    return value;
};
export const createIngestionHandler = (api) => async (c) => {
    try {
        const body = await c.req.parseBody({ all: true });
        const result = await queueIngestion(api.store, api.worker, body.file);
        return c.json({ success: true, data: result }, 202);
    }
    catch (error) {
        return asErrorResponse(error);
    }
};
export const requeueIngestionHandler = (api) => async (c) => {
    try {
        const result = await requeueIngestion(api.store, api.worker, requiredParam(c, 'id'));
        return c.json({ success: true, data: result }, 202);
    }
    catch (error) {
        return asErrorResponse(error);
    }
};
export const listIngestionsHandler = (api) => async (c) => {
    try {
        const data = await listIngestions(api.store);
        return c.json({ success: true, data });
    }
    catch (error) {
        return asErrorResponse(error);
    }
};
export const getIngestionHandler = (api) => async (c) => {
    try {
        const data = await getIngestionStatus(api.store, requiredParam(c, 'id'));
        return c.json({ success: true, data });
    }
    catch (error) {
        return asErrorResponse(error);
    }
};
export const getParsedHandler = (api) => async (c) => {
    try {
        const data = await getParsedDocument(api.store, requiredParam(c, 'id'));
        return c.json({ success: true, data });
    }
    catch (error) {
        return asErrorResponse(error);
    }
};
export const getContentHandler = (api) => async (c) => {
    try {
        const data = await getGeneratedContent(api.store, requiredParam(c, 'id'), requiredParam(c, 'type'));
        return c.json({ success: true, data });
    }
    catch (error) {
        return asErrorResponse(error);
    }
};
