-- =============================================================================
-- 04_require_two_step_login.sql: the database only accepts the owner's changes
-- from a session that also passed two-step login (an authenticator-app code).
--
-- Run it AFTER you've turned on two-step login on the site (sign in, then
-- "Set up two-step login" on /admin/login). Running it before that would stop
-- you editing until you set it up. Safe to re-run.
--
-- If you ever re-run 02_security.sql, run this file again afterwards, because
-- 02 puts back the password-only version of is_site_owner().
--
-- To undo it (go back to password-only), re-run the is_site_owner() part of
-- 02_security.sql.
-- =============================================================================

create or replace function public.is_site_owner()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select (select auth.uid()) = '42a343c8-d177-4022-96b6-902047f13be0'::uuid
     -- 'aal2' = this session entered its authenticator code after the password.
     and coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
$$;

grant execute on function public.is_site_owner() to anon, authenticated;
