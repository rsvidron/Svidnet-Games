-- Grade WrestleMania 42 (Las Vegas, Apr 18-19 2026).
--
-- Winners from WWE.com's full WrestleMania 42 results + Netflix Tudum.
-- The Women's Tag Team match is left ungraded on purpose: the actual
-- winners were Brie Bella & Paige in a surprise finish, and the form
-- only offered "Nikki & Brie Bella" which is a different team. Leaving
-- correct_answer null drops it from max_score — the gradeEvent logic
-- treats null-correct-answer questions as "not scored" rather than
-- "everyone wrong". Fair to everyone since the real result wasn't on
-- the ballot.
--
-- Re-runnable: same shape as grade_2026_imports.sql.

begin;

-- Night 1
update public.wrestling_questions q
   set correct_answer = to_jsonb('The Usos & LA Knight'::text)
  from public.wrestling_events e
 where q.event_id = e.id and e.slug = 'wrestlemania-2026'
   and q.question_text = 'Vision Tag Match';

update public.wrestling_questions q
   set correct_answer = to_jsonb('Jacob Fatu'::text)
  from public.wrestling_events e
 where q.event_id = e.id and e.slug = 'wrestlemania-2026'
   and q.question_text = 'Unsanctioned Match';

update public.wrestling_questions q
   set correct_answer = to_jsonb('Liv Morgan'::text)
  from public.wrestling_events e
 where q.event_id = e.id and e.slug = 'wrestlemania-2026'
   and q.question_text = 'Women''s World Championship';

update public.wrestling_questions q
   set correct_answer = to_jsonb('Becky Lynch'::text)
  from public.wrestling_events e
 where q.event_id = e.id and e.slug = 'wrestlemania-2026'
   and q.question_text = 'Women''s Intercontinental Championship';

-- Women's Tag: actual winners (Brie Bella & Paige) weren't a form
-- option, so this stays ungraded.
update public.wrestling_questions q
   set correct_answer = null
  from public.wrestling_events e
 where q.event_id = e.id and e.slug = 'wrestlemania-2026'
   and q.question_text = 'Women''s Tag Team Championship';

-- Bron Breakker returned on Night 2 and cost Rollins the match to Gunther.
update public.wrestling_questions q
   set correct_answer = to_jsonb('Seth Rollins'::text)
  from public.wrestling_events e
 where q.event_id = e.id and e.slug = 'wrestlemania-2026'
   and q.question_text = 'Return on Bron Breaker';

update public.wrestling_questions q
   set correct_answer = to_jsonb('Cody Rhodes (c)'::text)
  from public.wrestling_events e
 where q.event_id = e.id and e.slug = 'wrestlemania-2026'
   and q.question_text = 'Undisputed WWE Championship';

-- Night 2
update public.wrestling_questions q
   set correct_answer = to_jsonb('Oba Femi'::text)
  from public.wrestling_events e
 where q.event_id = e.id and e.slug = 'wrestlemania-2026'
   and q.question_text = 'Night 2 Opener';

update public.wrestling_questions q
   set correct_answer = to_jsonb('Penta (c)'::text)
  from public.wrestling_events e
 where q.event_id = e.id and e.slug = 'wrestlemania-2026'
   and q.question_text = 'Intercontinental Championship - Ladder Match';

update public.wrestling_questions q
   set correct_answer = to_jsonb('Rhea Ripley'::text)
  from public.wrestling_events e
 where q.event_id = e.id and e.slug = 'wrestlemania-2026'
   and q.question_text = 'WWE Women''s Championship';

update public.wrestling_questions q
   set correct_answer = to_jsonb('Trick Williams'::text)
  from public.wrestling_events e
 where q.event_id = e.id and e.slug = 'wrestlemania-2026'
   and q.question_text = 'United States Championship';

update public.wrestling_questions q
   set correct_answer = to_jsonb('Finn Balor'::text)
  from public.wrestling_events e
 where q.event_id = e.id and e.slug = 'wrestlemania-2026'
   and q.question_text = 'Demon Returns';

update public.wrestling_questions q
   set correct_answer = to_jsonb('Roman Reigns'::text)
  from public.wrestling_events e
 where q.event_id = e.id and e.slug = 'wrestlemania-2026'
   and q.question_text = 'World Heavyweight Championship';

-- Score each answer (same shape as grade_2026_imports.sql).
with graded as (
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
  join public.wrestling_events e on e.id = s.event_id
  where e.slug = 'wrestlemania-2026'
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

-- Roll up submission scores.
with max_per_event as (
  select e.id as event_id, coalesce(sum(q.points), 0) as max_score
    from public.wrestling_events e
    join public.wrestling_questions q on q.event_id = e.id
   where e.slug = 'wrestlemania-2026'
     and q.correct_answer is not null
  group by e.id
),
sub_totals as (
  select s.id as submission_id, s.event_id,
         coalesce(sum(a.points_earned), 0) as score
    from public.wrestling_submissions s
    left join public.wrestling_answers a on a.submission_id = s.id
    join public.wrestling_events e on e.id = s.event_id
   where e.slug = 'wrestlemania-2026'
  group by s.id, s.event_id
)
update public.wrestling_submissions s
   set score = st.score, max_score = m.max_score
  from sub_totals st
  join max_per_event m on m.event_id = st.event_id
 where s.id = st.submission_id;

update public.wrestling_events
   set is_graded = true
 where slug = 'wrestlemania-2026';

commit;
