import { ApiError, type Actor } from './workflow';

const url = process.env.SUPABASE_URL;
const anonKey = process.env.SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

export const supabase = url && anonKey && serviceKey ? { url, anonKey, serviceKey } : null;
const localDemo = process.env.NODE_ENV === 'development' && !url && !anonKey && !serviceKey;

const demos: Record<string, Actor> = {
  'demo-creator': { id: '00000000-0000-4000-8000-000000000001', role: 'Creator' },
  'demo-reviewer': { id: '00000000-0000-4000-8000-000000000002', role: 'Reviewer' },
};

function configuredSupabase() {
  if (!supabase) {
    throw new ApiError(503, 'CONFIGURATION_REQUIRED', 'Configure Supabase to use this deployment.');
  }
  return supabase;
}

export async function signIn(email: string, password: string) {
  const config = configuredSupabase();
  const response = await fetch(`${config.url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: config.anonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (response.status >= 500) throw new ApiError(502, 'AUTH_UNAVAILABLE', 'Sign-in is temporarily unavailable.');
  if (!response.ok) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Could not sign in with those credentials.');
  const session = await response.json();
  return { token: session.access_token, actor: toActor(session.user) };
}

function toActor(user: { id: string; app_metadata?: { role?: unknown } }): Actor {
  const role = user.app_metadata?.role;
  if (role !== 'Creator' && role !== 'Reviewer') {
    throw new ApiError(403, 'ROLE_REQUIRED', 'This account has no assigned application role.');
  }
  return { id: user.id, role };
}

export async function authenticate(request: Request): Promise<Actor> {
  const token = request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
  if (localDemo) {
    const actor = Object.hasOwn(demos, token) ? demos[token] : undefined;
    if (actor) return actor;
    throw new ApiError(401, 'INVALID_SESSION', 'Sign in again to continue.');
  }
  const config = configuredSupabase();
  const response = await fetch(`${config.url}/auth/v1/user`, {
    headers: { apikey: config.anonKey, Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (response.status >= 500) throw new ApiError(502, 'AUTH_UNAVAILABLE', 'Sign-in is temporarily unavailable.');
  if (!response.ok) throw new ApiError(401, 'INVALID_SESSION', 'Sign in again to continue.');
  return toActor(await response.json());
}

export { localDemo };
