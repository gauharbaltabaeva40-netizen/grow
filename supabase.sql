-- Run once in Supabase: SQL Editor > New query > paste > Run.
create table public.grow_data (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  rev bigint not null default 1,
  entries jsonb not null
);

alter table public.grow_data enable row level security;

revoke all on public.grow_data from anon, authenticated;
grant select, insert, update on public.grow_data to authenticated;

create policy "Read own data" on public.grow_data for select to authenticated using ((select auth.uid()) = user_id);
create policy "Add own data" on public.grow_data for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Change own data" on public.grow_data for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
