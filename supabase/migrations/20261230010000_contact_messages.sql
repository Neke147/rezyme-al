-- Messages sent from the Contact page. Anyone can send one; only the team reads them (in the Supabase dashboard).
create table public.contact_messages (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 120),
  email       text not null check (char_length(email) between 3 and 200 and email like '%@%'),
  subject     text check (char_length(subject) <= 200),
  message     text not null check (char_length(message) between 1 and 5000),
  language    text not null default 'sq' check (language in ('sq', 'en')),
  created_at  timestamptz not null default now()
);

alter table public.contact_messages enable row level security;

create policy "Contact: anyone can send" on public.contact_messages
  for insert to anon, authenticated with check (true);

grant insert on public.contact_messages to anon, authenticated;
