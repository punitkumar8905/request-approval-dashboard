import { ZodError } from 'zod';
import { ApiError } from './workflow';

export async function jsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError(400, 'INVALID_JSON', 'Send a valid JSON body.');
  }
}

export function errorResponse(error: unknown) {
  if (error instanceof ZodError) {
    return Response.json({
      error: { code: 'VALIDATION_ERROR', message: 'Check the submitted fields.', fields: error.issues.map(
        ({ path, message }) => ({ field: path.join('.'), message }),
      ) },
    }, { status: 400 });
  }
  if (error instanceof ApiError) {
    return Response.json({ error: { code: error.code, message: error.message } }, { status: error.status });
  }
  console.error(error);
  return Response.json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong.' } }, { status: 500 });
}
