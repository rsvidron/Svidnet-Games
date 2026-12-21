-- WrestlePalooza 2026 · WWE Premium Live Event
-- RAC Arena, Perth · December 12, 2026
--
-- Paste this into the Supabase SQL editor (as the DB owner). Idempotent:
-- running it twice won't duplicate the event — it keys off the title.

do $$
declare
  v_event_id uuid;
begin
  -- 1) Event (upsert on title so a re-run updates instead of duplicating).
  insert into public.wrestling_events (
    title, description, event_date, lock_at, is_graded
  )
  values (
    'WrestlePalooza 2026',
    'WWE Premium Live Event · RAC Arena, Perth · December 12, 2026.',
    '2026-12-12T00:00:00Z',
    '2026-12-12T00:00:00Z',
    true
  )
  on conflict do nothing;

  select id into v_event_id
  from public.wrestling_events
  where title = 'WrestlePalooza 2026'
  order by created_at desc
  limit 1;

  if v_event_id is null then
    raise exception 'Could not resolve WrestlePalooza 2026 event id.';
  end if;

  -- 2) Wipe any prior questions for this event so this seed is the source
  -- of truth on re-runs.
  delete from public.wrestling_questions where event_id = v_event_id;

  -- 3) Match card. Order follows the show order: opener first, main last.
  insert into public.wrestling_questions
    (event_id, question_text, question_type, options, correct_answer, points, sort_order)
  values
    (v_event_id,
     'Undisputed WWE Championship: Sami Zayn (c) vs. Kevin Owens',
     'multiple_choice',
     '["Sami Zayn", "Kevin Owens"]'::jsonb,
     '"Sami Zayn"'::jsonb,
     1, 1),
    (v_event_id,
     'Intercontinental Championship: Ethan Page (c) vs. Chad Gable',
     'multiple_choice',
     '["Ethan Page", "Chad Gable"]'::jsonb,
     '"Chad Gable"'::jsonb,
     1, 2),
    (v_event_id,
     'Demon Rules Match: "The Demon" Finn Bálor vs. GUNTHER',
     'multiple_choice',
     '["Finn Bálor", "GUNTHER"]'::jsonb,
     '"Finn Bálor"'::jsonb,
     1, 3),
    (v_event_id,
     'WWE Women''s Championship: Tiffany Stratton (c) vs. Chelsea Green',
     'multiple_choice',
     '["Tiffany Stratton", "Chelsea Green"]'::jsonb,
     '"Tiffany Stratton"'::jsonb,
     1, 4),
    (v_event_id,
     'Main Event: 946 (Cruz Montana & Carmelo Hayes) vs. CM Punk & Seth Rollins',
     'multiple_choice',
     '["946 (Cruz Montana & Carmelo Hayes)", "CM Punk & Seth Rollins"]'::jsonb,
     '"946 (Cruz Montana & Carmelo Hayes)"'::jsonb,
     1, 5);

  raise notice 'WrestlePalooza 2026 seeded with 5 matches (event_id=%).', v_event_id;
end$$;
