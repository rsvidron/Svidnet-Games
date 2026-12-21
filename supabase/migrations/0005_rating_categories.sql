-- Multi-dimensional ratings: each media_review may carry an optional
-- 1–5 star score in each of several admin-defined categories (Story,
-- Acting, Direction, Visuals, Soundtrack, Rewatchability, etc.).

create table public.rating_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger rating_categories_touch_updated_at
  before update on public.rating_categories
  for each row execute function public.touch_updated_at();

-- Anyone signed in can read the category list (so the review editor
-- knows what to render); only admins can mutate.
alter table public.rating_categories enable row level security;

create policy rating_categories_select_all on public.rating_categories
  for select to authenticated using (true);

create policy rating_categories_admin_mutate on public.rating_categories
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Seed the common axes people rate movies on. Admins can rename,
-- deactivate, or add more later via /admin/rating-categories.
insert into public.rating_categories (name, slug, sort_order) values
  ('Story',          'story',          1),
  ('Acting',         'acting',         2),
  ('Direction',      'direction',      3),
  ('Visuals',        'visuals',        4),
  ('Soundtrack',     'soundtrack',     5),
  ('Rewatchability', 'rewatchability', 6);

-- One row per (review, category). Score is 1–5, nullable row = unrated.
create table public.review_category_scores (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.media_reviews(id) on delete cascade,
  category_id uuid not null references public.rating_categories(id) on delete cascade,
  score int not null check (score between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (review_id, category_id)
);
create index review_category_scores_review_idx
  on public.review_category_scores (review_id);

create trigger review_category_scores_touch_updated_at
  before update on public.review_category_scores
  for each row execute function public.touch_updated_at();

-- A score inherits the parent review's visibility: private to its
-- author, admins see all. We check ownership via a subquery on
-- media_reviews rather than denormalizing user_id.
alter table public.review_category_scores enable row level security;

create policy review_category_scores_select_self on public.review_category_scores
  for select to authenticated using (
    exists (
      select 1 from public.media_reviews r
      where r.id = review_id and r.user_id = auth.uid()
    )
  );

create policy review_category_scores_mutate_self on public.review_category_scores
  for all to authenticated
  using (
    exists (
      select 1 from public.media_reviews r
      where r.id = review_id and r.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.media_reviews r
      where r.id = review_id and r.user_id = auth.uid()
    )
  );

create policy review_category_scores_admin_all on public.review_category_scores
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
