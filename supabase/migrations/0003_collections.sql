-- Movie/TV collections: admin-curated canonical rosters that users can
-- clone into a personal ranked_list to rank against friends.

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  cover_poster text,                 -- TMDB poster_path (/abc.jpg)
  tmdb_collection_id text,           -- optional: TMDB collection id this was seeded from
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index collections_active_idx on public.collections (is_active) where is_active;

create trigger collections_touch_updated_at
  before update on public.collections
  for each row execute function public.touch_updated_at();

create table public.collection_items (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.collections(id) on delete cascade,
  sort_order int not null default 0,
  tmdb_id text not null,
  media_type text not null check (media_type in ('movie','tv')),
  title text not null,
  poster_path text,
  release_year text,
  overview text,
  added_at timestamptz not null default now(),
  unique (collection_id, tmdb_id, media_type)
);
create index collection_items_collection_idx on public.collection_items (collection_id);

-- Link a personal ranked list back to the collection it was cloned from,
-- so we can run a consensus leaderboard across all lists of the same
-- collection (far more robust than matching by title).
alter table public.ranked_lists
  add column collection_id uuid references public.collections(id) on delete set null;
create index ranked_lists_collection_idx on public.ranked_lists (collection_id);

-- RLS: anyone signed in can read collections. Only admins write.
alter table public.collections       enable row level security;
alter table public.collection_items  enable row level security;

create policy collections_select on public.collections
  for select to authenticated using (true);
create policy collections_admin_all on public.collections
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy collection_items_select on public.collection_items
  for select to authenticated using (true);
create policy collection_items_admin_all on public.collection_items
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
