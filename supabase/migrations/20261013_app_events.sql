-- Lightweight analytics events for the campus onboarding + treat flow.
-- Run this once in the Supabase SQL editor. Safe to re-run (uses IF NOT EXISTS).

create table if not exists public.app_events (
  id uuid primary key default gen_random_uuid(),
  event text not null,
  props jsonb not null default '{}'::jsonb,
  platform text,
  user_id text,
  created_at timestamptz not null default now()
);

create index if not exists app_events_event_idx on public.app_events (event);
create index if not exists app_events_created_at_idx on public.app_events (created_at desc);

alter table public.app_events enable row level security;

-- Analytics are write-only from the app; nobody can read them back from the client.
create policy "anon can insert app_events"
  on public.app_events for insert
  to anon, authenticated
  with check (true);

create policy "no client reads"
  on public.app_events for select
  to anon, authenticated
  using (false);
