-- Run once in Supabase: SQL Editor > New query > paste > Run.
-- The site encrypts everything before sending it, so these tables only ever hold unreadable text.
-- The first device to turn sync on claims the store. After that only devices with its link get in.
create table public.grow_space (
  one boolean primary key default true check (one),
  space text not null
);
create table public.grow_store (
  name text primary key check (length(name) < 80),
  rev bigint not null default 1,
  body text not null check (length(body) < 2200000)
);
-- No policies: nobody reads or writes the tables directly, only through the functions below.
alter table public.grow_space enable row level security;
alter table public.grow_store enable row level security;
revoke all on public.grow_space, public.grow_store from public, anon, authenticated;

create function public.grow_check(p_space text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.grow_space where space = encode(sha256(convert_to(p_space, 'UTF8')), 'hex')) then
    raise exception 'This link does not open the store' using errcode = '42501';
  end if;
end $$;

create function public.grow_claim(p_space text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_space !~ '^[0-9a-f]{64}$' then raise exception 'Bad link' using errcode = '22023'; end if;
  insert into public.grow_space (space) values (encode(sha256(convert_to(p_space, 'UTF8')), 'hex')) on conflict do nothing;
  perform public.grow_check(p_space);
end $$;

-- body is null when the caller already has this rev
create function public.grow_get(p_space text, p_name text, p_rev bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform public.grow_check(p_space);
  return (select jsonb_build_object('rev', rev, 'body', case when rev = p_rev then null else body end) from public.grow_store where name = p_name);
end $$;

create function public.grow_names(p_space text) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform public.grow_check(p_space);
  return (select coalesce(jsonb_agg(name), '[]') from public.grow_store);
end $$;

-- p_rev is the rev being replaced, 0 for a new entry. False means another device was first.
create function public.grow_put(p_space text, p_name text, p_rev bigint, p_body text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform public.grow_check(p_space);
  if p_rev = 0 then
    if (select count(*) from public.grow_store) >= 300 then raise exception 'The store is full' using errcode = '54000'; end if;
    insert into public.grow_store (name, body) values (p_name, p_body) on conflict do nothing;
  else
    update public.grow_store set rev = rev + 1, body = p_body where name = p_name and rev = p_rev;
  end if;
  return found;
end $$;

create function public.grow_remove(p_space text, p_names text[]) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.grow_check(p_space);
  delete from public.grow_store where name = any (p_names) and name <> 'data';
end $$;

revoke all on function public.grow_check(text), public.grow_claim(text), public.grow_get(text, text, bigint), public.grow_names(text),
  public.grow_put(text, text, bigint, text), public.grow_remove(text, text[]) from public, anon, authenticated;
grant execute on function public.grow_claim(text), public.grow_get(text, text, bigint), public.grow_names(text),
  public.grow_put(text, text, bigint, text), public.grow_remove(text, text[]) to anon;
