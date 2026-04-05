-- ============================================================================
-- 1MillPhil Portal — Initial Schema Migration
-- Run this in the Supabase SQL Editor (or via supabase db push)
-- ============================================================================

-- --------------------------------------------------------------------------
-- Helper: is_admin() — returns true if the calling user has is_admin = true
-- Used in RLS policies throughout.
-- --------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select is_admin from public.profiles where id = auth.uid()),
    false
  );
$$;

-- --------------------------------------------------------------------------
-- 1. profiles
-- --------------------------------------------------------------------------
create table public.profiles (
  id              uuid        primary key references auth.users(id) on delete cascade,
  full_name       text        not null,
  email           text        not null,
  phone           text,
  address_line_1  text,
  address_line_2  text,
  city            text,
  state           text,
  zip             text,
  is_admin        boolean     not null default false,
  profile_complete boolean    not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Users read own profile
create policy "profiles: users read own"
  on public.profiles for select
  using (auth.uid() = id);

-- Admins read all profiles
create policy "profiles: admins read all"
  on public.profiles for select
  using (public.is_admin());

-- Users update own profile (cannot change is_admin)
create policy "profiles: users update own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- --------------------------------------------------------------------------
-- 2. submissions
-- --------------------------------------------------------------------------
create table public.submissions (
  id                      uuid        primary key default gen_random_uuid(),
  user_id                 uuid        not null references public.profiles(id) on delete cascade,
  video_path              text        not null,
  video_duration_seconds  integer,
  transcript              text,
  ai_summary              text,
  ai_themes               text[],
  ai_feasibility          text,
  status                  text        not null default 'processing'
    check (status in (
      'processing', 'transcribing', 'summarizing',
      'ready', 'reviewed', 'flagged', 'awarded', 'error'
    )),
  error_message           text,
  reviewed_by             uuid        references public.profiles(id),
  review_notes            text,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

alter table public.submissions enable row level security;

-- Users read own submissions
create policy "submissions: users read own"
  on public.submissions for select
  using (auth.uid() = user_id);

-- Admins read all submissions
create policy "submissions: admins read all"
  on public.submissions for select
  using (public.is_admin());

-- Users insert own submissions (rate-limited to one per 7 days)
create policy "submissions: users insert own"
  on public.submissions for insert
  with check (
    auth.uid() = user_id
    and not exists (
      select 1
      from public.submissions s
      where s.user_id = auth.uid()
        and s.created_at > now() - interval '7 days'
    )
  );

-- Admins can update any submission (status, reviewed_by, review_notes, etc.)
create policy "submissions: admins update"
  on public.submissions for update
  using (public.is_admin());

-- --------------------------------------------------------------------------
-- 3. submission_activity
-- --------------------------------------------------------------------------
create table public.submission_activity (
  id              uuid        primary key default gen_random_uuid(),
  submission_id   uuid        not null references public.submissions(id) on delete cascade,
  admin_id        uuid        not null references public.profiles(id),
  action          text        not null,
  notes           text,
  previous_status text,
  new_status      text,
  created_at      timestamptz not null default now()
);

alter table public.submission_activity enable row level security;

-- Only admins can read activity
create policy "submission_activity: admins read"
  on public.submission_activity for select
  using (public.is_admin());

-- Only admins can insert activity
create policy "submission_activity: admins insert"
  on public.submission_activity for insert
  with check (public.is_admin());

-- --------------------------------------------------------------------------
-- Trigger: auto-create profile on user signup
-- --------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.email, '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- --------------------------------------------------------------------------
-- Trigger: auto-update updated_at
-- --------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

create trigger submissions_set_updated_at
  before update on public.submissions
  for each row
  execute function public.set_updated_at();

-- --------------------------------------------------------------------------
-- Indexes
-- --------------------------------------------------------------------------
create index idx_submissions_user_id    on public.submissions(user_id);
create index idx_submissions_status     on public.submissions(status);
create index idx_submissions_created_at on public.submissions(created_at desc);
create index idx_activity_submission_id on public.submission_activity(submission_id);

-- --------------------------------------------------------------------------
-- Storage: "videos" bucket
-- --------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'videos',
  'videos',
  false,
  524288000, -- 500 MB
  array['video/mp4', 'video/quicktime', 'video/webm']
);

-- Users upload to their own folder: videos/{user_id}/*
create policy "videos: users upload own"
  on storage.objects for insert
  with check (
    bucket_id = 'videos'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Users read their own files
create policy "videos: users read own"
  on storage.objects for select
  using (
    bucket_id = 'videos'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Admins read all files
create policy "videos: admins read all"
  on storage.objects for select
  using (
    bucket_id = 'videos'
    and public.is_admin()
  );
