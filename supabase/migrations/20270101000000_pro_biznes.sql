-- Pro and Biznes packages: prices, orders, plan end dates, teams (organisations) with a logo,
-- CVs shared with the team, and database rules so paid features stay paid.

-- ---------- Prices (the admin can change them from the dashboard) ----------
create table public.plans (
  id           text primary key check (id in ('falas', 'student', 'pro', 'biznes')),
  price_month  int check (price_month is null or price_month >= 0),
  price_year   int check (price_year is null or price_year >= 0),
  seats        int check (seats is null or seats > 0),
  note_sq      text check (char_length(note_sq) <= 200),
  note_en      text check (char_length(note_en) <= 200),
  updated_at   timestamptz not null default now()
);
insert into public.plans (id, price_month, price_year, seats, note_sq, note_en) values
  ('falas', 0, 0, null, 'Për këdo', 'For everyone'),
  ('student', 0, 0, null, 'Me email-in e universitetit (.edu.al)', 'With a university email (.edu.al)'),
  ('pro', 500, 4000, null, 'Për punëkërkues që duan të dallohen', 'For job seekers who want to stand out'),
  ('biznes', 5000, 50000, 50, 'Për shkolla, universitete dhe agjenci punësimi', 'For schools, universities and job agencies');
alter table public.plans enable row level security;
create policy "Plans: everyone reads" on public.plans for select to anon, authenticated using (true);
create policy "Plans: admins change" on public.plans for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
grant select on public.plans to anon, authenticated;
grant update (price_month, price_year, seats, note_sq, note_en, updated_at) on public.plans to authenticated;

-- ---------- Plan end date ----------
alter table public.profiles add column plan_until timestamptz;

-- ---------- Teams (Biznes) ----------
create table public.orgs (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 2 and 120),
  owner       uuid not null unique references auth.users (id) on delete cascade,
  join_code   text not null unique check (join_code ~ '^EKIP-[A-Z0-9]{6}$'),
  logo_url    text check (logo_url is null or char_length(logo_url) <= 500),
  created_at  timestamptz not null default now()
);
create table public.org_members (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  org_id     uuid not null references public.orgs (id) on delete cascade,
  role       text not null default 'member' check (role in ('owner', 'member')),
  joined_at  timestamptz not null default now()
);
create index org_members_org_idx on public.org_members (org_id);
alter table public.orgs enable row level security;
alter table public.org_members enable row level security;
-- Everything about teams goes through the functions below.

alter table public.cvs add column org_shared boolean not null default false;

-- ---------- The plan someone really has today ----------
-- Pro/Biznes count until plan_until. Members of an active team get Pro. Students keep Student.
create or replace function public.plan_of(uid uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p.plan in ('pro', 'biznes') and (p.plan_until is null or p.plan_until > now()) then p.plan
    when exists (
      select 1 from public.org_members m
      join public.orgs o on o.id = m.org_id
      join public.profiles op on op.id = o.owner
      where m.user_id = uid and m.role = 'member'
        and op.plan = 'biznes' and (op.plan_until is null or op.plan_until > now())
    ) then 'pro'
    when p.is_student or p.plan = 'student' then 'student'
    else 'falas'
  end
  from public.profiles p where p.id = uid;
$$;
revoke execute on function public.plan_of(uuid) from public, anon;
grant execute on function public.plan_of(uuid) to authenticated;

-- ---------- Paid features, checked by the database ----------
drop policy "Letters: create own" on public.cover_letters;
create policy "Letters: create own" on public.cover_letters
  for insert to authenticated
  with check ((select auth.uid()) = user_id and coalesce(public.plan_of((select auth.uid())), 'falas') <> 'falas');

create or replace function public.cvs_check_plan()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_public and (tg_op = 'INSERT' or not old.is_public)
     and coalesce(public.plan_of(new.user_id), 'falas') = 'falas' then
    raise exception 'plan_required' using errcode = 'P0001';
  end if;
  if new.org_shared and (tg_op = 'INSERT' or not old.org_shared)
     and not exists (select 1 from public.org_members m where m.user_id = new.user_id and m.role = 'member') then
    raise exception 'no_team' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger cvs_check_plan before insert or update of is_public, org_shared on public.cvs
  for each row execute function public.cvs_check_plan();

-- The team owner can read the CVs members chose to share with the team.
create or replace function public.owns_team_of(member uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.org_members m join public.orgs o on o.id = m.org_id
    where m.user_id = member and m.role = 'member' and o.owner = auth.uid()
  );
$$;
revoke execute on function public.owns_team_of(uuid) from public, anon;
grant execute on function public.owns_team_of(uuid) to authenticated;
create policy "CVs: team owner reads shared" on public.cvs
  for select to authenticated using (org_shared and public.owns_team_of(user_id));

-- ---------- Team logos (public pictures) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('org-logos', 'org-logos', true, 1048576, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;
create policy "Logos: owner uploads" on storage.objects for insert to authenticated
  with check (bucket_id = 'org-logos' and exists (select 1 from public.orgs o where o.id::text = (storage.foldername(name))[1] and o.owner = (select auth.uid())));
create policy "Logos: owner changes" on storage.objects for update to authenticated
  using (bucket_id = 'org-logos' and exists (select 1 from public.orgs o where o.id::text = (storage.foldername(name))[1] and o.owner = (select auth.uid())));
create policy "Logos: owner deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'org-logos' and exists (select 1 from public.orgs o where o.id::text = (storage.foldername(name))[1] and o.owner = (select auth.uid())));
create policy "Logos: owner lists" on storage.objects for select to authenticated
  using (bucket_id = 'org-logos' and exists (select 1 from public.orgs o where o.id::text = (storage.foldername(name))[1] and o.owner = (select auth.uid())));

-- ---------- Everything the site needs to know about my account ----------
create or replace function public.my_account()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  p public.profiles;
  o public.orgs;
  m public.org_members;
begin
  if me is null then return null; end if;
  select * into p from public.profiles where id = me;
  select * into m from public.org_members where user_id = me;
  if m.org_id is not null then select * into o from public.orgs where id = m.org_id; end if;
  return jsonb_build_object(
    'plan', public.plan_of(me),
    'base_plan', p.plan,
    'plan_until', p.plan_until,
    'expired', p.plan in ('pro', 'biznes') and p.plan_until is not null and p.plan_until <= now(),
    'team', case when o.id is null then null else jsonb_build_object(
      'id', o.id, 'name', o.name, 'logo_url', o.logo_url, 'role', m.role,
      'active', exists (select 1 from public.profiles op where op.id = o.owner and op.plan = 'biznes' and (op.plan_until is null or op.plan_until > now())),
      'join_code', case when m.role = 'owner' then o.join_code end,
      'members', case when m.role = 'owner' then (select count(*) from public.org_members x where x.org_id = o.id and x.role = 'member') end,
      'seats', case when m.role = 'owner' then (select seats from public.plans where id = 'biznes') end
    ) end
  );
end;
$$;

create or replace function public.new_join_code()
returns text
language sql
volatile
set search_path = ''
as $$
  select 'EKIP-' || string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
  from generate_series(1, 6);
$$;

-- A Biznes customer creates their team.
create or replace function public.create_team(team_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  new_id uuid;
begin
  if me is null then raise exception 'not allowed' using errcode = '42501'; end if;
  if public.plan_of(me) <> 'biznes' then raise exception 'plan_required' using errcode = 'P0001'; end if;
  if exists (select 1 from public.org_members where user_id = me) then raise exception 'already_in_team' using errcode = 'P0001'; end if;
  if char_length(trim(coalesce(team_name, ''))) < 2 then raise exception 'name_required' using errcode = 'P0001'; end if;
  insert into public.orgs (name, owner, join_code) values (trim(team_name), me, public.new_join_code()) returning id into new_id;
  insert into public.org_members (user_id, org_id, role) values (me, new_id, 'owner');
  return public.my_account();
end;
$$;

-- The owner renames the team, sets the logo, or makes a new join code.
create or replace function public.update_team(team_name text default null, logo text default null, new_code boolean default false, clear_logo boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.orgs;
begin
  select * into o from public.orgs where owner = auth.uid();
  if o.id is null then raise exception 'not allowed' using errcode = '42501'; end if;
  if logo is not null and logo !~ ('^https://[a-z0-9.-]+/storage/v1/object/public/org-logos/' || o.id::text || '/[A-Za-z0-9._-]+(\?v=[0-9]+)?$')
     and logo !~ ('^http://localhost(:[0-9]+)?/.*org-logos/' || o.id::text || '/') then
    raise exception 'bad_logo' using errcode = 'P0001';
  end if;
  update public.orgs set
    name = case when char_length(trim(coalesce(team_name, ''))) >= 2 then trim(team_name) else name end,
    logo_url = case when clear_logo then null when logo is not null then logo else logo_url end,
    join_code = case when new_code then public.new_join_code() else join_code end
  where id = o.id;
  return public.my_account();
end;
$$;

-- Someone joins a team with its code (EKIP-XXXXXX).
create or replace function public.join_team(code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  o public.orgs;
  seats int;
begin
  if me is null then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into o from public.orgs where join_code = upper(trim(coalesce(code, '')));
  if o.id is null then raise exception 'code_invalid' using errcode = 'P0001'; end if;
  if exists (select 1 from public.org_members where user_id = me and org_id = o.id) then return public.my_account(); end if;
  if exists (select 1 from public.org_members where user_id = me) then raise exception 'already_in_team' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.profiles op where op.id = o.owner and op.plan = 'biznes' and (op.plan_until is null or op.plan_until > now())) then
    raise exception 'code_expired' using errcode = 'P0001';
  end if;
  select p.seats into seats from public.plans p where p.id = 'biznes';
  if seats is not null and (select count(*) from public.org_members where org_id = o.id and role = 'member') >= seats then
    raise exception 'team_full' using errcode = 'P0001';
  end if;
  insert into public.org_members (user_id, org_id, role) values (me, o.id, 'member');
  return public.my_account();
end;
$$;

-- A member leaves; their CVs stop being shared with the team.
create or replace function public.leave_team()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.org_members where user_id = auth.uid() and role = 'owner') then
    raise exception 'owner_cannot_leave' using errcode = 'P0001';
  end if;
  delete from public.org_members where user_id = auth.uid();
  update public.cvs set org_shared = false where user_id = auth.uid() and org_shared;
  return public.my_account();
end;
$$;

-- The owner's list of members: account details and counts, never CV text.
create or replace function public.team_members()
returns table (user_id uuid, email text, full_name text, university text, joined_at timestamptz,
               cv_count bigint, shared_count bigint, last_update timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  o public.orgs;
begin
  select * into o from public.orgs where owner = auth.uid();
  if o.id is null then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
  select m.user_id, p.email, p.full_name, p.university, m.joined_at,
         (select count(*) from public.cvs c where c.user_id = m.user_id),
         (select count(*) from public.cvs c where c.user_id = m.user_id and c.org_shared),
         (select max(c.updated_at) from public.cvs c where c.user_id = m.user_id)
  from public.org_members m join public.profiles p on p.id = m.user_id
  where m.org_id = o.id and m.role = 'member'
  order by m.joined_at desc;
end;
$$;

create or replace function public.team_remove(member uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.orgs;
begin
  select * into o from public.orgs where owner = auth.uid();
  if o.id is null then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.org_members where user_id = member and org_id = o.id and role = 'member';
  update public.cvs set org_shared = false where user_id = member and org_shared;
end;
$$;

-- ---------- Orders ----------
create table public.plan_requests (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  email       text check (char_length(email) <= 200),
  name        text not null check (char_length(name) between 2 and 120),
  phone       text check (char_length(phone) <= 40),
  plan        text not null check (plan in ('pro', 'biznes')),
  period      text not null default 'muaj' check (period in ('muaj', 'vit')),
  org_name    text check (char_length(org_name) <= 160),
  nipt        text check (char_length(nipt) <= 20),
  message     text check (char_length(message) <= 1500),
  status      text not null default 'e re' check (status in ('e re', 'aktivizuar', 'anuluar')),
  created_at  timestamptz not null default now(),
  handled_at  timestamptz
);
create index plan_requests_created_idx on public.plan_requests (created_at desc);
alter table public.plan_requests enable row level security;
create policy "Orders: create own" on public.plan_requests for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'e re');
create policy "Orders: read own" on public.plan_requests for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "Orders: admins change" on public.plan_requests for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
grant select, insert on public.plan_requests to authenticated;
grant update (status, handled_at) on public.plan_requests to authenticated;

-- ---------- Admin ----------
-- Give a plan until a date (null = no end date).
create or replace function public.admin_set_plan_until(target uuid, new_plan text, until timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if new_plan not in ('falas', 'student', 'pro', 'biznes') then raise exception 'unknown plan'; end if;
  update public.profiles
     set plan = new_plan,
         is_student = case when new_plan = 'student' then true when new_plan = 'falas' then false else is_student end,
         plan_until = case when new_plan in ('pro', 'biznes') then until else null end
   where id = target;
end;
$$;

-- Activate an order: the person gets the plan for a month or a year from today
-- (or from the current end date, if they are renewing early).
create or replace function public.admin_activate_order(order_id bigint)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.plan_requests;
  p public.profiles;
  start_at timestamptz;
  ends timestamptz;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into r from public.plan_requests where id = order_id for update;
  if r.id is null then raise exception 'not found'; end if;
  select * into p from public.profiles where id = r.user_id;
  start_at := case when p.plan = r.plan and p.plan_until > now() then p.plan_until else now() end;
  ends := start_at + case when r.period = 'vit' then interval '1 year' else interval '1 month' end;
  update public.profiles set plan = r.plan, plan_until = ends where id = r.user_id;
  update public.plan_requests set status = 'aktivizuar', handled_at = now() where id = r.id;
  return ends;
end;
$$;

-- The account list gets the plan end date and team name.
drop function public.admin_users(text, int);
create function public.admin_users(search text default '', lim int default 500)
returns table (id uuid, email text, full_name text, plan text, is_student boolean, university text, city text,
               created_at timestamptz, confirmed boolean, blocked boolean, is_admin boolean, last_sign_in timestamptz,
               cv_count bigint, letter_count bigint, pdf_count bigint, code text,
               plan_until timestamptz, effective_plan text, team text)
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
         (select r.code from public.promo_redemptions r where r.user_id = p.id order by r.redeemed_at desc limit 1),
         p.plan_until, public.plan_of(p.id),
         (select o.name from public.org_members m join public.orgs o on o.id = m.org_id where m.user_id = p.id)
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

revoke execute on function public.my_account(), public.create_team(text), public.update_team(text, text, boolean, boolean),
  public.join_team(text), public.leave_team(), public.team_members(), public.team_remove(uuid),
  public.admin_set_plan_until(uuid, text, timestamptz), public.admin_activate_order(bigint), public.admin_users(text, int),
  public.new_join_code() from public, anon;
grant execute on function public.my_account(), public.create_team(text), public.update_team(text, text, boolean, boolean),
  public.join_team(text), public.leave_team(), public.team_members(), public.team_remove(uuid),
  public.admin_set_plan_until(uuid, text, timestamptz), public.admin_activate_order(bigint), public.admin_users(text, int)
  to authenticated;
