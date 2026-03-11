import { ApiServiceError, asErrorResponse, errorResponse } from '../errors.js';
import { getJourney, upsertJourney } from '../services/journey.service.js';
const requiredParam = (c, key) => {
    const value = c.req.param(key);
    if (!value) {
        throw new ApiServiceError(`missing route parameter: ${key}`, 'VALIDATION_MISSING_ROUTE_PARAM');
    }
    return value;
};
export const postJourneyHandler = (api) => async (c) => {
    try {
        let payload;
        try {
            payload = await c.req.json();
        }
        catch {
            return errorResponse('invalid json body', 'VALIDATION_INVALID_JSON');
        }
        const data = await upsertJourney(api.store, requiredParam(c, 'id'), payload);
        return c.json({ success: true, data });
    }
    catch (error) {
        return asErrorResponse(error);
    }
};
export const getJourneyHandler = (api) => async (c) => {
    try {
        const data = await getJourney(api.store, requiredParam(c, 'id'), requiredParam(c, 'userId'));
        return c.json({ success: true, data });
    }
    catch (error) {
        return asErrorResponse(error);
    }
};
