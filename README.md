# Rezyme.al

Static website for rezyme.al. Hosted on Cloudflare Pages (deploys from `main`; no build command, output directory = repository root). Accounts and saved CVs use Supabase (see below).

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

## Website pages

- `editor.html`: the CV editor (12 templates, live preview, autosave, PDF via the browser's "Save as PDF") and the cover letter editor (`?letra=e-re`).
- `hyr.html`: log in, sign up, forgotten password. `llogaria.html`: the person's CVs, letters and details. `cv.html?s=…`: a CV shared by link.
- `templates.html`: all 12 templates. `privatesia.html`, `kushtet.html`: privacy policy and terms.
- Shared code: `js/app.js` (Supabase connection), `js/cv-templates.js` + `css/cv-templates.css` (the 12 CV designs), `css/rz-app.css`.

## Admin dashboard

`admin.html` (not linked from the site). Tabs: Overview (numbers, 30-day charts for sign-ups / CVs / PDFs, sign-up-to-PDF funnel), Accounts (search, filters, CSV export, plan changes, resend confirmation, block, delete), Messages (reply via your email app), Announcements (banner on the site), Templates (on/off, order, badges) and Codes (promo / partner codes that switch on a plan). CV contents are never shown.

Admins are listed by email in the `admins` table, which is filled in the Supabase SQL editor, not in this repository:

```sql
insert into public.admins (email) values ('your@email.com');
```

## Packages (Free, Student, Pro, Biznes)

- **Prices** live in the `plans` table; change them in the dashboard (Orders tab). The prices page and order page read them.
- **Orders**: `porosit.html` saves a request in `plan_requests`. After the payment arrives, the admin clicks *Activate* in the Orders tab: the plan runs for one month or one year (`profiles.plan_until`). Nothing renews by itself.
- **The plan a person really has** is `plan_of(uid)` / `my_account()`: Pro/Biznes until `plan_until`; members of an active Biznes team get Pro; students keep Student.
- **Checked by the database**: cover letters and share links need Student or higher; sharing a CV with a team needs team membership.
- **Pro (editor)**: 12 colours + any colour, 4 font styles, automatic CV check with a score out of 100.
- **Biznes**: `ekipi.html` — create the team, logo (public bucket `org-logos`), join code `EKIP-XXXXXX` (link `llogaria.html?kod=…`), member list, CSV, and the CVs members choose to share.
