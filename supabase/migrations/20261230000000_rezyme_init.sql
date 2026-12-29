-- Rezyme.al: first database setup
-- Accounts (profiles), CVs, cover letters, CV templates and a private photo bucket.
-- Every table has Row Level Security: people only see and change their own data.

-- ---------- Helpers ----------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------- Profiles ----------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text,
  full_name   text,
  phone       text,
  city        text,
  language    text not null default 'sq' check (language in ('sq', 'en')),
  is_student  boolean not null default false,
  university  text,
  plan        text not null default 'falas' check (plan in ('falas', 'student', 'pro', 'biznes')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;

create policy "Profiles: read own" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "Profiles: update own" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- People must not upgrade their own plan or student status from the browser.
revoke update on public.profiles from authenticated;
grant update (full_name, phone, city, language, university) on public.profiles to authenticated;

-- A profile is made for every new sign-up. A university email (…edu.al) gets the free student plan.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  student boolean := lower(coalesce(new.email, '')) like '%.edu.al';
begin
  insert into public.profiles (id, email, full_name, is_student, plan)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    student,
    case when student then 'student' else 'falas' end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- CV templates ----------
create table public.templates (
  id          text primary key,
  name_sq     text not null,
  name_en     text not null,
  layout_sq   text not null,
  layout_en   text not null,
  best_for_sq text not null,
  best_for_en text not null,
  sort        int  not null default 0,
  is_active   boolean not null default true
);

alter table public.templates enable row level security;
create policy "Templates: everyone can read" on public.templates
  for select to anon, authenticated using (is_active);

insert into public.templates (id, name_sq, name_en, layout_sq, layout_en, best_for_sq, best_for_en, sort) values
  ('klasik',    'Klasik',    'Classic',    'Një kolonë, tradicional',                'One column, traditional',               'Banka, administratë, drejtësi',      'Banking, public sector, law',        1),
  ('modern',    'Modern',    'Modern',     'Shirit i errët anësor',                  'Dark sidebar',                          'Pothuajse çdo punë',                 'Most jobs',                          2),
  ('elegant',   'Elegant',   'Elegant',    'I qendërzuar, me shkronja serif',        'Centred, serif type',                   'Menaxhim, hoteleri, ligj',           'Management, hospitality, law',       3),
  ('kompakt',   'Kompakt',   'Compact',    'Dy kolona të barabarta, një faqe',       'Two equal columns, one page',           'Studentë, puna e parë',              'Students, first job',                4),
  ('afat',      'Afat',      'Timeline',   'Përvoja në një vijë kohore',             'Experience on a timeline',              'Karriera të gjata',                  'Long careers',                       5),
  ('krijues',   'Krijues',   'Creative',   'Kokë me ngjyrë dhe foto',                'Bold colour header with photo',         'Dizajn, marketing, media',           'Design, marketing, media',           6),
  ('teknik',    'Teknik',    'Technical',  'Aftësitë dhe projektet në fillim',       'Skills and projects first',             'IT, inxhinieri',                     'IT, engineering',                    7),
  ('ekzekutiv', 'Ekzekutiv', 'Executive',  'Përmbledhje dhe rezultate në krye',      'Summary and results up top',            'Drejtues dhe menaxherë të lartë',    'Senior managers',                    8),
  ('minimal',   'Minimal',   'Minimal',    'Vetëm tekst, i lexueshëm nga ATS',       'Text only, ATS-friendly',               'Aplikime online, kompani të mëdha',  'Online applications, large companies', 9),
  ('europian',  'Europian',  'European',   'I strukturuar si formati i BE-së',       'Structured like the EU format',         'Punë në Europë dhe diasporë',        'Jobs in Europe and the diaspora',    10),
  ('akademik',  'Akademik',  'Academic',   'Arsimi dhe publikimet në fillim',        'Education and publications first',      'Mësues, mjekë, kërkues',             'Teachers, doctors, researchers',     11),
  ('sezonal',   'Sezonal',   'Seasonal',   'I shkurtër, me disponueshmërinë',        'Short, with availability',              'Turizëm, hotele, punë sezonale',     'Tourism, hotels, seasonal work',     12);

-- ---------- CVs ----------
create table public.cvs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title       text not null default 'CV-ja ime',
  template_id text not null default 'modern' references public.templates (id),
  accent      text not null default '#D0262E' check (accent ~ '^#[0-9A-Fa-f]{6}$'),
  language    text not null default 'sq' check (language in ('sq', 'en')),
  data        jsonb not null default '{}'::jsonb,
  photo_path  text,
  is_public   boolean not null default false,
  share_slug  text unique,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index cvs_user_id_idx on public.cvs (user_id);
create trigger cvs_updated_at
  before update on public.cvs
  for each row execute function public.set_updated_at();

alter table public.cvs enable row level security;

create policy "CVs: read own" on public.cvs
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "CVs: read shared link" on public.cvs
  for select to anon, authenticated using (is_public and share_slug is not null);
create policy "CVs: create own" on public.cvs
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "CVs: update own" on public.cvs
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "CVs: delete own" on public.cvs
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ---------- Cover letters ----------
create table public.cover_letters (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  cv_id       uuid references public.cvs (id) on delete set null,
  title       text not null default 'Letër motivimi',
  company     text,
  language    text not null default 'sq' check (language in ('sq', 'en')),
  body        text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index cover_letters_user_id_idx on public.cover_letters (user_id);
create index cover_letters_cv_id_idx on public.cover_letters (cv_id);
create trigger cover_letters_updated_at
  before update on public.cover_letters
  for each row execute function public.set_updated_at();

alter table public.cover_letters enable row level security;

create policy "Letters: read own" on public.cover_letters
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Letters: create own" on public.cover_letters
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Letters: update own" on public.cover_letters
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Letters: delete own" on public.cover_letters
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ---------- Table access for the website ----------
grant select on public.templates to anon, authenticated;
grant select, insert, update, delete on public.cvs, public.cover_letters to authenticated;
grant select on public.cvs to anon;
grant select on public.profiles to authenticated;

-- ---------- CV photos (private bucket, one folder per person) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cv-photos', 'cv-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "Photos: read own" on storage.objects
  for select to authenticated
  using (bucket_id = 'cv-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Photos: upload own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'cv-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Photos: update own" on storage.objects
  for update to authenticated
  using (bucket_id = 'cv-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Photos: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'cv-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
