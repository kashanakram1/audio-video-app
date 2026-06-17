-- =============================================================================
-- forms.coordinators.pro — initial schema
-- Multi-form testimonial PLATFORM. The testimonial form is just the first
-- form_types row. New form types = new form_types row + form-specific fields
-- in form_submissions.metadata (jsonb). NO schema migration required for them.
--
-- Safe to re-run: tables use CREATE TABLE IF NOT EXISTS, policies are dropped
-- and recreated, the seed row is upserted. This migration NEVER drops a table
-- or column, so it will not destroy existing data.
-- =============================================================================

create extension if not exists "pgcrypto";  -- gen_random_uuid()

-- ---------------------------------------------------------------------------
-- form_types — catalog of form kinds (testimonial is the first)
-- ---------------------------------------------------------------------------
create table if not exists public.form_types (
  id          uuid primary key default gen_random_uuid(),
  slug        text unique not null,
  name        text not null,
  description text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- form_submissions — one row per submitted form. Generic across form types.
-- ---------------------------------------------------------------------------
create table if not exists public.form_submissions (
  id             uuid primary key default gen_random_uuid(),
  form_type_id   uuid not null references public.form_types(id) on delete cascade,
  status         text not null default 'pending'
                   check (status in ('pending','reviewed','published','archived')),
  submitter_name  text,
  submitter_email text,
  submitter_role  text,
  text_content    text,
  metadata        jsonb not null default '{}'::jsonb,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- form_media — uploaded video/audio for a submission. S3 key is private;
-- public_media_id is the ONLY identifier ever exposed (used in /media/[id]).
-- ---------------------------------------------------------------------------
create table if not exists public.form_media (
  id               uuid primary key default gen_random_uuid(),
  submission_id    uuid not null references public.form_submissions(id) on delete cascade,
  media_type       text not null check (media_type in ('video','audio')),
  s3_bucket        text not null,
  s3_key           text not null,
  public_media_id  text unique not null,
  mime_type        text not null,
  duration_seconds int,
  file_size_bytes  bigint,
  created_at       timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- admin_users — profile attached to a Supabase Auth user
-- ---------------------------------------------------------------------------
create table if not exists public.admin_users (
  id         uuid primary key references auth.users(id) on delete cascade,
  full_name  text,
  role       text not null default 'staff' check (role in ('admin','staff')),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
create index if not exists idx_form_submissions_type_status_created
  on public.form_submissions (form_type_id, status, created_at desc);
create index if not exists idx_form_media_submission
  on public.form_media (submission_id);
-- public_media_id already has a UNIQUE index from the column constraint above.

-- ---------------------------------------------------------------------------
-- updated_at auto-touch trigger for form_submissions
-- ---------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_form_submissions_updated_at on public.form_submissions;
create trigger trg_form_submissions_updated_at
  before update on public.form_submissions
  for each row execute function public.touch_updated_at();

-- =============================================================================
-- Row Level Security
--   anon (public form):     INSERT only into form_submissions + form_media.
--                           No SELECT (revoked + no policy).
--   authenticated (admin):  SELECT everything, UPDATE submissions (status),
--                           manage form_types.
--   service_role:           bypasses RLS entirely (used by /media/[id] proxy
--                           and admin server actions). No policy needed.
-- =============================================================================

alter table public.form_types       enable row level security;
alter table public.form_submissions enable row level security;
alter table public.form_media       enable row level security;
alter table public.admin_users      enable row level security;

-- Strip the broad default grants Supabase gives anon, then grant only what we want.
revoke all on public.form_types       from anon;
revoke all on public.form_submissions from anon;
revoke all on public.form_media       from anon;
revoke all on public.admin_users      from anon;

grant insert on public.form_submissions to anon;
grant insert on public.form_media       to anon;

grant select, insert, update, delete on public.form_types       to authenticated;
grant select, update                 on public.form_submissions to authenticated;
grant select                         on public.form_media       to authenticated;
grant select                         on public.admin_users      to authenticated;

-- form_types: admins (authenticated) manage; public form reads via service_role.
drop policy if exists form_types_authenticated_all on public.form_types;
create policy form_types_authenticated_all on public.form_types
  for all to authenticated using (true) with check (true);

-- form_submissions: anon inserts, admins read + update status.
drop policy if exists form_submissions_anon_insert on public.form_submissions;
create policy form_submissions_anon_insert on public.form_submissions
  for insert to anon with check (true);

drop policy if exists form_submissions_authenticated_select on public.form_submissions;
create policy form_submissions_authenticated_select on public.form_submissions
  for select to authenticated using (true);

drop policy if exists form_submissions_authenticated_update on public.form_submissions;
create policy form_submissions_authenticated_update on public.form_submissions
  for update to authenticated using (true) with check (true);

-- form_media: anon inserts, admins read.
drop policy if exists form_media_anon_insert on public.form_media;
create policy form_media_anon_insert on public.form_media
  for insert to anon with check (true);

drop policy if exists form_media_authenticated_select on public.form_media;
create policy form_media_authenticated_select on public.form_media
  for select to authenticated using (true);

-- admin_users: an authenticated user may read profiles (small internal team).
drop policy if exists admin_users_authenticated_select on public.admin_users;
create policy admin_users_authenticated_select on public.admin_users
  for select to authenticated using (true);

-- =============================================================================
-- Seed: the first form type
-- =============================================================================
insert into public.form_types (slug, name, description, is_active)
values (
  'submit-a-testimonial',
  'Submit a Testimonial',
  'Record a short video or audio testimonial for The Coordinators.',
  true
)
on conflict (slug) do update
  set name = excluded.name,
      description = excluded.description,
      is_active = excluded.is_active;
