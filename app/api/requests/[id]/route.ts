import { z } from 'zod';
import { authenticate } from '../../../../lib/auth';
import { errorResponse, jsonBody } from '../../../../lib/http';
import { changeRequest } from '../../../../lib/requests';
import { actionSchema } from '../../../../lib/validation';

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await authenticate(request);
    const id = z.uuid().parse((await context.params).id);
    const { action } = actionSchema.parse(await jsonBody(request));
    return Response.json({ request: await changeRequest(actor, id, action) });
  } catch (error) {
    return errorResponse(error);
  }
}
