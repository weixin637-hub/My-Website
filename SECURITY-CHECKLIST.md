# Security checklist

Every safeguard from the baseline "Current Software Security Safeguards (2026)" (70 items, as of 9 Dec 2026), checked against this site on 15 Dec 2026.

**37 implemented, 25 not applicable, 8 deferred.** No list of safeguards is ever complete, so this isn't proof that the site is secure.

## Still to do

These need the owner's accounts, so they can't be done in the code:

- [ ] **Supabase, SQL Editor:** confirm `04_require_two_step_login.sql` has been run on the live database (2).
- [ ] **Supabase, Authentication settings:** set a minimum password length of 15 and turn on the leaked-password check if the plan includes it (4).
- [ ] **GitHub, Settings, Advanced Security:** turn on Dependabot security updates (52).
- [ ] **GitHub, Settings, Rules:** protect `main`, so changes need a pull request with the CI and CodeQL checks passing.

## Identity and authentication

| # | Safeguard | Status | Where / why |
|---|---|---|---|
| 1 | Phishing-resistant MFA / passkeys | Deferred | The owner uses an authenticator code, which a convincing fake login page could still capture. Supabase passkeys exist but are switched off for this project, and the login page would need to support them. |
| 2 | MFA for admins | Implemented | `TwoStepSetup.jsx`, `AuthContext.jsx`, and enforced by the database in `supabase/04_require_two_step_login.sql` (the live database must have run that file). |
| 3 | No default passwords | Implemented | No account or password ships with the code; the owner creates theirs in Supabase. |
| 4 | NIST 800-63B-4 passwords | Deferred | The form allows paste and password managers. Minimum length and the leaked-password check are Supabase dashboard settings, not yet confirmed. Risk: a weak password, though two-step login still stands behind it. |
| 5 | Rate limiting of failed sign-ins | Implemented | Supabase Auth's built-in limits; `errors.js` shows the "too many attempts" message. |
| 6 | OAuth 2.0 / OIDC federation | Not applicable | One owner account; no third-party sign-in. |
| 7 | Secure session management | Deferred | Partly done: the session is in `sessionStorage` and ends when the browser closes. It isn't in an HttpOnly cookie (that needs a server) and there is no idle timeout. Risk: a script running on the page could read it; 16 and 17 guard against that. |
| 8 | SameSite cookies | Not applicable | The site sets no cookies. |

## Access control

| # | Safeguard | Status | Where / why |
|---|---|---|---|
| 9 | Server-side access control, deny by default | Implemented | Row Level Security on every table and storage bucket (`supabase/02`, `05`). `api/keepalive.js` refuses requests unless `CRON_SECRET` is set and matches. |
| 10 | Least privilege | Implemented | Visitors can only read; workflow tokens are read-only except CodeQL's report upload. |
| 11 | Zero trust architecture | Not applicable | No internal network or staff devices; every write is checked by the database itself. |
| 12 | SSRF protection | Implemented | The only server function calls one fixed address from the environment, never one supplied by a visitor. |

## Input, output and injection

| # | Safeguard | Status | Where / why |
|---|---|---|---|
| 13 | Parameterised queries | Implemented | All data access goes through supabase-js; no SQL is built from text. |
| 14 | Server-side input validation | Implemented | CHECK rules in `supabase/01_schema.sql`, `05_skills_resume.sql` and `06_headline.sql`; file type and size limits on both buckets. |
| 15 | Output encoding and sanitisation | Implemented | React escapes text; rich text goes through the allow-list in `src/utils/sanitize.js`. |

## Browser and web platform

| # | Safeguard | Status | Where / why |
|---|---|---|---|
| 16 | Strict CSP | Implemented | `vercel.json`: scripts only from this site's own files, no inline scripts or eval. It uses `'self'` instead of nonces because the pages are static files. |
| 17 | Trusted Types | Implemented | `vercel.json` + the single policy in `src/utils/sanitize.js`. |
| 18 | Anti-CSRF tokens and Fetch Metadata | Not applicable | Sign-in is sent in a header by the site's own code, not in a cookie, so another site can't reuse it. |
| 19 | Cross-origin isolation (COOP/COEP) | Implemented | COOP is set. COEP is left out on purpose: the site needs no isolated features, and it could block the resume viewer. |
| 20 | Subresource Integrity | Not applicable | No scripts or styles load from other sites. |
| 21 | HSTS, HTTPS-only | Implemented | Sent by Vercel (2 years, preload); HTTP redirects to HTTPS. Checked on the live site. |
| 64 | Integrity-Policy header | Deferred | Needs integrity hashes on every script, including ones loaded on demand. Little gain while all scripts are this site's own; a mistake would blank the site. |
| 67 | Third-party script inventory | Implemented | The inventory is empty, and the CSP blocks any that get added. |

## Cryptography and data protection

| # | Safeguard | Status | Where / why |
|---|---|---|---|
| 22 | TLS 1.3 | Implemented | Checked on the live site and Supabase. |
| 23 | Post-quantum key exchange | Implemented | The live site negotiated X25519MLKEM768. |
| 24 | Encryption at rest | Implemented | Handled by Supabase (provider's claim, not checked here). The content is public anyway. |
| 25 | Vetted crypto and password hashing | Implemented | Supabase Auth hashes the password (not checked here); the code uses only built-in browser and Node crypto. |
| 26 | Crypto inventory (CBOM) | Not applicable | The site has no cryptography of its own. |
| 68 | Automated TLS certificates | Implemented | Vercel issues and renews them. |

## Secrets management

| # | Safeguard | Status | Where / why |
|---|---|---|---|
| 27 | No hard-coded secrets | Implemented | Code and full git history scanned: none found. `.env*` files are ignored by git; `CRON_SECRET` lives in Vercel. |
| 28 | Secret scanning with push protection | Implemented | On in the GitHub repository settings. |
| 29 | Short-lived keyless credentials | Not applicable | No workflow holds a deployment or publishing token. |

## Secure development lifecycle

| # | Safeguard | Status | Where / why |
|---|---|---|---|
| 30 | NIST SSDF | Not applicable | A formal framework is out of proportion for a one-person site; its relevant practices are the rows in this table. |
| 31 | Threat modelling | Implemented | Short version in `SECURITY.md`. |
| 32 | Security code review | Implemented | This review (15 Dec 2026). |
| 33 | SAST | Implemented | `.github/workflows/codeql.yml`. |
| 34 | DAST | Deferred | No automated scan of the running site. Headers and pages were checked by hand. Risk: a misconfiguration could go unnoticed. |
| 35 | Fuzzing | Not applicable | No parsers or binary handling of its own. |
| 36 | Pen testing against ASVS 5.0 | Deferred | Not done. Risk: undiscovered flaws; low impact, since the only private thing is the owner's login. |
| 37 | Memory-safe languages | Implemented | JavaScript and SQL only. |
| 38 | C/C++ exploit mitigations | Not applicable | No C or C++. |
| 39 | Secure-by-default configuration | Implemented | `vercel.json` headers, public sign-ups off in Supabase (checked). |
| 40 | Fail-safe error handling | Implemented | `errors.js` and `ErrorBoundary.jsx` show plain messages; the owner check and cron endpoint fail closed. |
| 65 | Isolation for untrusted code | Not applicable | The site runs no user-supplied or generated code. |

## Software supply chain

| # | Safeguard | Status | Where / why |
|---|---|---|---|
| 41 | SBOM | Implemented | Built and stored on every CI run (`ci.yml`). |
| 42 | Software composition analysis | Implemented | `npm audit` in CI, and Dependabot alerts. 0 known vulnerabilities on 15 Dec 2026. |
| 43 | Keep dependencies current | Implemented | Weekly Dependabot updates for packages and workflow actions. |
| 44 | Artifact signing | Not applicable | Nothing is published for others to install. |
| 45 | SLSA build provenance | Not applicable | Same reason. CI does verify the signatures of the packages it installs. |
| 46 | Integrity checks / safe deserialisation | Implemented | Lockfile hashes; the offline copy is plain JSON whose shape is checked (`contentCache.js`). |
| 47 | Dependency confusion and typosquatting | Implemented | Lockfile; git and web-address packages refused in `.npmrc`. |
| 48 | VEX | Not applicable | No software is distributed to customers. |
| 63 | Dependency cooldown (7 days) | Implemented | `min-release-age=7` in `.npmrc`; Dependabot cooldown. |
| 66 | Install scripts off | Implemented | `ignore-scripts=true` in `.npmrc`. |
| 70 | Hardened CI/CD | Implemented | Actions pinned to commit hashes, minimal tokens, no secrets, no `pull_request_target`. |

## Logging, monitoring and response

| # | Safeguard | Status | Where / why |
|---|---|---|---|
| 49 | Security logging and alerting | Deferred | Supabase and Vercel keep logs, but nothing alerts the owner to suspicious sign-ins. Risk: an attack is noticed late. |
| 50 | Customer-accessible audit logs | Not applicable | No customers or visitor accounts. |
| 51 | Incident response plan | Implemented | `SECURITY.md`, "If something goes wrong". |

## Vulnerability management and disclosure

| # | Safeguard | Status | Where / why |
|---|---|---|---|
| 52 | Timely patching | Deferred | Alerts and weekly updates work, but GitHub's automatic security-fix pull requests are switched off in the repository settings. Risk: an urgent fix waits for the owner to act on the alert. |
| 53 | Vulnerability disclosure policy | Implemented | `SECURITY.md` and `/.well-known/security.txt`; private reporting is on in GitHub. |
| 54 | CVEs with CWE | Not applicable | Not a product others install. |
| 55 | EU CRA 24h/72h reporting | Not applicable | A personal, non-commercial website, not a product placed on the market. |

## AI / LLM applications

| # | Safeguard | Status | Where / why |
|---|---|---|---|
| 56 | Treat LLM output as untrusted | Not applicable | The site has no AI features. |
| 57 | Prompt-injection containment | Not applicable | The site has no AI features. |
| 58 | Log agent tool calls | Not applicable | The site has no AI features. |
| 59 | No secrets in system prompts | Not applicable | The site has no AI features. |
| 60 | Usage and cost limits | Not applicable | The site has no AI features. |
| 61 | Access control on vector stores | Not applicable | The site has no AI features. |
| 62 | NIST SP 800-218A | Not applicable | The site has no AI features. |
| 69 | Pinned MCP / agent tool definitions | Not applicable | The site has no AI features. |
