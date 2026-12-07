-- =============================================================================
-- 03_seed.sql: the one row the site needs before it can load
-- Run third, after 02_security.sql. It creates the single profile row
-- (id = 1) with placeholder text; edit it on the site afterwards.
-- Stages, certifications and projects start empty and are added on the site.
-- Re-running it never overwrites your edits.
-- =============================================================================

insert into public.profile (id, name, tagline, about_html, avatar_url, avatar_alt, linkedin_url, github_url, email)
values (1, 'Your name', 'A short tagline about you', '<p>Write a little about yourself here.</p>', null, '', '', '', '')
on conflict (id) do nothing;
