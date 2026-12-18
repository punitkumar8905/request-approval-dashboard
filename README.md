# Request Desk

A Next.js App Router and TypeScript app for creating, submitting and reviewing approval requests.

## Run locally

Use Node.js 20.9 or later.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. With Supabase variables unset, development mode offers a Creator and a Reviewer demo login and stores requests in memory. Create a draft, submit it, use **Switch role**, then approve or reject it as a Reviewer. Development data resets when the server process restarts.

## Persistent storage and deployment

1. Create a Supabase project. Run `supabase/schema.sql` in the SQL Editor.
2. Create two email/password users in Supabase Authentication. Assign roles through administrator-controlled **app metadata**. Replace the UUIDs in the example before running it in the SQL Editor.

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
  || '{"role":"Creator"}'::jsonb
where id = '<creator-user-uuid>';

update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
  || '{"role":"Reviewer"}'::jsonb
where id = '<reviewer-user-uuid>';
```

3. Create a local `.env.local` file with `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`. Keep the service role key on the server. Set the same variables in your deployment host's environment settings. Do not commit `.env.local`.
4. Restart the development server and sign in with either account. For a production build, use `npm run build` and `npm start`. Use `npm run typecheck` to check types.

## Project structure

| Path | Purpose |
| --- | --- |
| `app/page.tsx`, `app/dashboard.tsx` | Entry point and role-aware dashboard |
| `app/api/session/route.ts` | Supabase sign-in and session verification |
| `app/api/requests/route.ts` | Create drafts and list visible requests |
| `app/api/requests/[id]/route.ts` | Submit, cancel, approve or reject a request |
| `lib/validation.ts`, `lib/http.ts` | Zod validation and structured API errors |
| `lib/auth.ts` | Server-side identity and role checks |
| `lib/workflow.ts` | Central role, ownership and status transition rules |
| `lib/requests.ts` | Storage, filtered reads and conditional status updates |
| `supabase/schema.sql` | Request table and database access restrictions |

## Workflow and assumptions

- A Creator can list and act on their own requests. A Reviewer sees submitted and resolved requests.
- Creators can submit drafts or cancel a draft or submitted request. Reviewers can approve or reject submitted requests. Approved, rejected and cancelled requests are terminal. The PRD leaves cancellation after rejection open to interpretation.
- The API verifies permissions for every request. Postgres status updates include the previous status in the update condition so two reviewers cannot finalize the same submitted request in different ways.
- The browser keeps its access token in memory. Reloading the app or an expired Supabase session requires signing in again.
- The invitation mentions structured LLM extraction. The PRD does not specify extraction input or output. This implementation assumes the Creator provides free-form notes and the AI extracts the PRD’s title and description. Reviewers and status changes stay outside the extraction flow.

## Structured extraction

To use OpenAI-powered extraction, set `OPENAI_API_KEY` in the server environment and restart local development or redeploy. `OPENAI_MODEL` defaults to `gpt-4.1-mini`. When the key is missing or the provider is unavailable, the endpoint creates a local title and description suggestion from the notes instead. Generated fields are validated with Zod and returned for review. Saving and submitting still require separate actions.

Sample notes for the demo: “I need an external monitor for the QA workstation. The built-in screen is too small to compare design mockups and browser output side by side.”

## API

| Method and path | Usage |
| --- | --- |
| `POST /api/session` | Sign in with email and password |
| `GET /api/session` | Get the current actor from a bearer token |
| `GET /api/requests` | List requests visible to the current actor |
| `POST /api/requests` | Create a draft with title and description |
| `POST /api/requests/extract` | Extract a title and description from Creator notes |
| `PATCH /api/requests/:id` | Send an action of submit, approve, reject or cancel |

Request endpoints require a bearer token. Errors use an `error` object with `code` and `message`, and Zod failures additionally include field details. Invalid payloads return 400, missing identity returns 401, disallowed roles or ownership return 403, missing requests return 404, and invalid or concurrent status changes return 409.
