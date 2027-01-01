-- Shared CV links: the owner can hide the phone number and city on the public link.
-- Public links are now read only through public_cv(), which leaves those details out when asked,
-- so hidden details can't be read from the database directly either.

alter table public.cvs add column share_hide_contact boolean not null default false;

drop policy "CVs: read shared link" on public.cvs;

create or replace function public.public_cv(slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'title', c.title,
    'template_id', c.template_id,
    'accent', c.accent,
    'language', c.language,
    'hidden', c.share_hide_contact,
    'data', case when c.share_hide_contact and jsonb_typeof(c.data) = 'object' then c.data - 'phone' - 'city' else c.data end
  )
  from public.cvs c
  where slug ~ '^[a-z0-9]{6,20}$' and c.share_slug = slug and c.is_public
  limit 1;
$$;
revoke execute on function public.public_cv(text) from public;
grant execute on function public.public_cv(text) to anon, authenticated;
