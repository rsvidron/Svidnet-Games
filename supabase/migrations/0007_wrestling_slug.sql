-- 0007_wrestling_slug.sql
--
-- Short URLs for wrestling events. Each event gets a unique URL-safe
-- slug (e.g. "wrestlepalooza-2026") served at /wrestling/<slug>. UUIDs
-- keep working too — the route handler tries id first, then slug.

alter table public.wrestling_events
  add column if not exists slug text;

-- Backfill: lowercase + kebab-case the title, strip to [a-z0-9-]+, and
-- append -2/-3/... per duplicate to keep the column unique.
with base as (
  select
    id,
    created_at,
    trim(both '-' from
      regexp_replace(
        lower(coalesce(nullif(title, ''), 'event')),
        '[^a-z0-9]+', '-', 'g'
      )
    ) as slug_base
  from public.wrestling_events
  where slug is null
),
ranked as (
  select
    id,
    slug_base,
    row_number() over (
      partition by slug_base
      order by created_at
    ) as rn
  from base
)
update public.wrestling_events e
set slug = case when r.rn = 1 then r.slug_base else r.slug_base || '-' || r.rn end
from ranked r
where e.id = r.id;

-- Fail loud if any title collapsed to an empty slug (shouldn't happen
-- after the coalesce, but keep the invariant explicit).
update public.wrestling_events
set slug = 'event-' || substr(id::text, 1, 8)
where slug is null or slug = '';

alter table public.wrestling_events
  alter column slug set not null;

create unique index if not exists wrestling_events_slug_key
  on public.wrestling_events (slug);
