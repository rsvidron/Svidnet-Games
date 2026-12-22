-- Backfill: WrestleMania 2026 Google-Form submissions. 6 submitters,
-- 13 questions across Night 1 (7) and Night 2 (6). Idempotent on title.

begin;

delete from public.wrestling_events
where title = 'WrestleMania 2026';

with
  evt as (
    insert into public.wrestling_events (
      title, slug, description, event_date, lock_at, is_graded
    )
    values (
      'WrestleMania 2026',
      'wrestlemania-2026',
      'The Show of Shows — two nights at WrestleMania 42.',
      '2026-04-18 20:00:00-04'::timestamptz,  -- Night 1
      '2026-04-18 20:00:00-04'::timestamptz,
      false
    )
    returning id
  ),

  -- Night 1
  q_vision as (
    insert into public.wrestling_questions (
      event_id, question_text, question_type, options, points, sort_order
    )
    select evt.id, 'Vision Tag Match', 'multiple_choice',
      jsonb_build_array(
        'Logan Paul, Austin Theory & IShowSpeed',
        'The Usos & LA Knight'
      ), 1, 0
    from evt returning id
  ),
  q_unsanct as (
    insert into public.wrestling_questions (
      event_id, question_text, question_type, options, points, sort_order
    )
    select evt.id, 'Unsanctioned Match', 'multiple_choice',
      jsonb_build_array('Jacob Fatu', 'Drew McIntyre'),
      1, 1
    from evt returning id
  ),
  q_wwc as (
    insert into public.wrestling_questions (
      event_id, question_text, question_type, options, points, sort_order
    )
    select evt.id, 'Women''s World Championship', 'multiple_choice',
      jsonb_build_array('Stephanie Vaquer (c)', 'Liv Morgan'),
      1, 2
    from evt returning id
  ),
  q_wic as (
    insert into public.wrestling_questions (
      event_id, question_text, question_type, options, points, sort_order
    )
    select evt.id, 'Women''s Intercontinental Championship', 'multiple_choice',
      jsonb_build_array('AJ Lee (c)', 'Becky Lynch'),
      1, 3
    from evt returning id
  ),
  q_wtag as (
    insert into public.wrestling_questions (
      event_id, question_text, question_type, options, points, sort_order
    )
    select evt.id, 'Women''s Tag Team Championship', 'multiple_choice',
      jsonb_build_array(
        'Nia Jax & Lash Legend (c)',
        'Charlotte Flair & Alexa Bliss',
        'Bayley & Lyra Valkyria',
        'Nikki & Brie Bella'
      ), 1, 4
    from evt returning id
  ),
  q_bron as (
    insert into public.wrestling_questions (
      event_id, question_text, question_type, options, points, sort_order
    )
    select evt.id, 'Return on Bron Breaker', 'multiple_choice',
      jsonb_build_array('Seth Rollins', 'Gunther'),
      1, 5
    from evt returning id
  ),
  q_wwe as (
    insert into public.wrestling_questions (
      event_id, question_text, question_type, options, points, sort_order
    )
    select evt.id, 'Undisputed WWE Championship', 'multiple_choice',
      jsonb_build_array('Cody Rhodes (c)', 'Randy Orton'),
      1, 6
    from evt returning id
  ),

  -- Night 2
  q_opener as (
    insert into public.wrestling_questions (
      event_id, question_text, question_type, options, points, sort_order
    )
    select evt.id, 'Night 2 Opener', 'multiple_choice',
      jsonb_build_array('Oba Femi', 'Brock Lesnar'),
      1, 7
    from evt returning id
  ),
  q_ic as (
    insert into public.wrestling_questions (
      event_id, question_text, question_type, options, points, sort_order
    )
    select evt.id, 'Intercontinental Championship - Ladder Match', 'multiple_choice',
      jsonb_build_array(
        'Penta (c)', 'Je''Von Evans', 'Dragon Lee',
        'JD McDonagh', 'Rusev', 'Rey Mysterio'
      ), 1, 8
    from evt returning id
  ),
  q_wwomen as (
    insert into public.wrestling_questions (
      event_id, question_text, question_type, options, points, sort_order
    )
    select evt.id, 'WWE Women''s Championship', 'multiple_choice',
      jsonb_build_array('Jade Cargill (c)', 'Rhea Ripley'),
      1, 9
    from evt returning id
  ),
  q_us as (
    insert into public.wrestling_questions (
      event_id, question_text, question_type, options, points, sort_order
    )
    select evt.id, 'United States Championship', 'multiple_choice',
      jsonb_build_array('Sami Zayn (c)', 'Trick Williams'),
      1, 10
    from evt returning id
  ),
  q_demon as (
    insert into public.wrestling_questions (
      event_id, question_text, question_type, options, points, sort_order
    )
    select evt.id, 'Demon Returns', 'multiple_choice',
      jsonb_build_array('Finn Balor', 'Dominik Mysterio'),
      1, 11
    from evt returning id
  ),
  q_whc as (
    insert into public.wrestling_questions (
      event_id, question_text, question_type, options, points, sort_order
    )
    select evt.id, 'World Heavyweight Championship', 'multiple_choice',
      jsonb_build_array('CM Punk (c)', 'Roman Reigns'),
      1, 12
    from evt returning id
  ),

  -- Submitters. Bobby → account; everyone else is a guest row.
  -- "Kayla" matches the name they used this time around (RR2026 had
  -- the longer "INTRODUCING Kaylaaaaaaa McKnittin"); kept separate
  -- so an admin can decide the remap.
  s_grizz as (
    insert into public.wrestling_submissions (event_id, user_id, guest_name, submitted_at)
    select evt.id, null, 'Grizz', '2026-04-17 14:25:00-05'::timestamptz from evt
    returning id
  ),
  s_mollie as (
    insert into public.wrestling_submissions (event_id, user_id, guest_name, submitted_at)
    select evt.id, null, 'Mollie', '2026-04-17 14:25:35-05'::timestamptz from evt
    returning id
  ),
  s_miller as (
    insert into public.wrestling_submissions (event_id, user_id, guest_name, submitted_at)
    select evt.id, null, 'Miller', '2026-04-17 14:26:02-05'::timestamptz from evt
    returning id
  ),
  s_bri as (
    insert into public.wrestling_submissions (event_id, user_id, guest_name, submitted_at)
    select evt.id, null, 'bri', '2026-04-17 14:28:21-05'::timestamptz from evt
    returning id
  ),
  s_bobby as (
    insert into public.wrestling_submissions (event_id, user_id, guest_name, submitted_at)
    select evt.id, '884fea80-3644-4342-9222-444cae988539'::uuid, null,
           '2026-04-18 07:31:06-05'::timestamptz from evt
    returning id
  ),
  s_kayla as (
    insert into public.wrestling_submissions (event_id, user_id, guest_name, submitted_at)
    select evt.id, null, 'Kayla', '2026-04-18 15:43:49-05'::timestamptz from evt
    returning id
  )

insert into public.wrestling_answers (submission_id, question_id, answer_value)
-- Grizz: Usos & LA Knight / Jacob Fatu / Vaquer / AJ Lee / Charlotte & Alexa /
--        Gunther / Randy Orton | Oba / Penta / Rhea / Sami / Finn / Roman
select s_grizz.id, q_vision.id,  to_jsonb('The Usos & LA Knight'::text)         from s_grizz, q_vision
union all select s_grizz.id, q_unsanct.id, to_jsonb('Jacob Fatu'::text)             from s_grizz, q_unsanct
union all select s_grizz.id, q_wwc.id,     to_jsonb('Stephanie Vaquer (c)'::text)   from s_grizz, q_wwc
union all select s_grizz.id, q_wic.id,     to_jsonb('AJ Lee (c)'::text)             from s_grizz, q_wic
union all select s_grizz.id, q_wtag.id,    to_jsonb('Charlotte Flair & Alexa Bliss'::text) from s_grizz, q_wtag
union all select s_grizz.id, q_bron.id,    to_jsonb('Gunther'::text)                from s_grizz, q_bron
union all select s_grizz.id, q_wwe.id,     to_jsonb('Randy Orton'::text)            from s_grizz, q_wwe
union all select s_grizz.id, q_opener.id,  to_jsonb('Oba Femi'::text)               from s_grizz, q_opener
union all select s_grizz.id, q_ic.id,      to_jsonb('Penta (c)'::text)              from s_grizz, q_ic
union all select s_grizz.id, q_wwomen.id,  to_jsonb('Rhea Ripley'::text)            from s_grizz, q_wwomen
union all select s_grizz.id, q_us.id,      to_jsonb('Sami Zayn (c)'::text)          from s_grizz, q_us
union all select s_grizz.id, q_demon.id,   to_jsonb('Finn Balor'::text)             from s_grizz, q_demon
union all select s_grizz.id, q_whc.id,     to_jsonb('Roman Reigns'::text)           from s_grizz, q_whc
-- Mollie
union all select s_mollie.id, q_vision.id,  to_jsonb('The Usos & LA Knight'::text)         from s_mollie, q_vision
union all select s_mollie.id, q_unsanct.id, to_jsonb('Drew McIntyre'::text)                from s_mollie, q_unsanct
union all select s_mollie.id, q_wwc.id,     to_jsonb('Stephanie Vaquer (c)'::text)         from s_mollie, q_wwc
union all select s_mollie.id, q_wic.id,     to_jsonb('AJ Lee (c)'::text)                   from s_mollie, q_wic
union all select s_mollie.id, q_wtag.id,    to_jsonb('Bayley & Lyra Valkyria'::text)       from s_mollie, q_wtag
union all select s_mollie.id, q_bron.id,    to_jsonb('Seth Rollins'::text)                 from s_mollie, q_bron
union all select s_mollie.id, q_wwe.id,     to_jsonb('Cody Rhodes (c)'::text)              from s_mollie, q_wwe
union all select s_mollie.id, q_opener.id,  to_jsonb('Oba Femi'::text)                     from s_mollie, q_opener
union all select s_mollie.id, q_ic.id,      to_jsonb('Penta (c)'::text)                    from s_mollie, q_ic
union all select s_mollie.id, q_wwomen.id,  to_jsonb('Rhea Ripley'::text)                  from s_mollie, q_wwomen
union all select s_mollie.id, q_us.id,      to_jsonb('Sami Zayn (c)'::text)                from s_mollie, q_us
union all select s_mollie.id, q_demon.id,   to_jsonb('Finn Balor'::text)                   from s_mollie, q_demon
union all select s_mollie.id, q_whc.id,     to_jsonb('CM Punk (c)'::text)                  from s_mollie, q_whc
-- Miller
union all select s_miller.id, q_vision.id,  to_jsonb('Logan Paul, Austin Theory & IShowSpeed'::text) from s_miller, q_vision
union all select s_miller.id, q_unsanct.id, to_jsonb('Jacob Fatu'::text)                   from s_miller, q_unsanct
union all select s_miller.id, q_wwc.id,     to_jsonb('Liv Morgan'::text)                   from s_miller, q_wwc
union all select s_miller.id, q_wic.id,     to_jsonb('Becky Lynch'::text)                  from s_miller, q_wic
union all select s_miller.id, q_wtag.id,    to_jsonb('Charlotte Flair & Alexa Bliss'::text) from s_miller, q_wtag
union all select s_miller.id, q_bron.id,    to_jsonb('Seth Rollins'::text)                 from s_miller, q_bron
union all select s_miller.id, q_wwe.id,     to_jsonb('Cody Rhodes (c)'::text)              from s_miller, q_wwe
union all select s_miller.id, q_opener.id,  to_jsonb('Oba Femi'::text)                     from s_miller, q_opener
union all select s_miller.id, q_ic.id,      to_jsonb('Je''Von Evans'::text)                from s_miller, q_ic
union all select s_miller.id, q_wwomen.id,  to_jsonb('Rhea Ripley'::text)                  from s_miller, q_wwomen
union all select s_miller.id, q_us.id,      to_jsonb('Trick Williams'::text)               from s_miller, q_us
union all select s_miller.id, q_demon.id,   to_jsonb('Finn Balor'::text)                   from s_miller, q_demon
union all select s_miller.id, q_whc.id,     to_jsonb('Roman Reigns'::text)                 from s_miller, q_whc
-- bri
union all select s_bri.id, q_vision.id,  to_jsonb('The Usos & LA Knight'::text)         from s_bri, q_vision
union all select s_bri.id, q_unsanct.id, to_jsonb('Jacob Fatu'::text)                   from s_bri, q_unsanct
union all select s_bri.id, q_wwc.id,     to_jsonb('Stephanie Vaquer (c)'::text)         from s_bri, q_wwc
union all select s_bri.id, q_wic.id,     to_jsonb('AJ Lee (c)'::text)                   from s_bri, q_wic
union all select s_bri.id, q_wtag.id,    to_jsonb('Nia Jax & Lash Legend (c)'::text)    from s_bri, q_wtag
union all select s_bri.id, q_bron.id,    to_jsonb('Seth Rollins'::text)                 from s_bri, q_bron
union all select s_bri.id, q_wwe.id,     to_jsonb('Cody Rhodes (c)'::text)              from s_bri, q_wwe
union all select s_bri.id, q_opener.id,  to_jsonb('Oba Femi'::text)                     from s_bri, q_opener
union all select s_bri.id, q_ic.id,      to_jsonb('Je''Von Evans'::text)                from s_bri, q_ic
union all select s_bri.id, q_wwomen.id,  to_jsonb('Rhea Ripley'::text)                  from s_bri, q_wwomen
union all select s_bri.id, q_us.id,      to_jsonb('Trick Williams'::text)               from s_bri, q_us
union all select s_bri.id, q_demon.id,   to_jsonb('Finn Balor'::text)                   from s_bri, q_demon
union all select s_bri.id, q_whc.id,     to_jsonb('Roman Reigns'::text)                 from s_bri, q_whc
-- Bobby
union all select s_bobby.id, q_vision.id,  to_jsonb('Logan Paul, Austin Theory & IShowSpeed'::text) from s_bobby, q_vision
union all select s_bobby.id, q_unsanct.id, to_jsonb('Jacob Fatu'::text)                 from s_bobby, q_unsanct
union all select s_bobby.id, q_wwc.id,     to_jsonb('Liv Morgan'::text)                 from s_bobby, q_wwc
union all select s_bobby.id, q_wic.id,     to_jsonb('Becky Lynch'::text)                from s_bobby, q_wic
union all select s_bobby.id, q_wtag.id,    to_jsonb('Bayley & Lyra Valkyria'::text)     from s_bobby, q_wtag
union all select s_bobby.id, q_bron.id,    to_jsonb('Gunther'::text)                    from s_bobby, q_bron
union all select s_bobby.id, q_wwe.id,     to_jsonb('Randy Orton'::text)                from s_bobby, q_wwe
union all select s_bobby.id, q_opener.id,  to_jsonb('Brock Lesnar'::text)               from s_bobby, q_opener
union all select s_bobby.id, q_ic.id,      to_jsonb('Je''Von Evans'::text)              from s_bobby, q_ic
union all select s_bobby.id, q_wwomen.id,  to_jsonb('Rhea Ripley'::text)                from s_bobby, q_wwomen
union all select s_bobby.id, q_us.id,      to_jsonb('Trick Williams'::text)             from s_bobby, q_us
union all select s_bobby.id, q_demon.id,   to_jsonb('Finn Balor'::text)                 from s_bobby, q_demon
union all select s_bobby.id, q_whc.id,     to_jsonb('CM Punk (c)'::text)                from s_bobby, q_whc
-- Kayla
union all select s_kayla.id, q_vision.id,  to_jsonb('The Usos & LA Knight'::text)         from s_kayla, q_vision
union all select s_kayla.id, q_unsanct.id, to_jsonb('Drew McIntyre'::text)                from s_kayla, q_unsanct
union all select s_kayla.id, q_wwc.id,     to_jsonb('Liv Morgan'::text)                   from s_kayla, q_wwc
union all select s_kayla.id, q_wic.id,     to_jsonb('Becky Lynch'::text)                  from s_kayla, q_wic
union all select s_kayla.id, q_wtag.id,    to_jsonb('Charlotte Flair & Alexa Bliss'::text) from s_kayla, q_wtag
union all select s_kayla.id, q_bron.id,    to_jsonb('Seth Rollins'::text)                 from s_kayla, q_bron
union all select s_kayla.id, q_wwe.id,     to_jsonb('Cody Rhodes (c)'::text)              from s_kayla, q_wwe
union all select s_kayla.id, q_opener.id,  to_jsonb('Oba Femi'::text)                     from s_kayla, q_opener
union all select s_kayla.id, q_ic.id,      to_jsonb('Dragon Lee'::text)                   from s_kayla, q_ic
union all select s_kayla.id, q_wwomen.id,  to_jsonb('Rhea Ripley'::text)                  from s_kayla, q_wwomen
union all select s_kayla.id, q_us.id,      to_jsonb('Trick Williams'::text)               from s_kayla, q_us
union all select s_kayla.id, q_demon.id,   to_jsonb('Dominik Mysterio'::text)             from s_kayla, q_demon
union all select s_kayla.id, q_whc.id,     to_jsonb('Roman Reigns'::text)                 from s_kayla, q_whc;

commit;
