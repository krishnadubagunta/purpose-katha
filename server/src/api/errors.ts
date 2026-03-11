export class ApiServiceError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(message: string, code: string, status = 400) {
    super(message);
    this.name = 'ApiServiceError';
    this.code = code;
    this.status = status;
  }
}

export const errorResponse = (message: string, code: string, status = 400): Response =>
  new Response(
    JSON.stringify({
      success: false,
      error: { code, message }
    }),
    {
      status,
      headers: { 'content-type': 'application/json' }
    }
  );

export const asErrorResponse = (error: unknown): Response => {
  if (error instanceof ApiServiceError) {
    return errorResponse(error.message, error.code, error.status);
  }

  return errorResponse('internal server error', 'INTERNAL_SERVER_ERROR', 500);
};
