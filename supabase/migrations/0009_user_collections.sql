-- 0009_user_collections.sql
--
-- Let any user create their own collections (a.k.a. "lists") and share
-- them. Admin-curated collections keep working as before (is_active =
-- true, created_by = null). Each existing user is seeded with a
-- "Watchlist" collection, pre-populated from their current
-- media_reviews.status = 'watchlist' rows so nothing is lost.

alter table public.collections
  add column if not exists is_public boolean not null default false,
  add column if not exists is_default_watchlist boolean not null default false;

create index if not exists collections_created_by_idx
  on public.collections (created_by);
create index if not exists collections_public_idx
  on public.collections (is_public) where is_public;

-- Replace permissive select policies with visibility-aware ones.
drop policy if exists collections_select on public.collections;
drop policy if exists collection_items_select on public.collection_items;

create policy collections_select on public.collections
  for select to authenticated using (
    is_active or is_public or created_by = auth.uid()
  );

create policy collection_items_select on public.collection_items
  for select to authenticated using (
    exists (
      select 1 from public.collections c
      where c.id = collection_id
        and (c.is_active or c.is_public or c.created_by = auth.uid())
    )
  );

-- Owner can write their own collections (admin policy already covers
-- staff).
drop policy if exists collections_mutate_self on public.collections;
create policy collections_mutate_self on public.collections
  for all to authenticated
  using (created_by = auth.uid())
  with check (created_by = auth.uid());

-- Items follow the parent collection's ownership.
drop policy if exists collection_items_mutate_self on public.collection_items;
create policy collection_items_mutate_self on public.collection_items
  for all to authenticated
  using (
    exists (
      select 1 from public.collections c
      where c.id = collection_id and c.created_by = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.collections c
      where c.id = collection_id and c.created_by = auth.uid()
    )
  );

-- Seed one default Watchlist collection per user, migrating existing
-- media_reviews.status='watchlist' rows into collection_items. Idempotent:
-- partial unique index ensures we never create a second default watchlist
-- for a user. Legacy media_reviews rows are left in place so ratings and
-- reviews aren't lost; their status becomes vestigial.

create unique index if not exists collections_one_default_watchlist_per_user
  on public.collections (created_by)
  where is_default_watchlist;

insert into public.collections (title, description, is_active, is_public, is_default_watchlist, created_by)
select
  'Watchlist',
  'Things I plan to watch.',
  false,                 -- is_active is for admin surfaces; owner's own list isn't "active" for the gallery
  false,
  true,
  p.id
from public.profiles p
on conflict do nothing;

-- Move existing watchlist entries into the seeded collection.
insert into public.collection_items (
  collection_id, sort_order, tmdb_id, media_type, title, poster_path, release_year, overview, added_at
)
select
  c.id,
  row_number() over (partition by c.id order by mr.updated_at desc nulls last, mr.created_at desc) as sort_order,
  mr.tmdb_id,
  mr.media_type,
  mr.title,
  mr.poster_path,
  mr.release_year,
  mr.overview,
  coalesce(mr.updated_at, mr.created_at, now())
from public.media_reviews mr
join public.collections c
  on c.created_by = mr.user_id and c.is_default_watchlist
where mr.status = 'watchlist'
on conflict (collection_id, tmdb_id, media_type) do nothing;
