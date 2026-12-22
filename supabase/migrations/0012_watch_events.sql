-- Watch log: one row per *viewing* of a title, distinct from the
-- library's status bucket (which only says "I've seen this at all").
-- A title can be watched many times; each viewing is its own event
-- with a date, an optional note, and zero or more tagged companions.

create table if not exists public.watch_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  media_type text not null check (media_type in ('movie', 'tv')),
  tmdb_id integer not null,
  -- The title/poster are denormalized so a log entry still reads
  -- correctly if TMDB later retitles the work or drops it.
  title text not null,
  poster_path text,
  release_year integer,
  watched_on date not null default current_date,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists watch_events_user_date_idx
  on public.watch_events (user_id, watched_on desc);
create index if not exists watch_events_tmdb_idx
  on public.watch_events (media_type, tmdb_id);

-- Who else was there. The owner (user_id on watch_events) is implicit
-- and never has a companion row. Each companion starts "pending" —
-- they accept to mirror the event onto their own stats or decline
-- to drop the invite. No one can pad another person's log without
-- their acceptance.
create table if not exists public.watch_event_companions (
  event_id uuid not null references public.watch_events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  responded_at timestamptz,
  primary key (event_id, user_id)
);

create index if not exists watch_event_companions_user_idx
  on public.watch_event_companions (user_id, status);

alter table public.watch_events enable row level security;
alter table public.watch_event_companions enable row level security;

-- Owner can see & manage their own events; companions can read the
-- events they were tagged in (any status) so they can show them in
-- the "Movies you were tagged in" list.
create policy watch_events_select_own
  on public.watch_events for select
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.watch_event_companions c
      where c.event_id = watch_events.id and c.user_id = auth.uid()
    )
  );

create policy watch_events_insert_own
  on public.watch_events for insert
  with check (auth.uid() = user_id);

create policy watch_events_update_own
  on public.watch_events for update
  using (auth.uid() = user_id);

create policy watch_events_delete_own
  on public.watch_events for delete
  using (auth.uid() = user_id);

-- Companion rows: the owner (of the event) can create/delete; the
-- tagged user can update only their own row (to accept/decline).
create policy wec_select_visible
  on public.watch_event_companions for select
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.watch_events e
      where e.id = watch_event_companions.event_id and e.user_id = auth.uid()
    )
  );

create policy wec_insert_owner
  on public.watch_event_companions for insert
  with check (
    exists (
      select 1 from public.watch_events e
      where e.id = watch_event_companions.event_id and e.user_id = auth.uid()
    )
  );

create policy wec_delete_owner
  on public.watch_event_companions for delete
  using (
    exists (
      select 1 from public.watch_events e
      where e.id = watch_event_companions.event_id and e.user_id = auth.uid()
    )
  );

create policy wec_update_self
  on public.watch_event_companions for update
  using (auth.uid() = user_id);
