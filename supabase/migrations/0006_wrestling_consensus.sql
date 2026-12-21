-- 0006_wrestling_consensus.sql
--
-- Let people who have submitted picks on an event read the picks of
-- OTHER submitters on the same event, even before lock_at. This powers
-- the "consensus so far" view on the event page while the show is live
-- (or during the picks window after you've locked yours in).
--
-- Still safe pre-submission: if you haven't submitted anything, you
-- can only read your own rows. So you can't peek just by waiting.

drop policy if exists wrestling_submissions_select on public.wrestling_submissions;
create policy wrestling_submissions_select on public.wrestling_submissions
  for select to authenticated using (
    -- Your own submission is always visible.
    user_id = auth.uid()
    -- Once lock passes, everyone can see every submission.
    or exists (
      select 1 from public.wrestling_events e
      where e.id = event_id
        and e.lock_at is not null
        and e.lock_at <= now()
    )
    -- You submitted something on this event -> you see everyone else's
    -- submission on the same event.
    or exists (
      select 1 from public.wrestling_submissions s2
      where s2.event_id = wrestling_submissions.event_id
        and s2.user_id = auth.uid()
    )
  );

drop policy if exists wrestling_answers_select on public.wrestling_answers;
create policy wrestling_answers_select on public.wrestling_answers
  for select to authenticated using (
    exists (
      select 1 from public.wrestling_submissions s
      where s.id = submission_id and (
        -- Your own answer.
        s.user_id = auth.uid()
        -- After lock, everyone reads everyone.
        or exists (
          select 1 from public.wrestling_events e
          where e.id = s.event_id
            and e.lock_at is not null
            and e.lock_at <= now()
        )
        -- You submitted on this event -> you see others' answers.
        or exists (
          select 1 from public.wrestling_submissions s2
          where s2.event_id = s.event_id
            and s2.user_id = auth.uid()
        )
      )
    )
  );
