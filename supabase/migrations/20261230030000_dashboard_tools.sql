-- Dashboard tools: activity events, announcements, template settings, promo codes, account actions.
-- Admins still never see what people wrote in their CVs.

-- ---------- Activity events (PDF downloads, shared-CV views) ----------
create table public.events (
  id          bigint generated always as identity primary key,
  type        text not null check (type in ('pdf_cv', 'pdf_letter', 'cv_shared_view')),
  user_id     uuid default auth.uid() references auth.users (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index events_created_at_idx on public.events (created_at);
create index events_user_id_idx on public.events (user_id);
alter table public.events enable row level security;
create policy "Events: anyone can record" on public.events
  for insert to anon, authenticated
  with check (user_id is null or user_id = (select auth.uid()));
create policy "Events: admins read" on public.events
  for select to authenticated using ((select public.is_admin()));
grant insert on public.events to anon, authenticated;
grant select on public.events to authenticated;

-- ---------- Announcements (banner on the website) ----------
create table public.announcements (
  id          uuid primary key default gen_random_uuid(),
  text_sq     text not null check (char_length(text_sq) between 1 and 300),
  text_en     text check (char_length(text_en) <= 300),
  link        text check (link is null or link ~ '^(https://|/|[a-z0-9\-]+\.html)'),
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);
alter table public.announcements enable row level security;
create policy "Announcements: everyone reads active" on public.announcements
  for select to anon, authenticated using (active);
create policy "Announcements: admins read all" on public.announcements
  for select to authenticated using ((select public.is_admin()));
create policy "Announcements: admins add" on public.announcements
  for insert to authenticated with check ((select public.is_admin()));
create policy "Announcements: admins change" on public.announcements
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Announcements: admins delete" on public.announcements
  for delete to authenticated using ((select public.is_admin()));
grant select on public.announcements to anon, authenticated;
grant insert, update, delete on public.announcements to authenticated;

-- ---------- Template settings (on/off, order, "New" badge) ----------
alter table public.templates add column badge text check (badge is null or char_length(badge) <= 20);
create policy "Templates: admins read all" on public.templates
  for select to authenticated using ((select public.is_admin()));
create policy "Templates: admins change" on public.templates
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
grant update (is_active, sort, badge) on public.templates to authenticated;

-- ---------- Promo / partner codes ----------
create table public.promo_codes (
  code        text primary key check (code ~ '^[A-Z0-9\-]{3,30}$'),
  plan        text not null default 'student' check (plan in ('student', 'pro', 'biznes')),
  note        text check (char_length(note) <= 200),
  max_uses    int check (max_uses is null or max_uses > 0),
  uses        int not null default 0,
  active      boolean not null default true,
  expires_at  timestamptz,
  created_at  timestamptz not null default now()
);
create table public.promo_redemptions (
  code        text not null references public.promo_codes (code) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  redeemed_at timestamptz not null default now(),
  primary key (code, user_id)
);
create index promo_redemptions_user_id_idx on public.promo_redemptions (user_id);
alter table public.promo_codes enable row level security;
alter table public.promo_redemptions enable row level security;
create policy "Codes: admins read" on public.promo_codes for select to authenticated using ((select public.is_admin()));
create policy "Codes: admins add" on public.promo_codes for insert to authenticated with check ((select public.is_admin()));
create policy "Codes: admins change" on public.promo_codes for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Codes: admins delete" on public.promo_codes for delete to authenticated using ((select public.is_admin()));
create policy "Redemptions: admins read" on public.promo_redemptions for select to authenticated using ((select public.is_admin()));
grant select, insert, update, delete on public.promo_codes to authenticated;
grant select on public.promo_redemptions to authenticated;

-- Anyone signed in can redeem a code for themselves.
create or replace function public.redeem_code(input text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  c public.promo_codes%rowtype;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  select * into c from public.promo_codes where code = upper(trim(coalesce(input, ''))) for update;
  if not found or not c.active then raise exception 'code_invalid'; end if;
  if c.expires_at is not null and c.expires_at < now() then raise exception 'code_expired'; end if;
  if exists (select 1 from public.promo_redemptions r where r.code = c.code and r.user_id = me) then return c.plan; end if;
  if c.max_uses is not null and c.uses >= c.max_uses then raise exception 'code_used_up'; end if;
  insert into public.promo_redemptions (code, user_id) values (c.code, me);
  update public.promo_codes set uses = uses + 1 where code = c.code;
  update public.profiles set plan = c.plan, is_student = (c.plan = 'student') where id = me;
  return c.plan;
end;
$$;
revoke execute on function public.redeem_code(text) from public, anon;
grant execute on function public.redeem_code(text) to authenticated;

-- ---------- Account actions: block, unblock, delete ----------
create or replace function public.admin_block_user(target uuid, block boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if exists (select 1 from auth.users u join public.admins a on a.email = lower(u.email) where u.id = target) then
    raise exception 'cannot_touch_admin';
  end if;
  update auth.users set banned_until = case when block then 'infinity'::timestamptz else null end where id = target;
end;
$$;

create or replace function public.admin_delete_user(target uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if exists (select 1 from auth.users u join public.admins a on a.email = lower(u.email) where u.id = target) then
    raise exception 'cannot_touch_admin';
  end if;
  delete from auth.users where id = target;  -- profiles, CVs, letters and code uses go with it
end;
$$;
revoke execute on function public.admin_block_user(uuid, boolean), public.admin_delete_user(uuid) from public, anon;
grant execute on function public.admin_block_user(uuid, boolean), public.admin_delete_user(uuid) to authenticated;

-- Admins may remove a deleted person's photos through the Storage API.
create policy "Photos: admins list" on storage.objects
  for select to authenticated using (bucket_id = 'cv-photos' and (select public.is_admin()));
create policy "Photos: admins delete" on storage.objects
  for delete to authenticated using (bucket_id = 'cv-photos' and (select public.is_admin()));

-- ---------- Richer numbers and account list ----------
create or replace function public.admin_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  out jsonb;
  since date := (now() - interval '29 days')::date;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  with days as (select d::date as day from generate_series(since, now()::date, interval '1 day') d)
  select jsonb_build_object(
    'accounts',        (select count(*) from public.profiles),
    'students',        (select count(*) from public.profiles where plan = 'student' or is_student),
    'accounts_7d',     (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'confirmed',       (select count(*) from auth.users where email_confirmed_at is not null),
    'blocked',         (select count(*) from auth.users where banned_until > now()),
    'cvs',             (select count(*) from public.cvs),
    'cvs_7d',          (select count(*) from public.cvs where created_at > now() - interval '7 days'),
    'shared',          (select count(*) from public.cvs where is_public),
    'shared_views',    (select count(*) from public.events where type = 'cv_shared_view'),
    'letters',         (select count(*) from public.cover_letters),
    'pdf',             (select count(*) from public.events where type in ('pdf_cv', 'pdf_letter')),
    'pdf_7d',          (select count(*) from public.events where type in ('pdf_cv', 'pdf_letter') and created_at > now() - interval '7 days'),
    'pdf_guests',      (select count(*) from public.events where type in ('pdf_cv', 'pdf_letter') and user_id is null),
    'messages_open',   (select count(*) from public.contact_messages where not handled),
    'messages_late',   (select count(*) from public.contact_messages where not handled and created_at < now() - interval '24 hours'),
    'funnel',          jsonb_build_object(
                         'accounts',  (select count(*) from public.profiles),
                         'confirmed', (select count(*) from auth.users u join public.profiles p on p.id = u.id where u.email_confirmed_at is not null),
                         'with_cv',   (select count(distinct user_id) from public.cvs),
                         'with_pdf',  (select count(distinct user_id) from public.events where type in ('pdf_cv', 'pdf_letter') and user_id is not null)),
    'signups_by_day',  (select jsonb_agg(jsonb_build_object('day', days.day, 'n', (select count(*) from public.profiles p where p.created_at::date = days.day)) order by days.day) from days),
    'cvs_by_day',      (select jsonb_agg(jsonb_build_object('day', days.day, 'n', (select count(*) from public.cvs c where c.created_at::date = days.day)) order by days.day) from days),
    'pdf_by_day',      (select jsonb_agg(jsonb_build_object('day', days.day, 'n', (select count(*) from public.events e where e.type in ('pdf_cv', 'pdf_letter') and e.created_at::date = days.day)) order by days.day) from days),
    'templates',       (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name_sq, 'n', coalesce(c.n, 0)) order by coalesce(c.n, 0) desc, t.sort), '[]'::jsonb)
                        from public.templates t
                        left join (select template_id, count(*) n from public.cvs group by 1) c on c.template_id = t.id),
    'languages',       (select coalesce(jsonb_object_agg(language, n), '{}'::jsonb) from (select language, count(*) n from public.cvs group by 1) x),
    'universities',    (select coalesce(jsonb_agg(jsonb_build_object('domain', dom, 'n', n) order by n desc), '[]'::jsonb)
                        from (select split_part(email, '@', 2) dom, count(*) n from public.profiles where email like '%.edu.al' group by 1 order by 2 desc limit 10) u)
  ) into out;
  return out;
end;
$$;

drop function public.admin_users(text, int);
create function public.admin_users(search text default '', lim int default 500)
returns table (id uuid, email text, full_name text, plan text, is_student boolean, university text, city text,
               created_at timestamptz, confirmed boolean, blocked boolean, is_admin boolean, last_sign_in timestamptz,
               cv_count bigint, letter_count bigint, pdf_count bigint, code text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
  select p.id, p.email, p.full_name, p.plan, p.is_student, p.university, p.city, p.created_at,
         (u.email_confirmed_at is not null), coalesce(u.banned_until > now(), false),
         exists (select 1 from public.admins a where a.email = lower(p.email)),
         u.last_sign_in_at,
         (select count(*) from public.cvs c where c.user_id = p.id),
         (select count(*) from public.cover_letters l where l.user_id = p.id),
         (select count(*) from public.events e where e.user_id = p.id and e.type in ('pdf_cv', 'pdf_letter')),
         (select r.code from public.promo_redemptions r where r.user_id = p.id order by r.redeemed_at desc limit 1)
  from public.profiles p
  left join auth.users u on u.id = p.id
  where coalesce(search, '') = ''
     or p.email ilike '%' || search || '%'
     or p.full_name ilike '%' || search || '%'
     or p.university ilike '%' || search || '%'
  order by p.created_at desc
  limit greatest(1, least(coalesce(lim, 500), 2000));
end;
$$;
revoke execute on function public.admin_users(text, int) from public, anon;
grant execute on function public.admin_users(text, int) to authenticated;
