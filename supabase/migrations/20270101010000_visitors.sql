-- Visitor statistics: anonymous page views and "on the site now".
-- No cookies, no IP addresses. A visit id is a random number kept only for the open browser tab.

create table public.page_views (
  id        bigint generated always as identity primary key,
  at        timestamptz not null default now(),
  sid       text not null check (sid ~ '^[a-z0-9]{8,32}$'),
  path      text not null check (char_length(path) between 1 and 120),
  ref_host  text check (char_length(ref_host) <= 120),
  source    text check (char_length(source) <= 40),
  device    text check (device in ('telefon', 'tablet', 'kompjuter')),
  country   text check (country ~ '^[A-Z]{2}$'),
  signed_in boolean not null default false
);
create index page_views_at_idx on public.page_views (at desc);

create table public.live_visitors (
  sid        text primary key check (sid ~ '^[a-z0-9]{8,32}$'),
  path       text not null check (char_length(path) between 1 and 120),
  device     text check (device in ('telefon', 'tablet', 'kompjuter')),
  country    text check (country ~ '^[A-Z]{2}$'),
  source     text check (char_length(source) <= 40),
  first_seen timestamptz not null default now(),
  last_seen  timestamptz not null default now()
);
create index live_visitors_seen_idx on public.live_visitors (last_seen desc);

alter table public.page_views enable row level security;
alter table public.live_visitors enable row level security;
-- No policies: nobody reads or writes these tables directly. Writes go through track_hit, reads through admin_traffic.

-- Called by the site (through the /api/hit function, which adds the country).
-- view = true for a page load, false for the 30-second "still here" signal.
create or replace function public.track_hit(sid text, path text, ref_host text default null, source text default null,
                                            device text default null, country text default null, view boolean default true)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  p text := left(regexp_replace(coalesce(path, '/'), '[^A-Za-z0-9/_.-]', '', 'g'), 120);
  r text := nullif(left(lower(regexp_replace(coalesce(ref_host, ''), '[^A-Za-z0-9.-]', '', 'g')), 120), '');
  s text := nullif(left(lower(regexp_replace(coalesce(source, ''), '[^A-Za-z0-9_-]', '', 'g')), 40), '');
  d text := case when device in ('telefon', 'tablet', 'kompjuter') then device end;
  c text := case when upper(coalesce(country, '')) ~ '^[A-Z]{2}$' and upper(country) not in ('XX', 'T1') then upper(country) end;
begin
  if track_hit.sid is null or track_hit.sid !~ '^[a-z0-9]{8,32}$' then return; end if;
  if p = '' then p := '/'; end if;
  if p ~ '^/(admin|afishe)' then return; end if;
  if view then
    -- at most 60 page views per visit id per hour, so one tab can't flood the numbers
    if (select count(*) from public.page_views v where v.sid = track_hit.sid and v.at > now() - interval '1 hour') >= 60 then return; end if;
    insert into public.page_views (sid, path, ref_host, source, device, country, signed_in)
    values (track_hit.sid, p, r, s, d, c, auth.uid() is not null);
  end if;
  insert into public.live_visitors as lv (sid, path, device, country, source)
  values (track_hit.sid, p, d, c, s)
  on conflict (sid) do update set path = excluded.path, last_seen = now(),
    device = coalesce(excluded.device, lv.device), country = coalesce(excluded.country, lv.country), source = coalesce(lv.source, excluded.source);
  -- tidy up now and then
  if random() < 0.02 then delete from public.live_visitors where last_seen < now() - interval '1 hour'; end if;
end;
$$;
revoke execute on function public.track_hit(text, text, text, text, text, text, boolean) from public;
grant execute on function public.track_hit(text, text, text, text, text, text, boolean) to anon, authenticated;

-- Admin: everything the Visitors tab shows. Days are counted in Albanian time.
create or replace function public.admin_traffic()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  tz text := 'Europe/Tirane';
  today date := (now() at time zone tz)::date;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return jsonb_build_object(
    'live_now', (select count(*) from public.live_visitors where last_seen > now() - interval '75 seconds'),
    'live', (select coalesce(jsonb_agg(x order by x->>'seen'), '[]'::jsonb) from (
        select jsonb_build_object('path', path, 'device', device, 'country', country, 'source', source,
                                  'seen', extract(epoch from now() - last_seen)::int, 'since', extract(epoch from now() - first_seen)::int) x
        from public.live_visitors where last_seen > now() - interval '75 seconds' order by last_seen desc limit 50) t),
    'today_views', (select count(*) from public.page_views where (at at time zone tz)::date = today),
    'today_visitors', (select count(distinct sid) from public.page_views where (at at time zone tz)::date = today),
    'views_7d', (select count(*) from public.page_views where at > now() - interval '7 days'),
    'visitors_7d', (select count(distinct sid) from public.page_views where at > now() - interval '7 days'),
    'views_30d', (select count(*) from public.page_views where at > now() - interval '30 days'),
    'visitors_30d', (select count(distinct sid) from public.page_views where at > now() - interval '30 days'),
    'views_all', (select count(*) from public.page_views),
    'by_day', (select jsonb_agg(jsonb_build_object('day', d.day,
                  'views', (select count(*) from public.page_views v where (v.at at time zone tz)::date = d.day),
                  'visitors', (select count(distinct v.sid) from public.page_views v where (v.at at time zone tz)::date = d.day)) order by d.day)
               from (select generate_series(today - 29, today, interval '1 day')::date as day) d),
    'by_hour', (select jsonb_agg(jsonb_build_object('hour', h, 'n', (select count(*) from public.page_views v
                  where v.at > now() - interval '24 hours' and extract(hour from v.at at time zone tz) = h)) order by h)
               from generate_series(0, 23) h),
    'pages', (select coalesce(jsonb_agg(jsonb_build_object('name', path, 'n', n) order by n desc), '[]'::jsonb) from (
        select path, count(*) n from public.page_views where at > now() - interval '30 days' group by path order by n desc limit 15) t),
    'referrers', (select coalesce(jsonb_agg(jsonb_build_object('name', ref_host, 'n', n) order by n desc), '[]'::jsonb) from (
        select coalesce(ref_host, '') ref_host, count(distinct sid) n from public.page_views where at > now() - interval '30 days' group by 1 order by n desc limit 12) t),
    'sources', (select coalesce(jsonb_agg(jsonb_build_object('name', source, 'n', n) order by n desc), '[]'::jsonb) from (
        select source, count(distinct sid) n from public.page_views where at > now() - interval '30 days' and source is not null group by source order by n desc limit 12) t),
    'countries', (select coalesce(jsonb_agg(jsonb_build_object('name', country, 'n', n) order by n desc), '[]'::jsonb) from (
        select coalesce(country, '') country, count(distinct sid) n from public.page_views where at > now() - interval '30 days' group by 1 order by n desc limit 12) t),
    'devices', (select coalesce(jsonb_agg(jsonb_build_object('name', device, 'n', n) order by n desc), '[]'::jsonb) from (
        select coalesce(device, '') device, count(distinct sid) n from public.page_views where at > now() - interval '30 days' group by 1 order by n desc) t),
    'signed_in_share', (select case when count(*) = 0 then 0 else round(100.0 * count(*) filter (where signed_in) / count(*)) end
                        from public.page_views where at > now() - interval '30 days')
  );
end;
$$;
revoke execute on function public.admin_traffic() from public, anon;
grant execute on function public.admin_traffic() to authenticated;
