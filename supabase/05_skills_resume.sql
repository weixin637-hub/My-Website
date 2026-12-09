-- =============================================================================
-- 05_skills_resume.sql: the Skills page (skills list + resume PDF)
-- Run after 01-04, in the Supabase SQL Editor. Safe to re-run.
--
-- Adds:
--   * public.skills                 -> the skills that float around the galaxy
--   * public.profile.resume_url     -> link to the resume PDF in the centre
--   * storage bucket "site-documents" (PDF only, up to 10 MB)
-- Same rules as the rest of the site: everyone can READ, only the site owner
-- (is_site_owner(), which already requires two-step login) can change anything.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- skills (position = display order)
-- -----------------------------------------------------------------------------
create table if not exists public.skills (
  id         uuid primary key default gen_random_uuid(),
  position   integer not null default 0,
  name       text not null check (char_length(name) between 1 and 40),
  category   text not null default '' check (char_length(category) <= 30),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists skills_position_idx on public.skills (position);

drop trigger if exists set_updated_at on public.skills;
create trigger set_updated_at before update on public.skills
  for each row execute function public.set_updated_at();

revoke all on public.skills from anon, authenticated;
grant select on public.skills to anon, authenticated;
grant insert, update, delete on public.skills to authenticated;

alter table public.skills enable row level security;

drop policy if exists "Anyone can read skills"            on public.skills;
drop policy if exists "Only the owner can create skills"  on public.skills;
drop policy if exists "Only the owner can update skills"  on public.skills;
drop policy if exists "Only the owner can delete skills"  on public.skills;
create policy "Anyone can read skills"           on public.skills for select to anon, authenticated using (true);
create policy "Only the owner can create skills" on public.skills for insert to authenticated with check (public.is_site_owner());
create policy "Only the owner can update skills" on public.skills for update to authenticated using (public.is_site_owner()) with check (public.is_site_owner());
create policy "Only the owner can delete skills" on public.skills for delete to authenticated using (public.is_site_owner());

-- -----------------------------------------------------------------------------
-- resume link on the profile row (null = no resume uploaded yet)
-- The existing profile policies already limit changes to the owner.
-- -----------------------------------------------------------------------------
alter table public.profile add column if not exists resume_url text;
alter table public.profile drop constraint if exists profile_resume_url_check;
alter table public.profile add constraint profile_resume_url_check
  check (resume_url is null or resume_url ~* '^https://\S+\.pdf$');

-- -----------------------------------------------------------------------------
-- Document storage: public bucket "site-documents"
--   * Anyone can VIEW / DOWNLOAD files via their public URL (the resume).
--   * Only PDFs up to 10 MB are accepted.
--   * Only the owner can upload, replace, list or delete files.
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-documents', 'site-documents', true, 10485760, array['application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Owner can list site documents"    on storage.objects;
drop policy if exists "Owner can upload site documents"  on storage.objects;
drop policy if exists "Owner can replace site documents" on storage.objects;
drop policy if exists "Owner can delete site documents"  on storage.objects;
create policy "Owner can list site documents" on storage.objects for select to authenticated
  using (bucket_id = 'site-documents' and public.is_site_owner());
create policy "Owner can upload site documents" on storage.objects for insert to authenticated
  with check (bucket_id = 'site-documents' and public.is_site_owner());
create policy "Owner can replace site documents" on storage.objects for update to authenticated
  using (bucket_id = 'site-documents' and public.is_site_owner())
  with check (bucket_id = 'site-documents' and public.is_site_owner());
create policy "Owner can delete site documents" on storage.objects for delete to authenticated
  using (bucket_id = 'site-documents' and public.is_site_owner());
