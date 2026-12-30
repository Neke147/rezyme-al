-- Admin dashboard for the Rezyme.al team.
-- Admins are listed by email in public.admins. That list is filled in the Supabase dashboard (SQL editor), not in this repository.
-- Admins see accounts, counts and contact messages. They never see what people wrote in their CVs or letters.

create table public.admins (
  email      text primary key check (email = lower(email)),
  added_at   timestamptz not null default now()
);
alter table public.admins enable row level security;  -- no policies: nobody reads it from the browser

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admins a
    where a.email = lower(coalesce((select auth.jwt()) ->> 'email', ''))
  );
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Contact messages: admins can read them and mark them as handled.
alter table public.contact_messages add column handled boolean not null default false;
create policy "Contact: admins read" on public.contact_messages
  for select to authenticated using ((select public.is_admin()));
create policy "Contact: admins update" on public.contact_messages
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
grant select, update (handled) on public.contact_messages to authenticated;

-- Numbers for the overview page.
create or replace function public.admin_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  out jsonb;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select jsonb_build_object(
    'accounts',        (select count(*) from public.profiles),
    'students',        (select count(*) from public.profiles where plan = 'student' or is_student),
    'accounts_7d',     (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'confirmed',       (select count(*) from auth.users where email_confirmed_at is not null),
    'cvs',             (select count(*) from public.cvs),
    'cvs_7d',          (select count(*) from public.cvs where created_at > now() - interval '7 days'),
    'shared',          (select count(*) from public.cvs where is_public),
    'letters',         (select count(*) from public.cover_letters),
    'messages_open',   (select count(*) from public.contact_messages where not handled),
    'signups_by_day',  (select coalesce(jsonb_agg(jsonb_build_object('day', d::date, 'n', coalesce(c.n, 0)) order by d), '[]'::jsonb)
                        from generate_series((now() - interval '29 days')::date, now()::date, interval '1 day') d
                        left join (select created_at::date as day, count(*) n from public.profiles group by 1) c on c.day = d::date),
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

-- Account list (no CV content), with search.
create or replace function public.admin_users(search text default '', lim int default 200)
returns table (id uuid, email text, full_name text, plan text, is_student boolean, university text, city text,
               created_at timestamptz, confirmed boolean, last_sign_in timestamptz, cv_count bigint, letter_count bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
  select p.id, p.email, p.full_name, p.plan, p.is_student, p.university, p.city, p.created_at,
         (u.email_confirmed_at is not null), u.last_sign_in_at,
         (select count(*) from public.cvs c where c.user_id = p.id),
         (select count(*) from public.cover_letters l where l.user_id = p.id)
  from public.profiles p
  left join auth.users u on u.id = p.id
  where coalesce(search, '') = ''
     or p.email ilike '%' || search || '%'
     or p.full_name ilike '%' || search || '%'
     or p.university ilike '%' || search || '%'
  order by p.created_at desc
  limit greatest(1, least(coalesce(lim, 200), 1000));
end;
$$;

-- Change someone's plan (for example, give a student without a .edu.al email the Student plan).
create or replace function public.admin_set_plan(target uuid, new_plan text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if new_plan not in ('falas', 'student', 'pro', 'biznes') then raise exception 'unknown plan'; end if;
  update public.profiles set plan = new_plan, is_student = (new_plan = 'student') where id = target;
end;
$$;

revoke execute on function public.admin_stats(), public.admin_users(text, int), public.admin_set_plan(uuid, text) from public, anon;
grant execute on function public.admin_stats(), public.admin_users(text, int), public.admin_set_plan(uuid, text) to authenticated;
