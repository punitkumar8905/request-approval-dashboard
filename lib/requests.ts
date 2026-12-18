import { localDemo, supabase } from './auth';
import { ApiError, nextStatus, type Action, type Actor, type ApprovalRequest } from './workflow';

const runtime = globalThis as typeof globalThis & { approvalRequests?: Map<string, ApprovalRequest> };
const memory = runtime.approvalRequests ??= new Map<string, ApprovalRequest>();

async function database(query = '', init: RequestInit = {}): Promise<ApprovalRequest[]> {
  if (!supabase) throw new ApiError(503, 'CONFIGURATION_REQUIRED', 'Configure Supabase to store requests.');
  const response = await fetch(`${supabase.url}/rest/v1/requests?${query}`, {
    ...init,
    cache: 'no-store',
    headers: {
      apikey: supabase.serviceKey,
      Authorization: `Bearer ${supabase.serviceKey}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
  });
  if (!response.ok) throw new ApiError(502, 'STORAGE_ERROR', 'Request storage is temporarily unavailable.');
  return response.json();
}

export async function listRequests(actor: Actor) {
  if (localDemo) {
    return [...memory.values()].reverse().filter((entry) =>
      actor.role === 'Creator' ? entry.createdBy === actor.id : entry.status !== 'Draft',
    );
  }
  const filter = actor.role === 'Creator' ? `createdBy=eq.${actor.id}` : 'status=neq.Draft';
  return database(`${filter}&order=created_at.desc&select=id,title,description,status,createdBy`);
}

export async function createRequest(
  actor: Actor, input: Pick<ApprovalRequest, 'title' | 'description'>,
) {
  if (actor.role !== 'Creator') throw new ApiError(403, 'FORBIDDEN', 'Only creators can make requests.');
  const entry: ApprovalRequest = { id: crypto.randomUUID(), ...input, createdBy: actor.id, status: 'Draft' };
  if (localDemo) {
    memory.set(entry.id, entry);
    return entry;
  }
  await database('', { method: 'POST', body: JSON.stringify(entry) });
  return entry;
}

export async function changeRequest(actor: Actor, id: string, action: Action) {
  const entry = localDemo ? memory.get(id) : (await database(`id=eq.${id}`))[0];
  if (!entry) throw new ApiError(404, 'NOT_FOUND', 'Request was not found.');

  const status = nextStatus(actor, entry, action);
  const updated = { ...entry, status };
  if (localDemo) {
    memory.set(id, updated);
    return updated;
  }

  const [saved] = await database(`id=eq.${id}&status=eq.${entry.status}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
  if (!saved) throw new ApiError(409, 'REQUEST_CHANGED', 'This request changed. Refresh and try again.');
  return saved;
}
