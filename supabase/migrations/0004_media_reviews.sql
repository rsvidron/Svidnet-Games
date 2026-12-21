-- Per-user media library: one row per (user, title), with a status
-- (watchlist / watched / dropped), an optional 1–10 rating, and an
-- optional review note. This is the third movies feature from the
-- legacy app, alongside freeform ranked lists and admin collections.

create table public.media_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,

  tmdb_id text not null,
  media_type text not null check (media_type in ('movie','tv')),
  title text not null,
  poster_path text,
  release_year text,
  overview text,

  status text not null default 'watchlist'
    check (status in ('watchlist','watched','dropped')),
  rating int check (rating between 1 and 10),
  review_text text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  unique (user_id, tmdb_id, media_type)
);
create index media_reviews_user_status_idx
  on public.media_reviews (user_id, status);

create trigger media_reviews_touch_updated_at
  before update on public.media_reviews
  for each row execute function public.touch_updated_at();

-- RLS: a review is private to its author. Admins can see all.
alter table public.media_reviews enable row level security;

create policy media_reviews_select_self on public.media_reviews
  for select to authenticated using (user_id = auth.uid());

create policy media_reviews_mutate_self on public.media_reviews
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy media_reviews_admin_all on public.media_reviews
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
