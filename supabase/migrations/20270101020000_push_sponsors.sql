-- Push notifications (web push) and sponsors.

-- ================= Push =================
-- The keys are created in the admin's browser the first time the Push tab opens.
-- The private key stays readable by admins only; the public key is public (browsers need it to subscribe).
create table public.push_keys (
  id           int primary key default 1 check (id = 1),
  public_key   text not null check (public_key ~ '^[A-Za-z0-9_-]{80,100}$'),
  private_jwk  jsonb not null,
  created_at   timestamptz not null default now()
);
alter table public.push_keys enable row level security;
create policy "Push keys: admins read" on public.push_keys for select to authenticated using ((select public.is_admin()));
create policy "Push keys: admins create" on public.push_keys for insert to authenticated with check ((select public.is_admin()));
grant select, insert on public.push_keys to authenticated;

create or replace function public.push_public_key()
returns text
language sql
stable
security definer
set search_path = ''
as $$ select public_key from public.push_keys where id = 1; $$;
grant execute on function public.push_public_key() to anon, authenticated;

create table public.push_subs (
  id          bigint generated always as identity primary key,
  endpoint    text not null unique check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  p256dh      text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}$'),
  auth        text not null check (auth ~ '^[A-Za-z0-9_-]{16,32}$'),
  user_id     uuid references auth.users (id) on delete set null,
  lang        text not null default 'sq' check (lang in ('sq', 'en')),
  created_at  timestamptz not null default now(),
  last_ok     timestamptz
);
alter table public.push_subs enable row level security;
create policy "Push subs: admins read" on public.push_subs for select to authenticated using ((select public.is_admin()));
grant select on public.push_subs to authenticated;

create or replace function public.push_subscribe(endpoint text, p256dh text, auth text, lang text default 'sq')
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if push_subscribe.endpoint !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]*push\.apple\.com|[a-z0-9.-]*notify\.windows\.com)/' then
    raise exception 'bad_endpoint' using errcode = 'P0001';
  end if;
  insert into public.push_subs (endpoint, p256dh, auth, user_id, lang)
  values (push_subscribe.endpoint, push_subscribe.p256dh, push_subscribe.auth, auth.uid(), case when push_subscribe.lang = 'en' then 'en' else 'sq' end)
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, lang = excluded.lang,
    user_id = coalesce(excluded.user_id, public.push_subs.user_id);
end;
$$;
create or replace function public.push_unsubscribe(endpoint text)
returns void
language sql
volatile
security definer
set search_path = ''
as $$ delete from public.push_subs where endpoint = push_unsubscribe.endpoint; $$;
grant execute on function public.push_subscribe(text, text, text, text), public.push_unsubscribe(text) to anon, authenticated;

create table public.push_sends (
  id         bigint generated always as identity primary key,
  title      text not null check (char_length(title) between 1 and 80),
  body       text not null check (char_length(body) between 1 and 200),
  url        text check (url is null or char_length(url) <= 300),
  audience   text not null default 'all' check (audience in ('all', 'sq', 'en')),
  total      int not null default 0,
  ok         int not null default 0,
  failed     int not null default 0,
  sent_at    timestamptz not null default now()
);
alter table public.push_sends enable row level security;
create policy "Push sends: admins" on public.push_sends for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
grant select, insert, update on public.push_sends to authenticated;

-- After a send: mark the subscriptions that worked, and delete the ones the push service says are gone.
create or replace function public.admin_push_result(ok_ids bigint[], gone_ids bigint[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.push_subs set last_ok = now() where id = any(coalesce(ok_ids, '{}'));
  delete from public.push_subs where id = any(coalesce(gone_ids, '{}'));
end;
$$;
revoke execute on function public.admin_push_result(bigint[], bigint[]) from public, anon;
grant execute on function public.admin_push_result(bigint[], bigint[]) to authenticated;

-- ================= Sponsors =================
create table public.sponsors (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 2 and 120),
  logo_url    text check (logo_url is null or logo_url ~ '^https://'),
  link        text check (link is null or link ~ '^https://'),
  tagline_sq  text check (char_length(tagline_sq) <= 140),
  tagline_en  text check (char_length(tagline_en) <= 140),
  tier        text not null default 'partner' check (tier in ('kryesor', 'partner', 'mbeshtetes')),
  active      boolean not null default true,
  starts_on   date,
  ends_on     date,
  sort        int not null default 0,
  created_at  timestamptz not null default now()
);
alter table public.sponsors enable row level security;
create policy "Sponsors: everyone reads live" on public.sponsors for select to anon, authenticated
  using (active and (starts_on is null or starts_on <= (now() at time zone 'Europe/Tirane')::date)
                and (ends_on is null or ends_on >= (now() at time zone 'Europe/Tirane')::date));
create policy "Sponsors: admins read all" on public.sponsors for select to authenticated using ((select public.is_admin()));
create policy "Sponsors: admins add" on public.sponsors for insert to authenticated with check ((select public.is_admin()));
create policy "Sponsors: admins change" on public.sponsors for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Sponsors: admins delete" on public.sponsors for delete to authenticated using ((select public.is_admin()));
grant select on public.sponsors to anon, authenticated;
grant insert, update, delete on public.sponsors to authenticated;

-- The sponsor's contact person and the deal: admins only.
create table public.sponsor_private (
  sponsor_id  uuid primary key references public.sponsors (id) on delete cascade,
  contact     text check (char_length(contact) <= 300),
  price_note  text check (char_length(price_note) <= 300)
);
alter table public.sponsor_private enable row level security;
create policy "Sponsor private: admins" on public.sponsor_private for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
grant select, insert, update, delete on public.sponsor_private to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sponsor-logos', 'sponsor-logos', true, 1048576, array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'])
on conflict (id) do nothing;
create policy "Sponsor logos: admins upload" on storage.objects for insert to authenticated with check (bucket_id = 'sponsor-logos' and (select public.is_admin()));
create policy "Sponsor logos: admins change" on storage.objects for update to authenticated using (bucket_id = 'sponsor-logos' and (select public.is_admin()));
create policy "Sponsor logos: admins delete" on storage.objects for delete to authenticated using (bucket_id = 'sponsor-logos' and (select public.is_admin()));
create policy "Sponsor logos: admins list" on storage.objects for select to authenticated using (bucket_id = 'sponsor-logos' and (select public.is_admin()));

-- Views and clicks, for the sponsor's report. Anonymous; one view per sponsor per visit.
create table public.sponsor_events (
  id          bigint generated always as identity primary key,
  sponsor_id  uuid not null references public.sponsors (id) on delete cascade,
  type        text not null check (type in ('view', 'click')),
  sid         text check (sid ~ '^[a-z0-9]{8,32}$'),
  path        text check (char_length(path) <= 120),
  at          timestamptz not null default now()
);
create index sponsor_events_idx on public.sponsor_events (sponsor_id, at desc);
alter table public.sponsor_events enable row level security;

create or replace function public.sponsor_event(sponsor uuid, kind text, sid text default null, path text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if kind not in ('view', 'click') then return; end if;
  if sponsor_event.sid is not null and sponsor_event.sid !~ '^[a-z0-9]{8,32}$' then return; end if;
  if not exists (select 1 from public.sponsors s where s.id = sponsor and s.active) then return; end if;
  if kind = 'view' and sponsor_event.sid is not null and exists (
    select 1 from public.sponsor_events e where e.sponsor_id = sponsor and e.type = 'view' and e.sid = sponsor_event.sid and e.at > now() - interval '12 hours') then return; end if;
  if sponsor_event.sid is not null and (select count(*) from public.sponsor_events e where e.sid = sponsor_event.sid and e.at > now() - interval '1 hour') >= 100 then return; end if;
  insert into public.sponsor_events (sponsor_id, type, sid, path)
  values (sponsor, kind, sponsor_event.sid, left(regexp_replace(coalesce(sponsor_event.path, ''), '[^A-Za-z0-9/_.-]', '', 'g'), 120));
end;
$$;
grant execute on function public.sponsor_event(uuid, text, text, text) to anon, authenticated;

create or replace function public.admin_sponsor_stats(days int default 30)
returns table (sponsor_id uuid, views bigint, clicks bigint, by_day jsonb)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  tz text := 'Europe/Tirane';
  d int := greatest(1, least(coalesce(days, 30), 366));
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
  select s.id,
    (select count(*) from public.sponsor_events e where e.sponsor_id = s.id and e.type = 'view' and e.at > now() - make_interval(days => d)),
    (select count(*) from public.sponsor_events e where e.sponsor_id = s.id and e.type = 'click' and e.at > now() - make_interval(days => d)),
    (select jsonb_agg(jsonb_build_object('day', g.day,
        'views', (select count(*) from public.sponsor_events e where e.sponsor_id = s.id and e.type = 'view' and (e.at at time zone tz)::date = g.day),
        'clicks', (select count(*) from public.sponsor_events e where e.sponsor_id = s.id and e.type = 'click' and (e.at at time zone tz)::date = g.day)) order by g.day)
     from (select generate_series((now() at time zone tz)::date - (d - 1), (now() at time zone tz)::date, interval '1 day')::date as day) g)
  from public.sponsors s;
end;
$$;
revoke execute on function public.admin_sponsor_stats(int) from public, anon;
grant execute on function public.admin_sponsor_stats(int) to authenticated;
