-- =============================================================================
-- 06_headline.sql: the sentence under your name on the cover page
-- Run after 01-05, in the Supabase SQL Editor. Safe to re-run: it never changes a
-- headline you have already saved.
--
-- Adds public.profile.headline, edited with the "Headline" box in Edit profile.
-- The existing profile rules already cover it: everyone can READ it, only the site
-- owner (signed in with two-step login) can change it.
-- =============================================================================

-- Starts as the sentence the site shows today. Empty = no headline.
alter table public.profile
  add column if not exists headline text not null default 'A Gen Z who is finding a path for himself :D';

alter table public.profile drop constraint if exists profile_headline_check;
alter table public.profile add constraint profile_headline_check check (char_length(headline) <= 80);

-- Let the website see the new column straight away.
notify pgrst, 'reload schema';
