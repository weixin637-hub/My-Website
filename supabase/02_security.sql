-- =============================================================================
-- 02_security.sql: Row Level Security (RLS) + image storage
-- Run second, after 01_schema.sql. Safe to re-run.
--
-- Rules:
--   READ                    -> everyone (the website is public)
--   CREATE / UPDATE / DELETE -> only the site owner's account
-- These are enforced by the database itself, so they hold no matter what
-- code runs in the browser.
-- =============================================================================

-- The one place the owner's account ID lives. If you ever replace your owner
-- account, change the UID here and re-run this file.
create or replace function public.is_site_owner()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select (select auth.uid()) = '42a343c8-d177-4022-96b6-902047f13be0'::uuid
$$;
-- Policies call this for every visitor, so both roles must be able to run it.
-- (It only answers true/false for the signed-in user; it reveals nothing else.)
grant execute on function public.is_site_owner() to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Table privileges (RLS below narrows these further, row by row)
-- -----------------------------------------------------------------------------
revoke all on public.profile, public.stages, public.certifications, public.projects from anon, authenticated;
grant select on public.profile, public.stages, public.certifications, public.projects to anon, authenticated;
grant insert, update, delete on public.profile, public.stages, public.certifications, public.projects to authenticated;

-- -----------------------------------------------------------------------------
-- Turn RLS on for every table (anything without a matching policy is denied)
-- -----------------------------------------------------------------------------
alter table public.profile        enable row level security;
alter table public.stages         enable row level security;
alter table public.certifications enable row level security;
alter table public.projects       enable row level security;

-- ---------- profile ----------
drop policy if exists "Anyone can read the profile"        on public.profile;
drop policy if exists "Only the owner can create profile"  on public.profile;
drop policy if exists "Only the owner can update profile"  on public.profile;
drop policy if exists "Only the owner can delete profile"  on public.profile;
create policy "Anyone can read the profile"       on public.profile for select to anon, authenticated using (true);
create policy "Only the owner can create profile" on public.profile for insert to authenticated with check (public.is_site_owner());
create policy "Only the owner can update profile" on public.profile for update to authenticated using (public.is_site_owner()) with check (public.is_site_owner());
create policy "Only the owner can delete profile" on public.profile for delete to authenticated using (public.is_site_owner());

-- ---------- stages ----------
drop policy if exists "Anyone can read stages"            on public.stages;
drop policy if exists "Only the owner can create stages"  on public.stages;
drop policy if exists "Only the owner can update stages"  on public.stages;
drop policy if exists "Only the owner can delete stages"  on public.stages;
create policy "Anyone can read stages"           on public.stages for select to anon, authenticated using (true);
create policy "Only the owner can create stages" on public.stages for insert to authenticated with check (public.is_site_owner());
create policy "Only the owner can update stages" on public.stages for update to authenticated using (public.is_site_owner()) with check (public.is_site_owner());
create policy "Only the owner can delete stages" on public.stages for delete to authenticated using (public.is_site_owner());

-- ---------- certifications ----------
drop policy if exists "Anyone can read certifications"            on public.certifications;
drop policy if exists "Only the owner can create certifications"  on public.certifications;
drop policy if exists "Only the owner can update certifications"  on public.certifications;
drop policy if exists "Only the owner can delete certifications"  on public.certifications;
create policy "Anyone can read certifications"           on public.certifications for select to anon, authenticated using (true);
create policy "Only the owner can create certifications" on public.certifications for insert to authenticated with check (public.is_site_owner());
create policy "Only the owner can update certifications" on public.certifications for update to authenticated using (public.is_site_owner()) with check (public.is_site_owner());
create policy "Only the owner can delete certifications" on public.certifications for delete to authenticated using (public.is_site_owner());

-- ---------- projects ----------
drop policy if exists "Anyone can read projects"            on public.projects;
drop policy if exists "Only the owner can create projects"  on public.projects;
drop policy if exists "Only the owner can update projects"  on public.projects;
drop policy if exists "Only the owner can delete projects"  on public.projects;
create policy "Anyone can read projects"           on public.projects for select to anon, authenticated using (true);
create policy "Only the owner can create projects" on public.projects for insert to authenticated with check (public.is_site_owner());
create policy "Only the owner can update projects" on public.projects for update to authenticated using (public.is_site_owner()) with check (public.is_site_owner());
create policy "Only the owner can delete projects" on public.projects for delete to authenticated using (public.is_site_owner());

-- -----------------------------------------------------------------------------
-- Image storage: public bucket "site-images"
--   * Anyone can VIEW images via their public URL (they're shown on the site).
--   * Only JPG / PNG / WebP up to 5 MB are accepted.
--   * Only the owner can upload, replace, list or delete files.
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-images', 'site-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Owner can list site images"    on storage.objects;
drop policy if exists "Owner can upload site images"  on storage.objects;
drop policy if exists "Owner can replace site images" on storage.objects;
drop policy if exists "Owner can delete site images"  on storage.objects;
create policy "Owner can list site images" on storage.objects for select to authenticated
  using (bucket_id = 'site-images' and public.is_site_owner());
create policy "Owner can upload site images" on storage.objects for insert to authenticated
  with check (bucket_id = 'site-images' and public.is_site_owner());
create policy "Owner can replace site images" on storage.objects for update to authenticated
  using (bucket_id = 'site-images' and public.is_site_owner())
  with check (bucket_id = 'site-images' and public.is_site_owner());
create policy "Owner can delete site images" on storage.objects for delete to authenticated
  using (bucket_id = 'site-images' and public.is_site_owner());
