-- Backfill: Royal Rumble 2026 Google-Form submissions. Idempotent on
-- title: deletes the event (and cascades everything beneath) before
-- re-inserting, so re-running just resets the import.

begin;

delete from public.wrestling_events
where title = 'Royal Rumble 2026';

with
  evt as (
    insert into public.wrestling_events (
      title, slug, description, event_date, lock_at, is_graded
    )
    values (
      'Royal Rumble 2026',
      'royal-rumble-2026',
      'Lets Get It',
      '2026-01-31 20:00:00-06'::timestamptz,  -- Royal Rumble was 1/31/2026
      '2026-01-31 20:00:00-06'::timestamptz,
      false
    )
    returning id
  ),
  q_wwe as (
    insert into public.wrestling_questions (
      event_id, question_text, question_type, options, points, sort_order
    )
    select
      evt.id,
      'WWE Championship',
      'multiple_choice',
      jsonb_build_array('Drew McIntyre (C)', 'Sami Zayn'),
      1, 0
    from evt
    returning id, event_id
  ),
  q_styles as (
    insert into public.wrestling_questions (
      event_id, question_text, question_type, options, points, sort_order
    )
    select
      evt.id,
      'Styles Retirement Match (If He Loses)',
      'multiple_choice',
      jsonb_build_array('Gunther (Career Killer)', 'AJ Styles'),
      1, 1
    from evt
    returning id, event_id
  ),
  q_mspot as (
    insert into public.wrestling_questions (
      event_id, question_text, question_type, options, points, sort_order
    )
    select
      evt.id,
      'Pick A Spot for The Men''s Royal Rumble to Win',
      'short_answer',
      null,
      1, 2
    from evt
    returning id, event_id
  ),
  q_wspot as (
    insert into public.wrestling_questions (
      event_id, question_text, question_type, options, points, sort_order
    )
    select
      evt.id,
      'Pick A Spot for The Woman''s Royal Rumble to Win',
      'short_answer',
      null,
      1, 3
    from evt
    returning id, event_id
  ),
  q_wrumble as (
    insert into public.wrestling_questions (
      event_id, question_text, question_type, options, points, sort_order
    )
    select
      evt.id,
      'Woman''s Royal Rumble',
      'multiple_choice',
      -- "Other" write-ins are preserved in the submitted answer_value;
      -- the options list is just the preset buttons on the form.
      jsonb_build_array(
        'Iyo Sky', 'Rhea Ripley', 'Alexa Bliss', 'Bayley',
        'Becky Lynch', 'Liv Morgan', 'Lyra Valkyria', 'Nia Jax'
      ),
      1, 4
    from evt
    returning id, event_id
  ),
  q_mrumble as (
    insert into public.wrestling_questions (
      event_id, question_text, question_type, options, points, sort_order
    )
    select
      evt.id,
      'Men''s Royal Rumble Winner',
      'multiple_choice',
      jsonb_build_array(
        'Roman Reigns', 'Cody Rhodes', 'Jacob Fatu', 'Jey Uso',
        'Bronn Breaker', 'Logal Paul', 'Pat McAfee'
      ),
      1, 5
    from evt
    returning id, event_id
  ),

  -- One CTE per submitter. Bobby → account; everyone else is a guest
  -- row tagged by the exact name they used on the Google Form (with
  -- trailing-space trims) so an admin can later remap them 1:1.
  s_miller as (
    insert into public.wrestling_submissions (event_id, user_id, guest_name, submitted_at)
    select evt.id, null, 'Miller', '2026-01-28 10:25:15-06'::timestamptz from evt
    returning id
  ),
  s_bri as (
    insert into public.wrestling_submissions (event_id, user_id, guest_name, submitted_at)
    select evt.id, null, 'bri', '2026-01-28 10:27:53-06'::timestamptz from evt
    returning id
  ),
  s_grizz as (
    insert into public.wrestling_submissions (event_id, user_id, guest_name, submitted_at)
    select evt.id, null, 'Grizz', '2026-01-28 10:34:13-06'::timestamptz from evt
    returning id
  ),
  s_bobby as (
    insert into public.wrestling_submissions (event_id, user_id, guest_name, submitted_at)
    select evt.id, '884fea80-3644-4342-9222-444cae988539'::uuid, null,
           '2026-01-28 10:54:01-06'::timestamptz
    from evt
    returning id
  ),
  s_sarah as (
    insert into public.wrestling_submissions (event_id, user_id, guest_name, submitted_at)
    select evt.id, null, 'Sarah', '2026-01-28 10:58:50-06'::timestamptz from evt
    returning id
  ),
  s_teddy as (
    insert into public.wrestling_submissions (event_id, user_id, guest_name, submitted_at)
    select evt.id, null, 'Teddy', '2026-01-28 16:46:47-06'::timestamptz from evt
    returning id
  ),
  s_kayla as (
    insert into public.wrestling_submissions (event_id, user_id, guest_name, submitted_at)
    select evt.id, null, 'INTRODUCING Kaylaaaaaaa McKnittin',
           '2026-01-30 12:20:20-06'::timestamptz
    from evt
    returning id
  ),
  s_jason as (
    insert into public.wrestling_submissions (event_id, user_id, guest_name, submitted_at)
    select evt.id, null, 'Jason Torrance',
           '2026-01-30 14:18:39-06'::timestamptz
    from evt
    returning id
  ),
  s_jess as (
    insert into public.wrestling_submissions (event_id, user_id, guest_name, submitted_at)
    select evt.id, null, 'Jess', '2026-01-30 16:47:12-06'::timestamptz from evt
    returning id
  ),
  s_caitlin as (
    insert into public.wrestling_submissions (event_id, user_id, guest_name, submitted_at)
    select evt.id, null, 'Caitlin', '2026-01-30 21:01:00-06'::timestamptz from evt
    returning id
  ),
  s_danny as (
    insert into public.wrestling_submissions (event_id, user_id, guest_name, submitted_at)
    select evt.id, null, 'Danny', '2026-01-30 21:02:39-06'::timestamptz from evt
    returning id
  ),
  s_brian as (
    insert into public.wrestling_submissions (event_id, user_id, guest_name, submitted_at)
    select evt.id, null, 'Brian', '2026-01-31 15:23:43-06'::timestamptz from evt
    returning id
  )

-- Answers. Short-answer spot picks are stored as strings so the UI's
-- short_answer handling renders them unchanged.
insert into public.wrestling_answers (submission_id, question_id, answer_value)
-- Miller: Sami Zayn / AJ Styles / 13 / 5 / Jordynne Grace / Logal Paul
select s_miller.id, q_wwe.id,     to_jsonb('Sami Zayn'::text)      from s_miller, q_wwe
union all select s_miller.id, q_styles.id,  to_jsonb('AJ Styles'::text)      from s_miller, q_styles
union all select s_miller.id, q_mspot.id,   to_jsonb('13'::text)             from s_miller, q_mspot
union all select s_miller.id, q_wspot.id,   to_jsonb('5'::text)              from s_miller, q_wspot
union all select s_miller.id, q_wrumble.id, to_jsonb('Jordynne Grace'::text) from s_miller, q_wrumble
union all select s_miller.id, q_mrumble.id, to_jsonb('Logal Paul'::text)     from s_miller, q_mrumble
-- bri: Drew McIntyre (C) / AJ Styles / 15 / 10 / Bayley / Finn Balor
union all select s_bri.id, q_wwe.id,     to_jsonb('Drew McIntyre (C)'::text) from s_bri, q_wwe
union all select s_bri.id, q_styles.id,  to_jsonb('AJ Styles'::text)         from s_bri, q_styles
union all select s_bri.id, q_mspot.id,   to_jsonb('15'::text)                from s_bri, q_mspot
union all select s_bri.id, q_wspot.id,   to_jsonb('10'::text)                from s_bri, q_wspot
union all select s_bri.id, q_wrumble.id, to_jsonb('Bayley'::text)            from s_bri, q_wrumble
union all select s_bri.id, q_mrumble.id, to_jsonb('Finn Balor'::text)        from s_bri, q_mrumble
-- Grizz: Drew / Gunther / 14 / 7 / Rhea Ripley / Jacob Fatu
union all select s_grizz.id, q_wwe.id,     to_jsonb('Drew McIntyre (C)'::text)       from s_grizz, q_wwe
union all select s_grizz.id, q_styles.id,  to_jsonb('Gunther (Career Killer)'::text) from s_grizz, q_styles
union all select s_grizz.id, q_mspot.id,   to_jsonb('14'::text)                      from s_grizz, q_mspot
union all select s_grizz.id, q_wspot.id,   to_jsonb('7'::text)                       from s_grizz, q_wspot
union all select s_grizz.id, q_wrumble.id, to_jsonb('Rhea Ripley'::text)             from s_grizz, q_wrumble
union all select s_grizz.id, q_mrumble.id, to_jsonb('Jacob Fatu'::text)              from s_grizz, q_mrumble
-- Bobby: Drew / AJ Styles / 30 / 2 / Liv Morgan / Chris Jericho (write-in)
union all select s_bobby.id, q_wwe.id,     to_jsonb('Drew McIntyre (C)'::text) from s_bobby, q_wwe
union all select s_bobby.id, q_styles.id,  to_jsonb('AJ Styles'::text)         from s_bobby, q_styles
union all select s_bobby.id, q_mspot.id,   to_jsonb('30'::text)                from s_bobby, q_mspot
union all select s_bobby.id, q_wspot.id,   to_jsonb('2'::text)                 from s_bobby, q_wspot
union all select s_bobby.id, q_wrumble.id, to_jsonb('Liv Morgan'::text)        from s_bobby, q_wrumble
union all select s_bobby.id, q_mrumble.id, to_jsonb('Chris Jericho'::text)     from s_bobby, q_mrumble
-- Sarah: Drew / AJ Styles / 9 / 5 / Liv Morgan / Jacob Fatu
union all select s_sarah.id, q_wwe.id,     to_jsonb('Drew McIntyre (C)'::text) from s_sarah, q_wwe
union all select s_sarah.id, q_styles.id,  to_jsonb('AJ Styles'::text)         from s_sarah, q_styles
union all select s_sarah.id, q_mspot.id,   to_jsonb('9'::text)                 from s_sarah, q_mspot
union all select s_sarah.id, q_wspot.id,   to_jsonb('5'::text)                 from s_sarah, q_wspot
union all select s_sarah.id, q_wrumble.id, to_jsonb('Liv Morgan'::text)        from s_sarah, q_wrumble
union all select s_sarah.id, q_mrumble.id, to_jsonb('Jacob Fatu'::text)        from s_sarah, q_mrumble
-- Teddy: Drew / AJ Styles / 11 / 25 / Liv Morgan / Cody Rhodes
union all select s_teddy.id, q_wwe.id,     to_jsonb('Drew McIntyre (C)'::text) from s_teddy, q_wwe
union all select s_teddy.id, q_styles.id,  to_jsonb('AJ Styles'::text)         from s_teddy, q_styles
union all select s_teddy.id, q_mspot.id,   to_jsonb('11'::text)                from s_teddy, q_mspot
union all select s_teddy.id, q_wspot.id,   to_jsonb('25'::text)                from s_teddy, q_wspot
union all select s_teddy.id, q_wrumble.id, to_jsonb('Liv Morgan'::text)        from s_teddy, q_wrumble
union all select s_teddy.id, q_mrumble.id, to_jsonb('Cody Rhodes'::text)       from s_teddy, q_mrumble
-- Kayla: Drew / Gunther / 27 / 23 / Liv Morgan / Pat McAfee
union all select s_kayla.id, q_wwe.id,     to_jsonb('Drew McIntyre (C)'::text)       from s_kayla, q_wwe
union all select s_kayla.id, q_styles.id,  to_jsonb('Gunther (Career Killer)'::text) from s_kayla, q_styles
union all select s_kayla.id, q_mspot.id,   to_jsonb('27'::text)                      from s_kayla, q_mspot
union all select s_kayla.id, q_wspot.id,   to_jsonb('23'::text)                      from s_kayla, q_wspot
union all select s_kayla.id, q_wrumble.id, to_jsonb('Liv Morgan'::text)              from s_kayla, q_wrumble
union all select s_kayla.id, q_mrumble.id, to_jsonb('Pat McAfee'::text)              from s_kayla, q_mrumble
-- Jason Torrance: Drew / Gunther / 14 / 25 / Liv Morgan / Roman Reigns
union all select s_jason.id, q_wwe.id,     to_jsonb('Drew McIntyre (C)'::text)       from s_jason, q_wwe
union all select s_jason.id, q_styles.id,  to_jsonb('Gunther (Career Killer)'::text) from s_jason, q_styles
union all select s_jason.id, q_mspot.id,   to_jsonb('14'::text)                      from s_jason, q_mspot
union all select s_jason.id, q_wspot.id,   to_jsonb('25'::text)                      from s_jason, q_wspot
union all select s_jason.id, q_wrumble.id, to_jsonb('Liv Morgan'::text)              from s_jason, q_wrumble
union all select s_jason.id, q_mrumble.id, to_jsonb('Roman Reigns'::text)            from s_jason, q_mrumble
-- Jess: Drew / AJ Styles / 11 / 6 / Liv Morgan / Roman Reigns
union all select s_jess.id, q_wwe.id,     to_jsonb('Drew McIntyre (C)'::text) from s_jess, q_wwe
union all select s_jess.id, q_styles.id,  to_jsonb('AJ Styles'::text)         from s_jess, q_styles
union all select s_jess.id, q_mspot.id,   to_jsonb('11'::text)                from s_jess, q_mspot
union all select s_jess.id, q_wspot.id,   to_jsonb('6'::text)                 from s_jess, q_wspot
union all select s_jess.id, q_wrumble.id, to_jsonb('Liv Morgan'::text)        from s_jess, q_wrumble
union all select s_jess.id, q_mrumble.id, to_jsonb('Roman Reigns'::text)      from s_jess, q_mrumble
-- Caitlin: Sami Zayn / AJ Styles / 11 / 11 / Lyra Valkyria / Jacob Fatu
union all select s_caitlin.id, q_wwe.id,     to_jsonb('Sami Zayn'::text)      from s_caitlin, q_wwe
union all select s_caitlin.id, q_styles.id,  to_jsonb('AJ Styles'::text)      from s_caitlin, q_styles
union all select s_caitlin.id, q_mspot.id,   to_jsonb('11'::text)             from s_caitlin, q_mspot
union all select s_caitlin.id, q_wspot.id,   to_jsonb('11'::text)             from s_caitlin, q_wspot
union all select s_caitlin.id, q_wrumble.id, to_jsonb('Lyra Valkyria'::text)  from s_caitlin, q_wrumble
union all select s_caitlin.id, q_mrumble.id, to_jsonb('Jacob Fatu'::text)     from s_caitlin, q_mrumble
-- Danny: Drew / AJ Styles / 17 / 27 / Becky Lynch / Logal Paul
union all select s_danny.id, q_wwe.id,     to_jsonb('Drew McIntyre (C)'::text) from s_danny, q_wwe
union all select s_danny.id, q_styles.id,  to_jsonb('AJ Styles'::text)         from s_danny, q_styles
union all select s_danny.id, q_mspot.id,   to_jsonb('17'::text)                from s_danny, q_mspot
union all select s_danny.id, q_wspot.id,   to_jsonb('27'::text)                from s_danny, q_wspot
union all select s_danny.id, q_wrumble.id, to_jsonb('Becky Lynch'::text)       from s_danny, q_wrumble
union all select s_danny.id, q_mrumble.id, to_jsonb('Logal Paul'::text)        from s_danny, q_mrumble
-- Brian: Drew / Gunther / 20 / 1 / Rhea Ripley / Roman Reigns
union all select s_brian.id, q_wwe.id,     to_jsonb('Drew McIntyre (C)'::text)       from s_brian, q_wwe
union all select s_brian.id, q_styles.id,  to_jsonb('Gunther (Career Killer)'::text) from s_brian, q_styles
union all select s_brian.id, q_mspot.id,   to_jsonb('20'::text)                      from s_brian, q_mspot
union all select s_brian.id, q_wspot.id,   to_jsonb('1'::text)                       from s_brian, q_wspot
union all select s_brian.id, q_wrumble.id, to_jsonb('Rhea Ripley'::text)             from s_brian, q_wrumble
union all select s_brian.id, q_mrumble.id, to_jsonb('Roman Reigns'::text)            from s_brian, q_mrumble;

commit;
