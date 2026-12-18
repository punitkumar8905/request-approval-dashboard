'use client';

import { useState, type FormEvent } from 'react';
import type { Action, Actor, ApprovalRequest } from '../lib/workflow';

const actionLabels: Record<Action, string> = {
  submit: 'Submit for review', cancel: 'Cancel request', approve: 'Approve', reject: 'Reject',
};

async function api<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const response = await fetch(path, { ...options, headers });
  const data = await response.json();
  if (!response.ok) {
    const fields = data.error?.fields as { field: string; message: string }[] | undefined;
    throw new Error(fields?.length
      ? fields.map(({ field, message }) => `${field}: ${message}`).join('. ')
      : data.error?.message ?? 'The operation failed.');
  }
  return data;
}

function availableActions(actor: Actor, request: ApprovalRequest): Action[] {
  if (actor.role === 'Reviewer') return request.status === 'Submitted' ? ['approve', 'reject'] : [];
  if (request.status === 'Draft') return ['submit', 'cancel'];
  return request.status === 'Submitted' ? ['cancel'] : [];
}

export default function Dashboard({ demo, extractionEnabled }: { demo: boolean; extractionEnabled: boolean }) {
  const [session, setSession] = useState<{ token: string; actor: Actor } | null>(null);
  const [requests, setRequests] = useState<ApprovalRequest[]>([]);
  const [notes, setNotes] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await work();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  async function refresh(token: string) {
    const result = await api<{ requests: ApprovalRequest[] }>('/api/requests', {}, token);
    setRequests(result.requests);
  }

  async function enter(token: string, actor: Actor) {
    await refresh(token);
    setSession({ token, actor });
  }

  function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(async () => {
      const { token, actor } = await api<{ token: string; actor: Actor }>('/api/session', {
        method: 'POST',
        body: JSON.stringify({ email: form.get('email'), password: form.get('password') }),
      });
      await enter(token, actor);
    });
  }

  function openDemo(role: 'creator' | 'reviewer') {
    const token = `demo-${role}`;
    void run(async () => {
      const { actor } = await api<{ actor: Actor }>('/api/session', {}, token);
      await enter(token, actor);
    });
  }

  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    void run(async () => {
      const result = await api<{ request: ApprovalRequest }>('/api/requests', {
        method: 'POST',
        body: JSON.stringify({ title, description }),
      }, session.token);
      setRequests((current) => [result.request, ...current]);
      setNotes('');
      setTitle('');
      setDescription('');
      setNotice('Draft saved.');
    });
  }

  function extract(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    void run(async () => {
      const { draft } = await api<{ draft: Pick<ApprovalRequest, 'title' | 'description'> }>(
        '/api/requests/extract', { method: 'POST', body: JSON.stringify({ notes }) }, session.token,
      );
      setTitle(draft.title);
      setDescription(draft.description);
      setNotice('Review the suggested fields before saving the draft.');
    });
  }

  function act(id: string, action: Action) {
    if (!session) return;
    void run(async () => {
      const result = await api<{ request: ApprovalRequest }>(`/api/requests/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      }, session.token);
      setRequests((current) => current.map((entry) => entry.id === id ? result.request : entry));
      setNotice(`Request marked ${result.request.status.toLowerCase()}.`);
    });
  }

  return (
    <>
      <header className="topbar">
        <div className="shell topbar-inner">
          <div className="brand"><span aria-hidden="true">✓</span> Request Desk</div>
          {session && <div className="actions">
            <span className="role">{session.actor.role}</span>
            <button className="secondary" disabled={busy} onClick={() => {
              setSession(null);
              setRequests([]);
              setNotes('');
              setTitle('');
              setDescription('');
              setError('');
              setNotice('');
            }}>{demo ? 'Switch role' : 'Sign out'}</button>
          </div>}
        </div>
      </header>

      <main className="shell">
        {error && <p className="feedback error" role="alert">{error}</p>}
        {notice && <p className="feedback" role="status">{notice}</p>}
        {!session ? (
          <section className="panel login">
            <h1>{demo ? 'Choose a demo role' : 'Sign in'}</h1>
            {demo ? <div className="actions">
              <button disabled={busy} onClick={() => openDemo('creator')}>Open as Creator</button>
              <button className="secondary" disabled={busy} onClick={() => openDemo('reviewer')}>Open as Reviewer</button>
            </div> : <form onSubmit={login}>
              <label>Email<input name="email" type="email" autoComplete="username" required /></label>
              <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
              <button disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
            </form>}
          </section>
        ) : (
          <>
            <div className="page-heading">
              <div><h1>{session.actor.role === 'Creator' ? 'My requests' : 'Review queue'}</h1>
                <p>{session.actor.role === 'Creator' ? 'Prepare drafts and track their status.' : 'Make decisions on submitted requests.'}</p>
              </div>
              <button className="secondary" disabled={busy} onClick={() => run(() => refresh(session.token))}>Refresh</button>
            </div>
            <div className={session.actor.role === 'Creator' ? 'dashboard-grid' : undefined}>
              {session.actor.role === 'Creator' && <section className="panel composer">
                <h2>New request</h2>
                {extractionEnabled && <details className="extraction">
                  <summary>Fill fields from notes</summary>
                  <form onSubmit={extract}>
                    <label>Request notes
                      <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={3}
                        maxLength={3000} required disabled={busy} />
                    </label>
                    <p className="form-help">Your notes are sent to OpenAI to suggest a title and description. Run this to replace the current form fields.</p>
                    <button className="secondary" disabled={busy}>Extract draft fields</button>
                  </form>
                </details>}
                <form onSubmit={create}>
                  <label>Title<input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} required disabled={busy} /></label>
                  <label>Description<textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={5} maxLength={2000} required disabled={busy} /></label>
                  <button disabled={busy}>Save draft</button>
                </form>
              </section>}
              <section aria-label="Requests" className="request-list">
                {!requests.length && <p className="panel empty">No requests to show.</p>}
                {requests.map((request) => <article className="panel request" key={request.id}>
                  <div className="request-heading"><h2>{request.title}</h2><span className={`status ${request.status.toLowerCase()}`}>{request.status}</span></div>
                  <p>{request.description}</p>
                  <div className="actions">
                    {availableActions(session.actor, request).map((action) =>
                      <button key={action} className={action === 'reject' || action === 'cancel' ? 'secondary' : undefined}
                        disabled={busy} onClick={() => act(request.id, action)}>{actionLabels[action]}</button>,
                    )}
                  </div>
                </article>)}
              </section>
            </div>
          </>
        )}
      </main>
    </>
  );
}
