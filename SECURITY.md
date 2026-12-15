# Security policy

## Reporting a vulnerability

Please report security problems privately, not in a public issue:
[open a private report on GitHub](https://github.com/weixin637-hub/My-Website/security/advisories/new).

Include what you found, how to reproduce it, and what it could let someone do. This is a personal site run by one person, so replies are best effort: expect a first answer within about 7 days. Please allow time for a fix before publishing details.

**In scope:** the live site (https://weixin-astralgalaxy-portfolio.vercel.app), its `/api` endpoint, and the code and database rules in this repository.

**Please don't:** run denial-of-service or high-volume automated tests, try to guess the owner's password, or change or delete content. Problems in Supabase, Vercel or GitHub themselves should go to those companies.

Good-faith research that follows these rules is welcome.

Only the version on the `main` branch (the live site) is supported.

## How the site is protected

| What matters | Main risk | Protection |
|---|---|---|
| Site content, images and resume | A stranger changes or deletes them | Row Level Security in the database: only the owner's account, signed in with two-step login, can write (`supabase/02_security.sql`, `04_require_two_step_login.sql`, `05_skills_resume.sql`) |
| The owner's login | Stolen or guessed password | Two-step login, Supabase's sign-in rate limits, public sign-ups off, signed out when the browser closes |
| Visitors' browsers | Injected scripts | Content-Security-Policy and Trusted Types (`vercel.json`), allow-list HTML sanitiser (`src/utils/sanitize.js`) |
| The code and its packages | A hijacked npm package or workflow | Lockfile, 7-day wait for new releases, no install scripts, vulnerability checks and CodeQL on every change |

The Supabase URL, publishable key and owner's user ID are public by design; none of them grants access. Secret keys must never be put in this repository or in any `VITE_` variable.

## If something goes wrong

1. **Contain it.**
   - Owner account: in Supabase (Authentication -> Users), reset the password, sign the user out of all sessions, and remove any authenticator you don't recognise.
   - Leaked key: rotate it in Supabase (Project Settings -> API Keys) or Vercel (Environment Variables), then redeploy.
   - Bad version of the site: in Vercel (Deployments), roll back to the last good deployment.
2. **If an npm package was hijacked:** check whether `package-lock.json` contains the affected version. If it does, go back to a safe version, delete `node_modules`, reinstall, redeploy, and treat every secret on that computer or build as leaked: rotate them.
3. **Look at what happened.** Supabase -> Logs (Auth, API, Postgres), Vercel -> Logs, GitHub -> Settings -> Security log.
4. **Put it right.** Restore any changed content, fix the cause, and note what changed here or in `SECURITY-CHECKLIST.md`.

## Regular upkeep

- **Weekly:** review Dependabot's pull requests and any CodeQL alerts.
- **Before 1 December 2027:** move the `Expires` date in `public/.well-known/security.txt` forward (at most a year ahead).
- **After re-running `supabase/02_security.sql`:** always run `04_require_two_step_login.sql` again, because 02 switches the database back to password-only.
