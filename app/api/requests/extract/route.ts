import { authenticate } from '../../../../lib/auth';
import { extractDraft } from '../../../../lib/extraction';
import { errorResponse, jsonBody } from '../../../../lib/http';
import { extractionInputSchema } from '../../../../lib/validation';
import { ApiError } from '../../../../lib/workflow';

export async function POST(request: Request) {
  try {
    const actor = await authenticate(request);
    if (actor.role !== 'Creator') {
      throw new ApiError(403, 'FORBIDDEN', 'Only creators can extract a draft.');
    }
    const { notes } = extractionInputSchema.parse(await jsonBody(request));
    return Response.json({ draft: await extractDraft(notes) }, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
