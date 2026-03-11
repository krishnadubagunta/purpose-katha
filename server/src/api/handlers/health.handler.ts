import type { Context } from 'hono';

export const healthHandler = (c: Context) => c.json({ success: true, data: { status: 'ok' } });
