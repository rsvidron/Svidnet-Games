-- 0011_featured_collections.sql
--
-- Admin can pin a curated collection as "featured" so it leads the
-- "Collections to rank" row on /movies. Simple boolean: featured ones
-- sort first, then by updated_at. No change to RLS or auth — only
-- admins can edit is_active=true collections already.

alter table public.collections
  add column if not exists is_featured boolean not null default false;

create index if not exists collections_featured_idx
  on public.collections (is_featured) where is_featured;
