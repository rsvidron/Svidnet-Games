-- Grade Elimination Chamber 2026 + Royal Rumble 2026.
-- Mirrors app/(authed)/admin/wrestling/[id]/actions.ts gradeEvent():
--   MC: exact case-sensitive string match
--   short_answer: trimmed, case-insensitive
-- Re-runnable: resets scoring on these two events before re-grading.

begin;

-- ──────────────────────────────────────────────────────────────────────
-- Correct answers
-- ──────────────────────────────────────────────────────────────────────

-- Elimination Chamber 2026
update public.wrestling_questions q
   set correct_answer = to_jsonb('AJ Lee'::text)
  from public.wrestling_events e
 where q.event_id = e.id
   and e.slug = 'elimination-chamber-2026'
   and q.question_text = 'Women''s Intercontinental Championship';

update public.wrestling_questions q
   set correct_answer = to_jsonb('CM Punk (c)'::text)
  from public.wrestling_events e
 where q.event_id = e.id
   and e.slug = 'elimination-chamber-2026'
   and q.question_text = 'WWE World Heavyweight Championship';

update public.wrestling_questions q
   set correct_answer = to_jsonb('Rhea Ripley'::text)
  from public.wrestling_events e
 where q.event_id = e.id
   and e.slug = 'elimination-chamber-2026'
   and q.question_text = 'Women''s Elimination Chamber';

update public.wrestling_questions q
   set correct_answer = to_jsonb('Randy Orton'::text)
  from public.wrestling_events e
 where q.event_id = e.id
   and e.slug = 'elimination-chamber-2026'
   and q.question_text = 'Men''s Elimination Chamber';

-- Royal Rumble 2026
update public.wrestling_questions q
   set correct_answer = to_jsonb('Drew McIntyre (C)'::text)
  from public.wrestling_events e
 where q.event_id = e.id
   and e.slug = 'royal-rumble-2026'
   and q.question_text = 'WWE Championship';

update public.wrestling_questions q
   set correct_answer = to_jsonb('Gunther (Career Killer)'::text)
  from public.wrestling_events e
 where q.event_id = e.id
   and e.slug = 'royal-rumble-2026'
   and q.question_text = 'Styles Retirement Match (If He Loses)';

-- Roman Reigns entered the men's rumble at #26 and won.
update public.wrestling_questions q
   set correct_answer = to_jsonb('26'::text)
  from public.wrestling_events e
 where q.event_id = e.id
   and e.slug = 'royal-rumble-2026'
   and q.question_text = 'Pick A Spot for The Men''s Royal Rumble to Win';

-- Liv Morgan entered the women's rumble at #14 and won.
update public.wrestling_questions q
   set correct_answer = to_jsonb('14'::text)
  from public.wrestling_events e
 where q.event_id = e.id
   and e.slug = 'royal-rumble-2026'
   and q.question_text = 'Pick A Spot for The Woman''s Royal Rumble to Win';

update public.wrestling_questions q
   set correct_answer = to_jsonb('Liv Morgan'::text)
  from public.wrestling_events e
 where q.event_id = e.id
   and e.slug = 'royal-rumble-2026'
   and q.question_text = 'Woman''s Royal Rumble';

update public.wrestling_questions q
   set correct_answer = to_jsonb('Roman Reigns'::text)
  from public.wrestling_events e
 where q.event_id = e.id
   and e.slug = 'royal-rumble-2026'
   and q.question_text = 'Men''s Royal Rumble Winner';

-- ──────────────────────────────────────────────────────────────────────
-- Score each answer across both events
-- ──────────────────────────────────────────────────────────────────────
with target_events as (
  select id from public.wrestling_events
   where slug in ('elimination-chamber-2026', 'royal-rumble-2026')
),
graded as (
  select
    a.id as answer_id,
    q.points,
    case
      when q.correct_answer is null then null
      when q.question_type = 'short_answer' then
        lower(btrim(a.answer_value #>> '{}'))
          = lower(btrim(q.correct_answer #>> '{}'))
      when q.question_type in ('multiple_choice', 'dropdown') then
        (a.answer_value #>> '{}') = (q.correct_answer #>> '{}')
      else null
    end as is_correct
  from public.wrestling_answers a
  join public.wrestling_submissions s on s.id = a.submission_id
  join public.wrestling_questions q on q.id = a.question_id
  where s.event_id in (select id from target_events)
)
update public.wrestling_answers a
   set is_correct   = g.is_correct,
       points_earned = case
         when g.is_correct is true  then g.points
         when g.is_correct is false then 0
         else null
       end
  from graded g
 where a.id = g.answer_id;

-- ──────────────────────────────────────────────────────────────────────
-- Roll up submission scores
-- ──────────────────────────────────────────────────────────────────────
with max_per_event as (
  select e.id as event_id, coalesce(sum(q.points), 0) as max_score
    from public.wrestling_events e
    join public.wrestling_questions q on q.event_id = e.id
   where e.slug in ('elimination-chamber-2026', 'royal-rumble-2026')
     and q.correct_answer is not null
  group by e.id
),
sub_totals as (
  select s.id as submission_id,
         s.event_id,
         coalesce(sum(a.points_earned), 0) as score
    from public.wrestling_submissions s
    left join public.wrestling_answers a on a.submission_id = s.id
   where s.event_id in (select event_id from max_per_event)
  group by s.id, s.event_id
)
update public.wrestling_submissions s
   set score     = st.score,
       max_score = m.max_score
  from sub_totals st
  join max_per_event m on m.event_id = st.event_id
 where s.id = st.submission_id;

-- ──────────────────────────────────────────────────────────────────────
-- Flip is_graded
-- ──────────────────────────────────────────────────────────────────────
update public.wrestling_events
   set is_graded = true
 where slug in ('elimination-chamber-2026', 'royal-rumble-2026');

commit;
