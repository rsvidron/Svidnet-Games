-- Svidnet v2 initial schema
-- Users come from auth.users (Supabase Auth). We keep an app-side `profiles`
-- row per user for display name / avatar / role.

create extension if not exists "pgcrypto";

-- ──────────────────────────────────────────────────────────────────────────────
-- Profiles
-- ──────────────────────────────────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text not null,
  avatar_url text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index profiles_email_idx on public.profiles (lower(email));

-- Invite allowlist: only emails in this table can sign up.
create table public.invites (
  email text primary key,
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);

-- ──────────────────────────────────────────────────────────────────────────────
-- Movies: ranked lists
-- ──────────────────────────────────────────────────────────────────────────────
create table public.ranked_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index ranked_lists_user_idx on public.ranked_lists (user_id);
create index ranked_lists_public_idx on public.ranked_lists (is_public) where is_public;

create table public.ranked_list_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.ranked_lists(id) on delete cascade,
  rank int not null,
  -- TMDB metadata (cached)
  tmdb_id text not null,
  media_type text not null check (media_type in ('movie', 'tv')),
  title text not null,
  poster_path text,
  release_year text,
  overview text,
  note text,
  added_at timestamptz not null default now(),
  unique (list_id, rank)
);
create index ranked_list_items_list_idx on public.ranked_list_items (list_id);

-- ──────────────────────────────────────────────────────────────────────────────
-- Wrestling PPV predictions
-- ──────────────────────────────────────────────────────────────────────────────
create table public.wrestling_events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  image_url text,
  event_date timestamptz,
  lock_at timestamptz,            -- submissions close at this time
  is_graded boolean not null default false,
  created_at timestamptz not null default now()
);
create index wrestling_events_date_idx on public.wrestling_events (event_date desc);

create table public.wrestling_questions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.wrestling_events(id) on delete cascade,
  question_text text not null,
  question_type text not null check (question_type in ('short_answer','multiple_choice','dropdown','checkbox')),
  options jsonb,                     -- list for mc/dropdown/checkbox
  correct_answer jsonb,              -- string or list
  points int not null default 1,
  sort_order int not null default 0
);
create index wrestling_questions_event_idx on public.wrestling_questions (event_id);

create table public.wrestling_submissions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.wrestling_events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  submitted_at timestamptz not null default now(),
  score numeric,
  max_score numeric,
  unique (event_id, user_id)
);
create index wrestling_submissions_event_idx on public.wrestling_submissions (event_id);

create table public.wrestling_answers (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.wrestling_submissions(id) on delete cascade,
  question_id uuid not null references public.wrestling_questions(id) on delete cascade,
  answer_value jsonb,
  is_correct boolean,
  points_earned numeric,
  unique (submission_id, question_id)
);

create table public.wrestling_comments (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.wrestling_events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);
create index wrestling_comments_event_idx on public.wrestling_comments (event_id, created_at desc);

create table public.wrestling_reactions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.wrestling_events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  unique (event_id, user_id, emoji)
);

-- ──────────────────────────────────────────────────────────────────────────────
-- updated_at triggers
-- ──────────────────────────────────────────────────────────────────────────────
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

create trigger ranked_lists_touch_updated_at
  before update on public.ranked_lists
  for each row execute function public.touch_updated_at();

-- ──────────────────────────────────────────────────────────────────────────────
-- Auth: auto-create a profile row for every new user, and only let
-- allowlisted emails sign up.
-- ──────────────────────────────────────────────────────────────────────────────
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  _email text := lower(new.email);
begin
  -- Enforce invite allowlist. Comment out this block to allow open signup.
  if not exists (select 1 from public.invites where lower(email) = _email) then
    raise exception 'signup_not_allowed: email % is not invited', _email;
  end if;

  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1))
  );

  update public.invites set accepted_at = now() where lower(email) = _email;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
