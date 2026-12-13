-- Run once in Supabase: SQL Editor > New query > paste > Run.
-- Then add one user (Authentication > Users) with the login from config.js. Only that user can reach the data.
create function public.is_grow_owner() returns boolean language sql stable
  set search_path = '' as $$ select coalesce((select auth.jwt()) ->> 'email' = 'grow-owner@example.com', false) $$;

create table public.grow_data (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  rev bigint not null default 1,
  entries jsonb not null
);
create table public.grow_photos (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  photo text not null check (length(photo) < 1500000),
  primary key (user_id, id)
);

alter table public.grow_data enable row level security;
alter table public.grow_photos enable row level security;

revoke all on public.grow_data, public.grow_photos from anon, authenticated;
grant select, insert, update on public.grow_data to authenticated;
grant select, insert, delete on public.grow_photos to authenticated;

create policy "Read own data" on public.grow_data for select to authenticated using ((select auth.uid()) = user_id);
create policy "Add own data" on public.grow_data for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Change own data" on public.grow_data for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Own photos" on public.grow_photos for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "Owner only" on public.grow_data as restrictive for all to authenticated
  using ((select public.is_grow_owner())) with check ((select public.is_grow_owner()));
create policy "Owner only" on public.grow_photos as restrictive for all to authenticated
  using ((select public.is_grow_owner())) with check ((select public.is_grow_owner()));
