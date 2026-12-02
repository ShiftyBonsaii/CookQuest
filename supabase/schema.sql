-- Run this once in Supabase: SQL Editor → New query → paste → Run.
-- One table holds everything the app syncs (recipes, cooking log, profile,
-- and later the Stash). Each row belongs to one signed-in user, and Row Level
-- Security makes sure nobody can read anyone else's rows.

create table if not exists public.items (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind       text not null,          -- 'recipe' | 'cook' | 'profile' | ...
  id         text not null,
  data       jsonb not null,
  updated_at bigint not null,        -- milliseconds, set by the app; newest copy wins
  deleted    boolean not null default false,
  primary key (user_id, kind, id)
);

alter table public.items enable row level security;

drop policy if exists "own rows" on public.items;
create policy "own rows" on public.items
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists items_user_updated on public.items (user_id, updated_at);

-- Newer Supabase projects don't give signed-in users access to new tables
-- automatically. Without this, sync fails with "permission denied for table items".
grant select, insert, update, delete on public.items to authenticated;
