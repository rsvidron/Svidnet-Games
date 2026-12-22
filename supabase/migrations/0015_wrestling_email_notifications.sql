-- Email notifications for wrestling event launches.
--
-- Three pieces:
--   1) profiles.wrestling_email_opt_in — user-facing toggle. Default
--      true because this is the whole reason the user group exists;
--      a signup implies interest unless they opt out. Guest rows are
--      irrelevant here (no email).
--   2) wrestling_events.notified_at — set the first time the admin
--      sends a launch email, so the "Email subscribers" button shows
--      as already-sent and a double-send needs an explicit resend.
--   3) wrestling_event_notifications — audit row per recipient so we
--      know who got it and whether Resend accepted or rejected.

alter table public.profiles
  add column if not exists wrestling_email_opt_in boolean not null default true;

alter table public.wrestling_events
  add column if not exists notified_at timestamptz;

create table if not exists public.wrestling_event_notifications (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.wrestling_events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  recipient_email text not null,
  sent_at timestamptz not null default now(),
  -- Resend returns an id on success; we store it so we can trace a
  -- bounce back through their dashboard.
  provider_message_id text,
  status text not null check (status in ('sent', 'failed', 'skipped')),
  error_message text,
  unique (event_id, user_id)
);

create index if not exists wrestling_event_notifications_event_idx
  on public.wrestling_event_notifications (event_id);

alter table public.wrestling_event_notifications enable row level security;

-- Only admins read the audit. Regular users don't need it, and the
-- recipient_email column makes it email-list-adjacent.
drop policy if exists wen_admin_select on public.wrestling_event_notifications;
create policy wen_admin_select
  on public.wrestling_event_notifications for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

-- Server actions use the service role which bypasses RLS, so no insert
-- policy for regular clients is intentional.
