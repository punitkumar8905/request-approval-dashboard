create table public.requests (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  description text not null check (char_length(btrim(description)) between 1 and 2000),
  status text not null default 'Draft'
    check (status in ('Draft', 'Submitted', 'Approved', 'Rejected', 'Cancelled')),
  "createdBy" uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

alter table public.requests enable row level security;
revoke all on public.requests from anon, authenticated;
grant select, insert, update on public.requests to service_role;
create index requests_creator_idx on public.requests ("createdBy", created_at desc);
create index requests_status_idx on public.requests (status, created_at desc);
