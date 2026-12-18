import { authenticate, signIn } from '../../../lib/auth';
import { errorResponse, jsonBody } from '../../../lib/http';
import { loginSchema } from '../../../lib/validation';

export async function GET(request: Request) {
  try {
    return Response.json({ actor: await authenticate(request) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const { email, password } = loginSchema.parse(await jsonBody(request));
    return Response.json(await signIn(email, password), { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return errorResponse(error);
  }
}
