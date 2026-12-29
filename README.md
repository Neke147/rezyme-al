# Rezyme.al

Static website for rezyme.al, hosted on Render as a Static Site (publish directory: root).

## Database (Supabase)

- Project: **rezyme** in the NEKE DEVELOPMENT organization (Central EU, Frankfurt).
- Database changes are SQL files in `supabase/migrations/`. Supabase's GitHub integration applies new files automatically when they are pushed to `main`.
- To change the database, add a new migration file (never edit one that has already run).

What the first migration sets up:
- `profiles`: one row per account, made automatically at sign-up. University emails ending in `.edu.al` get the free student plan.
- `templates`: the 12 CV templates.
- `cvs` and `cover_letters`: each person's saved CVs and letters. A CV can be shared by link when `is_public` is on.
- `cv-photos`: a private storage bucket, one folder per person.
- Row Level Security on every table, so people only see and change their own data.
