-- Run once in Supabase: SQL Editor > New query > paste > Run
create table if not exists public.studio_drawings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.studio_drawings enable row level security;
drop policy if exists "own drawing only" on public.studio_drawings;
create policy "own drawing only" on public.studio_drawings for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.studio_drawings from anon;
grant select, insert, update, delete on public.studio_drawings to authenticated;
