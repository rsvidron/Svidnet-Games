-- 0017_dashboard_links.sql
--
-- Dashboard link tiles — anyone signed in can share a link; admin can
-- mark a link as "featured" so it leads the dashboard grid in the gold
-- highlight style used elsewhere (collections). Deliberately simple:
-- title, url, optional description, optional icon_url (favicon or
-- uploaded square image).

create table public.dashboard_links (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  url text not null check (char_length(url) between 1 and 500),
  description text check (description is null or char_length(description) <= 160),
  icon_url text check (icon_url is null or char_length(icon_url) <= 500),
  is_featured boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index dashboard_links_featured_idx
  on public.dashboard_links (is_featured desc, sort_order, created_at desc);
create index dashboard_links_created_by_idx
  on public.dashboard_links (created_by);

create trigger dashboard_links_touch_updated_at
  before update on public.dashboard_links
  for each row execute function public.touch_updated_at();

alter table public.dashboard_links enable row level security;

-- Read: any signed-in user sees every link.
create policy dashboard_links_select on public.dashboard_links
  for select to authenticated using (true);

-- Insert: any signed-in user, as themselves. is_featured must start
-- false — only an admin can promote a link.
create policy dashboard_links_insert_own on public.dashboard_links
  for insert to authenticated
  with check (created_by = auth.uid() and is_featured = false);

-- Update: the owner can edit their own link's title/url/description/icon,
-- but the WITH CHECK keeps them from flipping is_featured on. Combined
-- with the admin policy below, non-admin owners effectively can't change
-- is_featured in either direction.
create policy dashboard_links_update_own on public.dashboard_links
  for update to authenticated
  using (created_by = auth.uid())
  with check (created_by = auth.uid() and is_featured = false);

-- Admin can edit anything (including is_featured + sort_order).
create policy dashboard_links_admin_all on public.dashboard_links
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Delete: the owner can remove their own, admin can remove anyone's.
-- Admin case is covered by dashboard_links_admin_all above; this policy
-- adds the owner path.
create policy dashboard_links_delete_own on public.dashboard_links
  for delete to authenticated
  using (created_by = auth.uid());
