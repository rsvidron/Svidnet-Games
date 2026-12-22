-- The original policies cross-referenced each table from the other:
--   watch_events.select → exists(... from watch_event_companions ...)
--   watch_event_companions.select → exists(... from watch_events ...)
-- Reading either table fires both policies → infinite recursion on insert
-- or select the moment the subquery runs. Break the cycle with a
-- security-definer helper that checks event ownership while bypassing
-- RLS internally.

create or replace function public.is_my_watch_event(p_event_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.watch_events
    where id = p_event_id and user_id = auth.uid()
  );
$$;

revoke all on function public.is_my_watch_event(uuid) from public;
grant execute on function public.is_my_watch_event(uuid) to authenticated;

-- Companions: replace the cross-table lookup with the helper, so the
-- subquery runs without firing watch_events' own RLS.
drop policy if exists wec_select_visible on public.watch_event_companions;
create policy wec_select_visible
  on public.watch_event_companions for select
  using (
    auth.uid() = user_id
    or public.is_my_watch_event(event_id)
  );

drop policy if exists wec_insert_owner on public.watch_event_companions;
create policy wec_insert_owner
  on public.watch_event_companions for insert
  with check (public.is_my_watch_event(event_id));

drop policy if exists wec_delete_owner on public.watch_event_companions;
create policy wec_delete_owner
  on public.watch_event_companions for delete
  using (public.is_my_watch_event(event_id));

-- watch_events select: keep companion visibility, but use a direct
-- query into the join table. That subquery runs under wec's policy,
-- which no longer references watch_events → no recursion.
drop policy if exists watch_events_select_own on public.watch_events;
create policy watch_events_select_own
  on public.watch_events for select
  using (
    auth.uid() = user_id
    or exists (
      select 1
      from public.watch_event_companions c
      where c.event_id = watch_events.id and c.user_id = auth.uid()
    )
  );
