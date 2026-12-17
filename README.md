# My-Website

**Live site:** https://weixin-astralgalaxy-portfolio.vercel.app

This github repo contains my website, this website shall contain my summarized info, a roadmap of my life, , a page about some of the certifications that I have achieved, and a page about current projects/finished projects

The original requirements are in [PRD.md](PRD.md).

## Built with

React, Vite, Tailwind CSS, three.js and framer-motion on the front end. Content, sign-in and images are stored in [Supabase](https://supabase.com). The site is hosted on [Vercel](https://vercel.com).

## Run it on your computer

1. Install [Node.js](https://nodejs.org) (the LTS version).
2. Install the packages:
   ```
   npm install
   ```
3. Copy `.env.example` to `.env.local` and fill in your Supabase **Project URL** and **publishable key** (Supabase → Project Settings → API Keys). Both are public by design. Never put the secret (`sb_secret_…` / service_role) key in any file the website uses.
4. Start the site at http://localhost:5173:
   ```
   npm run dev
   ```

Other commands:

| Command | What it does |
|---|---|
| `npm run build` | Builds the site for hosting into `dist/` |
| `npm run preview` | Serves the built site locally |
| `npm run typecheck` | Checks files marked `// @ts-check` for type mistakes |

## Set up the database (Supabase)

1. Create a Supabase project.
2. **Authentication → Users:** add the owner account (the only account that can edit).
3. **Authentication → Sign In / Providers:** turn off "Allow new users to sign up".
4. **Authentication → URL Configuration:** set the Site URL to the live address, and add `http://localhost:5173/**` as a redirect URL.
5. Copy the owner's **User UID** into `supabase/02_security.sql` (inside `is_site_owner()`).
6. In the **SQL Editor**, run the files in this order:
   1. `supabase/01_schema.sql`: the content tables.
   2. `supabase/02_security.sql`: Row Level Security (everyone can read; only the owner can create, update or delete) and the `site-images` storage bucket.
   3. `supabase/03_seed.sql`: the one profile row the site needs. Everything else is added on the site.
7. Sign in at `/admin/login` and set up two-step login there.
8. Back in the **SQL Editor**, run:
   1. `supabase/04_require_two_step_login.sql`: the database then refuses changes made without the two-step code. Run it again whenever you re-run `02_security.sql`.
   2. `supabase/05_skills_resume.sql`: the skills list and the resume PDF storage.
   3. `supabase/06_headline.sql`: the headline on the cover page.
9. Switch on edit mode to add your content.

## Deploy (Vercel)

1. Import the GitHub repo into Vercel (framework: Vite).
2. Add the environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for Production and Preview.
3. Add a `CRON_SECRET` environment variable (any long random text). It's required: without it `/api/keepalive` refuses every request. A daily cron job in `vercel.json` calls `/api/keepalive` so the free Supabase project is never paused for inactivity.

## Where things are

| Folder | Contents |
|---|---|
| `src/pages` | One file per page |
| `src/components` | Page pieces, grouped by page (`home/`, `roadmap/`, `certifications/`, `projects/`), plus shared `ui/`, `layout/`, `scene/` and `forms/` |
| `src/three` | The 3D scenes (roadmap planets, certificate galaxy, project vortex, skills supernova, and the world tree on the cover page) |
| `src/services` | Talking to Supabase: loading and saving content, images, error messages, the offline copy |
| `src/store` | Site-wide React state (content, sign-in, toasts) |
| `src/hooks` | Reusable React hooks |
| `src/utils` | Small helpers: formatting, validation, sorting rules, image checks |
| `src/styles` | CSS, split by purpose (imported by `src/index.css`) |
| `supabase` | The SQL files to set up the database |
| `api` | Vercel serverless functions (the keep-alive) |

## Security

How to report a problem, how the site is protected, and what to do if something goes wrong: [SECURITY.md](SECURITY.md). The status of every safeguard: [SECURITY-CHECKLIST.md](SECURITY-CHECKLIST.md).
