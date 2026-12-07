-- =============================================================================
-- 01_schema.sql: content tables for the personal profile website
-- Run first, in the Supabase SQL Editor (Dashboard -> SQL Editor -> New query).
-- Safe to re-run: everything uses "if not exists" / "create or replace".
-- =============================================================================

-- Keeps updated_at current on every UPDATE (feeds "Last updated" on Home).
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- profile: exactly one row (id is always 1)
-- -----------------------------------------------------------------------------
create table if not exists public.profile (
  id           smallint primary key default 1 check (id = 1),
  name         text not null check (char_length(name) between 1 and 60),
  tagline      text not null check (char_length(tagline) between 1 and 100),
  about_html   text not null default '' check (char_length(about_html) <= 20000),
  avatar_url   text,
  avatar_alt   text not null default '' check (char_length(avatar_alt) <= 150),
  linkedin_url text not null default '' check (linkedin_url = '' or linkedin_url ~* '^https?://\S+$'),
  github_url   text not null default '' check (github_url = '' or github_url ~* '^https?://\S+$'),
  email        text not null default '' check (email = '' or email ~ '^\S+@\S+\.\S+$'),
  updated_at   timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- stages: life roadmap (position = the owner's custom order)
-- -----------------------------------------------------------------------------
create table if not exists public.stages (
  id               uuid primary key default gen_random_uuid(),
  position         integer not null default 0,
  label            text not null check (char_length(label) between 1 and 40),
  school           text not null check (char_length(school) between 1 and 80),
  course           text not null default '' check (char_length(course) <= 100),
  start_month      text not null check (start_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  end_month        text not null default '' check (end_month = '' or end_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  end_present      boolean not null default false,
  status           text not null check (status in ('completed', 'current', 'future')),
  -- The site limits the visible text to 1,000 characters; this allows for HTML tags.
  description_html text not null default '' check (char_length(description_html) <= 5000),
  image_url        text,
  image_alt        text not null default '' check (char_length(image_alt) <= 150),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists stages_position_idx on public.stages (position);

-- -----------------------------------------------------------------------------
-- certifications
-- -----------------------------------------------------------------------------
create table if not exists public.certifications (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (char_length(name) between 1 and 100),
  issuer        text not null default '' check (char_length(issuer) <= 80),
  date_obtained text not null default '' check (date_obtained = '' or date_obtained ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  link          text not null default '' check (link = '' or link ~* '^https?://\S+$'),
  description   text not null default '' check (char_length(description) <= 300),
  image_url     text not null,
  image_alt     text not null default '' check (char_length(image_alt) <= 150),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- projects (position = display order)
-- -----------------------------------------------------------------------------
create table if not exists public.projects (
  id          uuid primary key default gen_random_uuid(),
  position    integer not null default 0,
  name        text not null check (char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  link        text not null default '' check (link = '' or link ~* '^https?://\S+$'),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists projects_position_idx on public.projects (position);

-- -----------------------------------------------------------------------------
-- updated_at triggers
-- -----------------------------------------------------------------------------
drop trigger if exists set_updated_at on public.profile;
create trigger set_updated_at before update on public.profile
  for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at on public.stages;
create trigger set_updated_at before update on public.stages
  for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at on public.certifications;
create trigger set_updated_at before update on public.certifications
  for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at on public.projects;
create trigger set_updated_at before update on public.projects
  for each row execute function public.set_updated_at();
