-- Backlash 2025 (St. Louis, May 10 2025). Import + grade in one file.
-- All five champions / picked heels won.
--
-- Name mappings per the user:
--   "People are fighting, and I picked by vibes ✨🐸" → Kayla
--   "Gingers R Black"                                → Miller
-- The rest stay verbatim; "Biggrizz" is likely Grizz but that's a
-- remap decision, not an import decision.

begin;

delete from public.wrestling_events
where title = 'Backlash 2025';

with
  evt as (
    insert into public.wrestling_events (
      title, slug, description, event_date, lock_at, is_graded
    )
    values (
      'Backlash 2025',
      'backlash-2025',
      'Backlash — Enterprise Center, St. Louis.',
      '2025-05-10 19:00:00-05'::timestamptz,
      '2025-05-10 19:00:00-05'::timestamptz,
      true
    )
    returning id
  ),
  q_ic as (
    insert into public.wrestling_questions (
      event_id, question_text, question_type, options, correct_answer,
      points, sort_order
    )
    select evt.id, 'Intercontinental Championship Match', 'multiple_choice',
      jsonb_build_array('Dominik Mysterio (c)', 'Penta'),
      to_jsonb('Dominik Mysterio (c)'::text), 1, 0
    from evt returning id
  ),
  q_us as (
    insert into public.wrestling_questions (
      event_id, question_text, question_type, options, correct_answer,
      points, sort_order
    )
    select evt.id, 'Fatal 4-Way United States Championship Match',
      'multiple_choice',
      jsonb_build_array(
        'Jacob Fatu (c)', 'LA Knight', 'Damian Priest', 'Drew McIntyre'
      ),
      to_jsonb('Jacob Fatu (c)'::text), 1, 1
    from evt returning id
  ),
  q_mcafee as (
    insert into public.wrestling_questions (
      event_id, question_text, question_type, options, correct_answer,
      points, sort_order
    )
    select evt.id, 'McAfee Show', 'multiple_choice',
      jsonb_build_array('Pat McAfee', 'Gunther'),
      to_jsonb('Gunther'::text), 1, 2
    from evt returning id
  ),
  q_wic as (
    insert into public.wrestling_questions (
      event_id, question_text, question_type, options, correct_answer,
      points, sort_order
    )
    select evt.id, 'Women''s Intercontinental Championship Match',
      'multiple_choice',
      jsonb_build_array('Lyra Valkyria (c)', 'Becky Lynch'),
      to_jsonb('Lyra Valkyria (c)'::text), 1, 3
    from evt returning id
  ),
  q_wwe as (
    insert into public.wrestling_questions (
      event_id, question_text, question_type, options, correct_answer,
      points, sort_order
    )
    select evt.id, 'Undisputed WWE Championship Match', 'multiple_choice',
      jsonb_build_array('John Cena (c)', 'Randy Orton'),
      to_jsonb('John Cena (c)'::text), 1, 4
    from evt returning id
  ),

  s_bobby as (
    insert into public.wrestling_submissions (event_id, user_id, guest_name, submitted_at)
    select evt.id, '884fea80-3644-4342-9222-444cae988539'::uuid, null,
           '2025-05-10 16:41:15-05'::timestamptz from evt
    returning id
  ),
  s_miller as (
    insert into public.wrestling_submissions (event_id, user_id, guest_name, submitted_at)
    select evt.id, null, 'Miller', '2025-05-10 16:42:42-05'::timestamptz from evt
    returning id
  ),
  s_mollie as (
    insert into public.wrestling_submissions (event_id, user_id, guest_name, submitted_at)
    select evt.id, null, 'Mollie', '2025-05-10 16:42:45-05'::timestamptz from evt
    returning id
  ),
  s_bri as (
    insert into public.wrestling_submissions (event_id, user_id, guest_name, submitted_at)
    select evt.id, null, 'Bri Hollis', '2025-05-10 16:46:06-05'::timestamptz from evt
    returning id
  ),
  s_biggrizz as (
    insert into public.wrestling_submissions (event_id, user_id, guest_name, submitted_at)
    select evt.id, null, 'Biggrizz', '2025-05-10 17:00:51-05'::timestamptz from evt
    returning id
  ),
  s_barbz as (
    insert into public.wrestling_submissions (event_id, user_id, guest_name, submitted_at)
    select evt.id, null, 'Badass Barbz', '2025-05-10 17:01:30-05'::timestamptz from evt
    returning id
  ),
  s_kayla as (
    insert into public.wrestling_submissions (event_id, user_id, guest_name, submitted_at)
    select evt.id, null, 'Kayla', '2025-05-10 17:50:43-05'::timestamptz from evt
    returning id
  ),
  s_mike as (
    insert into public.wrestling_submissions (event_id, user_id, guest_name, submitted_at)
    select evt.id, null, 'Mike', '2025-05-10 22:47:42-05'::timestamptz from evt
    returning id
  ),

  -- Answers. points_earned is computed inline here because every
  -- question has a correct answer already set above. Postgres doesn't
  -- guarantee the order between a data-modifying CTE and a dependent
  -- outer UPDATE in the same WITH, so the submission-score rollup
  -- runs as a separate statement below.
  ans as (
    insert into public.wrestling_answers (
      submission_id, question_id, answer_value, is_correct, points_earned
    )
    -- Bobby: Dominik / Fatu / McAfee / Lyra / Cena
    select s_bobby.id, q_ic.id, to_jsonb('Dominik Mysterio (c)'::text), true, 1 from s_bobby, q_ic
    union all select s_bobby.id, q_us.id, to_jsonb('Jacob Fatu (c)'::text), true, 1 from s_bobby, q_us
    union all select s_bobby.id, q_mcafee.id, to_jsonb('Pat McAfee'::text), false, 0 from s_bobby, q_mcafee
    union all select s_bobby.id, q_wic.id, to_jsonb('Lyra Valkyria (c)'::text), true, 1 from s_bobby, q_wic
    union all select s_bobby.id, q_wwe.id, to_jsonb('John Cena (c)'::text), true, 1 from s_bobby, q_wwe
    -- Miller (Gingers R Black): Dominik / Drew / McAfee / Becky / Cena
    union all select s_miller.id, q_ic.id, to_jsonb('Dominik Mysterio (c)'::text), true, 1 from s_miller, q_ic
    union all select s_miller.id, q_us.id, to_jsonb('Drew McIntyre'::text), false, 0 from s_miller, q_us
    union all select s_miller.id, q_mcafee.id, to_jsonb('Pat McAfee'::text), false, 0 from s_miller, q_mcafee
    union all select s_miller.id, q_wic.id, to_jsonb('Becky Lynch'::text), false, 0 from s_miller, q_wic
    union all select s_miller.id, q_wwe.id, to_jsonb('John Cena (c)'::text), true, 1 from s_miller, q_wwe
    -- Mollie: Penta / LA Knight / McAfee / Becky / Orton
    union all select s_mollie.id, q_ic.id, to_jsonb('Penta'::text), false, 0 from s_mollie, q_ic
    union all select s_mollie.id, q_us.id, to_jsonb('LA Knight'::text), false, 0 from s_mollie, q_us
    union all select s_mollie.id, q_mcafee.id, to_jsonb('Pat McAfee'::text), false, 0 from s_mollie, q_mcafee
    union all select s_mollie.id, q_wic.id, to_jsonb('Becky Lynch'::text), false, 0 from s_mollie, q_wic
    union all select s_mollie.id, q_wwe.id, to_jsonb('Randy Orton'::text), false, 0 from s_mollie, q_wwe
    -- Bri Hollis: Dominik / Fatu / Gunther / Lyra / Cena
    union all select s_bri.id, q_ic.id, to_jsonb('Dominik Mysterio (c)'::text), true, 1 from s_bri, q_ic
    union all select s_bri.id, q_us.id, to_jsonb('Jacob Fatu (c)'::text), true, 1 from s_bri, q_us
    union all select s_bri.id, q_mcafee.id, to_jsonb('Gunther'::text), true, 1 from s_bri, q_mcafee
    union all select s_bri.id, q_wic.id, to_jsonb('Lyra Valkyria (c)'::text), true, 1 from s_bri, q_wic
    union all select s_bri.id, q_wwe.id, to_jsonb('John Cena (c)'::text), true, 1 from s_bri, q_wwe
    -- Biggrizz: Dominik / Fatu / Gunther / Lyra / Orton
    union all select s_biggrizz.id, q_ic.id, to_jsonb('Dominik Mysterio (c)'::text), true, 1 from s_biggrizz, q_ic
    union all select s_biggrizz.id, q_us.id, to_jsonb('Jacob Fatu (c)'::text), true, 1 from s_biggrizz, q_us
    union all select s_biggrizz.id, q_mcafee.id, to_jsonb('Gunther'::text), true, 1 from s_biggrizz, q_mcafee
    union all select s_biggrizz.id, q_wic.id, to_jsonb('Lyra Valkyria (c)'::text), true, 1 from s_biggrizz, q_wic
    union all select s_biggrizz.id, q_wwe.id, to_jsonb('Randy Orton'::text), false, 0 from s_biggrizz, q_wwe
    -- Badass Barbz: Penta / LA Knight / McAfee / Becky / Cena
    union all select s_barbz.id, q_ic.id, to_jsonb('Penta'::text), false, 0 from s_barbz, q_ic
    union all select s_barbz.id, q_us.id, to_jsonb('LA Knight'::text), false, 0 from s_barbz, q_us
    union all select s_barbz.id, q_mcafee.id, to_jsonb('Pat McAfee'::text), false, 0 from s_barbz, q_mcafee
    union all select s_barbz.id, q_wic.id, to_jsonb('Becky Lynch'::text), false, 0 from s_barbz, q_wic
    union all select s_barbz.id, q_wwe.id, to_jsonb('John Cena (c)'::text), true, 1 from s_barbz, q_wwe
    -- Kayla (vibes): Dominik / Drew / McAfee / Becky / Orton
    union all select s_kayla.id, q_ic.id, to_jsonb('Dominik Mysterio (c)'::text), true, 1 from s_kayla, q_ic
    union all select s_kayla.id, q_us.id, to_jsonb('Drew McIntyre'::text), false, 0 from s_kayla, q_us
    union all select s_kayla.id, q_mcafee.id, to_jsonb('Pat McAfee'::text), false, 0 from s_kayla, q_mcafee
    union all select s_kayla.id, q_wic.id, to_jsonb('Becky Lynch'::text), false, 0 from s_kayla, q_wic
    union all select s_kayla.id, q_wwe.id, to_jsonb('Randy Orton'::text), false, 0 from s_kayla, q_wwe
    -- Mike: Penta / LA Knight / McAfee / Becky / Cena
    union all select s_mike.id, q_ic.id, to_jsonb('Penta'::text), false, 0 from s_mike, q_ic
    union all select s_mike.id, q_us.id, to_jsonb('LA Knight'::text), false, 0 from s_mike, q_us
    union all select s_mike.id, q_mcafee.id, to_jsonb('Pat McAfee'::text), false, 0 from s_mike, q_mcafee
    union all select s_mike.id, q_wic.id, to_jsonb('Becky Lynch'::text), false, 0 from s_mike, q_wic
    union all select s_mike.id, q_wwe.id, to_jsonb('John Cena (c)'::text), true, 1 from s_mike, q_wwe
    returning submission_id
  )
select count(*) from ans;

update public.wrestling_submissions s
   set score = sub.score, max_score = 5
  from (
    select a.submission_id, sum(a.points_earned) as score
    from public.wrestling_answers a
    join public.wrestling_submissions ss on ss.id = a.submission_id
    join public.wrestling_events e on e.id = ss.event_id
    where e.slug = 'backlash-2025'
    group by a.submission_id
  ) sub
 where s.id = sub.submission_id;

commit;
