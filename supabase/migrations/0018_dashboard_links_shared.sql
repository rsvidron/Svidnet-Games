-- 0018_dashboard_links_shared.sql
--
-- Each dashboard link now carries an explicit is_shared flag so you can
-- keep a tile private (only you see it) without losing it, and tell at
-- a glance which of your tiles everyone sees. Default true so existing
-- links stay visible to everyone the moment the migration runs.
--
-- sort_order already exists from 0017 and is used for the admin
-- ordering of featured tiles; this migration doesn't touch it.

alter table public.dashboard_links
  add column if not exists is_shared boolean not null default true;

create index if not exists dashboard_links_shared_idx
  on public.dashboard_links (is_shared) where is_shared;

-- Tighten read: anyone signed in sees shared links; a private link is
-- only visible to its creator. The admin-all policy from 0017 still
-- lets admins see everything for moderation.
drop policy if exists dashboard_links_select on public.dashboard_links;

create policy dashboard_links_select on public.dashboard_links
  for select to authenticated
  using (is_shared or created_by = auth.uid());

-- Owner-insert is unchanged (is_shared can be true or false; admins
-- aren't required for a private tile).
drop policy if exists dashboard_links_insert_own on public.dashboard_links;

create policy dashboard_links_insert_own on public.dashboard_links
  for insert to authenticated
  with check (created_by = auth.uid() and is_featured = false);
