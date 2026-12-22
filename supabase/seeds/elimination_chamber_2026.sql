-- Backfill: Elimination Chamber 2026 Google-Form submissions.
-- Idempotent on title: deletes the event (and cascades into questions,
-- submissions, answers) before re-inserting, so re-running just resets
-- the import.

begin;

delete from public.wrestling_events
where title = 'Elimination Chamber 2026';

with
  evt as (
    insert into public.wrestling_events (
      title, slug, description, event_date, lock_at, is_graded
    )
    values (
      'Elimination Chamber 2026',
      'elimination-chamber-2026',
      'The next stretch of road to WrestleMania is paved with unforgiving steel at the Elimination Chamber on Saturday, Feb. 28. This year the Premium Live Event will take place in Chicago.',
      '2026-02-28 20:00:00-06'::timestamptz,  -- show time (Chicago, CT)
      '2026-02-28 20:00:00-06'::timestamptz,  -- submissions were due at show start
      false
    )
    returning id
  ),
  q_wic as (
    insert into public.wrestling_questions (
      event_id, question_text, question_type, options, points, sort_order
    )
    select
      evt.id,
      'Women''s Intercontinental Championship',
      'multiple_choice',
      jsonb_build_array('Becky Lynch (c)', 'AJ Lee'),
      1, 0
    from evt
    returning id, event_id
  ),
  q_wwe as (
    insert into public.wrestling_questions (
      event_id, question_text, question_type, options, points, sort_order
    )
    select
      evt.id,
      'WWE World Heavyweight Championship',
      'multiple_choice',
      jsonb_build_array('CM Punk (c)', 'Finn Bálor'),
      1, 1
    from evt
    returning id, event_id
  ),
  q_wchamber as (
    insert into public.wrestling_questions (
      event_id, question_text, question_type, options, points, sort_order
    )
    select
      evt.id,
      'Women''s Elimination Chamber',
      'multiple_choice',
      jsonb_build_array(
        'Tiffany Stratton', 'Rhea Ripley', 'Alexa Bliss',
        'Asuka', 'Kiana James', 'Raquel Rodriguez'
      ),
      1, 2
    from evt
    returning id, event_id
  ),
  q_mchamber as (
    insert into public.wrestling_questions (
      event_id, question_text, question_type, options, points, sort_order
    )
    select
      evt.id,
      'Men''s Elimination Chamber',
      'multiple_choice',
      jsonb_build_array(
        'Randy Orton', 'LA Knight', 'Cody Rhodes',
        'Je''Von Evans', 'Trick Williams', 'Jey Uso'
      ),
      1, 3
    from evt
    returning id, event_id
  ),

  -- Submissions. Bobby maps to the existing Svidnet account; the rest
  -- are guest rows awaiting an admin remap when those users sign up.
  s_mollie as (
    insert into public.wrestling_submissions (
      event_id, user_id, guest_name, submitted_at
    )
    select evt.id, null, 'Mollie', '2026-02-27 11:12:36-06'::timestamptz from evt
    returning id
  ),
  s_grizz as (
    insert into public.wrestling_submissions (
      event_id, user_id, guest_name, submitted_at
    )
    select evt.id, null, 'Grizz', '2026-02-27 11:16:29-06'::timestamptz from evt
    returning id
  ),
  s_bri as (
    insert into public.wrestling_submissions (
      event_id, user_id, guest_name, submitted_at
    )
    select evt.id, null, 'Bri Hollis', '2026-02-27 11:27:26-06'::timestamptz from evt
    returning id
  ),
  s_daddy as (
    insert into public.wrestling_submissions (
      event_id, user_id, guest_name, submitted_at
    )
    select evt.id, null, 'Daddy Miller', '2026-02-27 11:33:03-06'::timestamptz from evt
    returning id
  ),
  s_bobby as (
    insert into public.wrestling_submissions (
      event_id, user_id, guest_name, submitted_at
    )
    select
      evt.id,
      '884fea80-3644-4342-9222-444cae988539'::uuid,  -- Bobby Svid
      null,
      '2026-02-28 09:11:16-06'::timestamptz
    from evt
    returning id
  )

insert into public.wrestling_answers (submission_id, question_id, answer_value)
-- Mollie: AJ Lee / CM Punk (c) / Alexa Bliss / Randy Orton
select s_mollie.id, q_wic.id,     to_jsonb('AJ Lee'::text)       from s_mollie, q_wic
union all select s_mollie.id, q_wwe.id,     to_jsonb('CM Punk (c)'::text)  from s_mollie, q_wwe
union all select s_mollie.id, q_wchamber.id, to_jsonb('Alexa Bliss'::text) from s_mollie, q_wchamber
union all select s_mollie.id, q_mchamber.id, to_jsonb('Randy Orton'::text) from s_mollie, q_mchamber
-- Grizz: AJ Lee / CM Punk (c) / Tiffany Stratton / Randy Orton
union all select s_grizz.id, q_wic.id,     to_jsonb('AJ Lee'::text)           from s_grizz, q_wic
union all select s_grizz.id, q_wwe.id,     to_jsonb('CM Punk (c)'::text)      from s_grizz, q_wwe
union all select s_grizz.id, q_wchamber.id, to_jsonb('Tiffany Stratton'::text) from s_grizz, q_wchamber
union all select s_grizz.id, q_mchamber.id, to_jsonb('Randy Orton'::text)      from s_grizz, q_mchamber
-- Bri Hollis: AJ Lee / CM Punk (c) / Alexa Bliss / LA Knight
union all select s_bri.id, q_wic.id,     to_jsonb('AJ Lee'::text)       from s_bri, q_wic
union all select s_bri.id, q_wwe.id,     to_jsonb('CM Punk (c)'::text)  from s_bri, q_wwe
union all select s_bri.id, q_wchamber.id, to_jsonb('Alexa Bliss'::text) from s_bri, q_wchamber
union all select s_bri.id, q_mchamber.id, to_jsonb('LA Knight'::text)   from s_bri, q_mchamber
-- Daddy Miller: AJ Lee / Finn Bálor / Rhea Ripley / Je'Von Evans
union all select s_daddy.id, q_wic.id,     to_jsonb('AJ Lee'::text)     from s_daddy, q_wic
union all select s_daddy.id, q_wwe.id,     to_jsonb('Finn Bálor'::text) from s_daddy, q_wwe
union all select s_daddy.id, q_wchamber.id, to_jsonb('Rhea Ripley'::text) from s_daddy, q_wchamber
union all select s_daddy.id, q_mchamber.id, to_jsonb('Je''Von Evans'::text) from s_daddy, q_mchamber
-- Bobby: AJ Lee / CM Punk (c) / Tiffany Stratton / LA Knight
union all select s_bobby.id, q_wic.id,     to_jsonb('AJ Lee'::text)           from s_bobby, q_wic
union all select s_bobby.id, q_wwe.id,     to_jsonb('CM Punk (c)'::text)      from s_bobby, q_wwe
union all select s_bobby.id, q_wchamber.id, to_jsonb('Tiffany Stratton'::text) from s_bobby, q_wchamber
union all select s_bobby.id, q_mchamber.id, to_jsonb('LA Knight'::text)       from s_bobby, q_mchamber;

commit;
