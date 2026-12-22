-- Guest submitters for historical Google-Form data. A submission is
-- now attributable either to a Svidnet user (user_id) or to a free-text
-- name (guest_name) kept around as the mapping handle for when the
-- real person joins and an admin reassigns the row.

alter table public.wrestling_submissions
  alter column user_id drop not null;

alter table public.wrestling_submissions
  add column if not exists guest_name text;

-- Either a real user or a guest name — never both, never neither.
alter table public.wrestling_submissions
  drop constraint if exists wrestling_submissions_identity_chk;
alter table public.wrestling_submissions
  add constraint wrestling_submissions_identity_chk
  check (
    (user_id is not null and guest_name is null)
    or (user_id is null and guest_name is not null and length(guest_name) > 0)
  );

-- The old (event_id, user_id) unique also stopped more than one guest
-- per event because (event_id, null) = (event_id, null) is NOT TRUE in
-- SQL — but we want it explicit. Split into two partial uniques.
alter table public.wrestling_submissions
  drop constraint if exists wrestling_submissions_event_id_user_id_key;

create unique index if not exists wrestling_submissions_user_uniq
  on public.wrestling_submissions (event_id, user_id)
  where user_id is not null;

create unique index if not exists wrestling_submissions_guest_uniq
  on public.wrestling_submissions (event_id, lower(guest_name))
  where guest_name is not null;

-- Everyone can already read submissions (0002_rls); guest rows ride on
-- those same policies, so nothing else to change for reads. Writes stay
-- owner- and admin-only; admins are the only ones making guest rows.
