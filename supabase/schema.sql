-- One table holds everything UniUU stores. Run this once in the Supabase SQL editor.
create table if not exists public.records (
  kind text not null,
  id text not null,
  data text not null,
  updated_at timestamptz not null default now(),
  primary key (kind, id)
);
-- Only the server (secret key) may read or write. Browsers have no access.
alter table public.records enable row level security;
revoke all on public.records from anon, authenticated;
grant select, insert, update, delete on public.records to service_role;
