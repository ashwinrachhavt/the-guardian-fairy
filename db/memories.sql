-- Keepsake table (DECISIONS D5). Run once in the Supabase SQL editor.
-- No policies on purpose: with row level security on, only the service role (server routes) can read or write.
create table if not exists memories (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  session_id text not null,
  site text not null check (site in ('river', 'den')),
  sense text,
  memory_text text not null,
  forest_reply text
);
alter table memories enable row level security;
