import { authenticate } from '../../../lib/auth';
import { errorResponse, jsonBody } from '../../../lib/http';
import { createRequest, listRequests } from '../../../lib/requests';
import { createRequestSchema } from '../../../lib/validation';

export async function GET(request: Request) {
  try {
    const actor = await authenticate(request);
    return Response.json({ requests: await listRequests(actor) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await authenticate(request);
    const input = createRequestSchema.parse(await jsonBody(request));
    return Response.json({ request: await createRequest(actor, input) }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
