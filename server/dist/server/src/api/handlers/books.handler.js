import { ApiServiceError, asErrorResponse } from '../errors.js';
import { getBookChapterWindow } from '../services/books.service.js';
const requiredParam = (c, key) => {
    const value = c.req.param(key);
    if (!value) {
        throw new ApiServiceError(`missing route parameter: ${key}`, 'VALIDATION_MISSING_ROUTE_PARAM');
    }
    return value;
};
export const getBookChaptersHandler = (api) => async (c) => {
    try {
        const data = await getBookChapterWindow(api.store, requiredParam(c, 'id'), c.req.query('index'), c.req.query('window'), c.req.query('type'));
        return c.json({ success: true, data });
    }
    catch (error) {
        return asErrorResponse(error);
    }
};
