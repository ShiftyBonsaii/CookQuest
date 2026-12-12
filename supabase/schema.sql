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

-- ---------------------------------------------------------------------------
-- Family: a shared shopping list and Stash for several accounts.
-- Safe to run again: everything above and below only adds what's missing.
-- Each person belongs to at most one family. They join with its invite code.

create table if not exists public.families (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  code       text not null unique,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.family_members (
  family_id uuid not null references public.families (id) on delete cascade,
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name      text not null default '',
  joined_at timestamptz not null default now(),
  primary key (family_id, user_id),
  unique (user_id)
);

-- Same shape as items, but owned by a family instead of one person.
create table if not exists public.family_items (
  family_id  uuid not null references public.families (id) on delete cascade,
  kind       text not null,
  id         text not null,
  data       jsonb not null,
  updated_at bigint not null,
  deleted    boolean not null default false,
  updated_by uuid default auth.uid(),
  primary key (family_id, kind, id)
);

create index if not exists family_items_updated on public.family_items (family_id, updated_at);

-- The family of whoever is signed in (or null).
create or replace function public.my_family() returns uuid
language sql stable security definer set search_path = public as $$
  select family_id from public.family_members where user_id = auth.uid()
$$;

alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.family_items enable row level security;

drop policy if exists "my family" on public.families;
create policy "my family" on public.families
  for select using (id = public.my_family());

drop policy if exists "see members" on public.family_members;
create policy "see members" on public.family_members
  for select using (family_id = public.my_family());

drop policy if exists "rename me" on public.family_members;
create policy "rename me" on public.family_members
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "family rows" on public.family_items;
create policy "family rows" on public.family_items
  for all
  using (family_id = public.my_family())
  with check (family_id = public.my_family());

-- Start a family and join it. Returns the new family.
create or replace function public.create_family(p_name text, p_member text)
returns public.families
language plpgsql security definer set search_path = public as $$
declare
  f public.families;
  c text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if public.my_family() is not null then raise exception 'already in a family'; end if;
  loop
    -- No 0/O or 1/I, so codes are easy to read out loud.
    select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
      into c from generate_series(1, 6);
    exit when not exists (select 1 from public.families where code = c);
  end loop;
  insert into public.families (name, code) values (coalesce(nullif(trim(p_name), ''), 'Family'), c) returning * into f;
  insert into public.family_members (family_id, name) values (f.id, coalesce(p_member, ''));
  return f;
end $$;

-- Join a family with its invite code. Returns the family.
create or replace function public.join_family(p_code text, p_member text)
returns public.families
language plpgsql security definer set search_path = public as $$
declare
  f public.families;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into f from public.families where code = upper(trim(p_code));
  if f.id is null then raise exception 'family code not found'; end if;
  if public.my_family() is not null and public.my_family() <> f.id then raise exception 'already in a family'; end if;
  insert into public.family_members (family_id, name) values (f.id, coalesce(p_member, ''))
    on conflict (family_id, user_id) do nothing;
  return f;
end $$;

-- Leave your family. The last one out deletes it and its shared items.
create or replace function public.leave_family()
returns void
language plpgsql security definer set search_path = public as $$
declare
  fid uuid := public.my_family();
begin
  if fid is null then return; end if;
  delete from public.family_members where user_id = auth.uid();
  if not exists (select 1 from public.family_members where family_id = fid) then
    delete from public.families where id = fid;
  end if;
end $$;

grant select on public.families to authenticated;
grant select on public.family_members to authenticated;
grant update (name) on public.family_members to authenticated;
grant select, insert, update, delete on public.family_items to authenticated;
revoke execute on function public.my_family(), public.create_family(text, text), public.join_family(text, text), public.leave_family() from public, anon;
grant execute on function public.my_family(), public.create_family(text, text), public.join_family(text, text), public.leave_family() to authenticated;

-- ---------------------------------------------------------------------------
-- Photos: your food photos are stored as files in the "photos" bucket instead
-- of inside the synced data. Each person writes only to their own folder.
-- Files have long random names and the bucket can't be listed, so a photo can
-- only be opened by someone who has its link.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "photos: add own" on storage.objects;
create policy "photos: add own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "photos: see own" on storage.objects;
create policy "photos: see own" on storage.objects
  for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "photos: change own" on storage.objects;
create policy "photos: change own" on storage.objects
  for update to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "photos: remove own" on storage.objects;
create policy "photos: remove own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------------------
-- Sharing recipes with a link. A shared recipe is a copy, kept under a short
-- code. Anyone with the code can read that one recipe (even without an
-- account); nobody can list them.

create table if not exists public.shared_recipes (
  code       text primary key,
  data       jsonb not null,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.shared_recipes enable row level security;
-- No policies: the two functions below are the only way in.

create or replace function public.share_recipe(p_data jsonb)
returns text
language plpgsql security definer set search_path = public as $$
declare
  c text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if length(p_data::text) > 3000000 then raise exception 'recipe too big to share'; end if;
  loop
    select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
      into c from generate_series(1, 7);
    exit when not exists (select 1 from public.shared_recipes where code = c);
  end loop;
  insert into public.shared_recipes (code, data) values (c, p_data);
  return c;
end $$;

create or replace function public.get_shared_recipe(p_code text)
returns jsonb
language sql stable security definer set search_path = public as $$
  select data from public.shared_recipes where code = upper(trim(p_code));
$$;

revoke execute on function public.share_recipe(jsonb), public.get_shared_recipe(text) from public;
grant execute on function public.share_recipe(jsonb) to authenticated;
grant execute on function public.get_shared_recipe(text) to anon, authenticated;
