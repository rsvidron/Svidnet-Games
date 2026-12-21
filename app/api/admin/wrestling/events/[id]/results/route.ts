// POST /api/admin/wrestling/events/[id]/results
//
// After a PLE actually airs, call this with the per-match winners to:
//   1. Write correct_answer on each question that got a winner.
//   2. Re-score every submission (sum of points for correct picks).
//   3. Mark the event is_graded (unless mark_graded: false).
//
// Auth: Authorization: Bearer <ADMIN_API_TOKEN>.
//
// Body (JSON):
// {
//   "winners": {
//     "Undisputed WWE Championship: Sami Zayn (c) vs. Kevin Owens": "Sami Zayn",
//     "Intercontinental Championship: Ethan Page (c) vs. Chad Gable": "Chad Gable",
//     ...
//   },
//   "mark_graded": true      // optional, default true
// }
//
// Keys of "winners" may be either the question_id (uuid) or the exact
// question_text — whichever is easier for the caller. Values are a string
// (for multiple_choice / dropdown / short_answer) or an array of strings
// (for checkbox questions).

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const AnswerValueSchema = z.union([z.string(), z.array(z.string())]);

const BodySchema = z.object({
  winners: z.record(z.string(), AnswerValueSchema),
  mark_graded: z.boolean().optional().default(true),
});

function unauthorized(message: string) {
  return NextResponse.json({ ok: false, error: message }, { status: 401 });
}
function badRequest(message: string, extra?: unknown) {
  return NextResponse.json(
    { ok: false, error: message, ...(extra ? { details: extra } : {}) },
    { status: 400 }
  );
}

function compareAnswers(
  type: string,
  submitted: unknown,
  correct: unknown
): boolean {
  if (submitted === null || submitted === undefined) return false;
  if (correct === null || correct === undefined) return false;
  switch (type) {
    case "short_answer": {
      const s = String(submitted).trim().toLowerCase();
      const c = String(correct).trim().toLowerCase();
      return s.length > 0 && s === c;
    }
    case "multiple_choice":
    case "dropdown":
      return String(submitted) === String(correct);
    case "checkbox": {
      const subArr = Array.isArray(submitted) ? submitted.map(String) : [];
      const corArr = Array.isArray(correct) ? correct.map(String) : [];
      if (subArr.length !== corArr.length) return false;
      const s1 = [...subArr].sort();
      const s2 = [...corArr].sort();
      return s1.every((v, i) => v === s2[i]);
    }
    default:
      return false;
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const expected = process.env.ADMIN_API_TOKEN;
  if (!expected) {
    return NextResponse.json(
      { ok: false, error: "ADMIN_API_TOKEN not configured on the server." },
      { status: 503 }
    );
  }
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token || token !== expected) {
    return unauthorized("Invalid or missing bearer token.");
  }

  const { id: eventId } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(eventId)) {
    return badRequest("Event id must be a UUID.");
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return badRequest("Body must be valid JSON.");
  }
  const parsed = BodySchema.safeParse(raw);
  if (!parsed.success) {
    return badRequest("Invalid payload.", parsed.error.flatten());
  }
  const { winners, mark_graded } = parsed.data;

  let supabase;
  try {
    supabase = createAdminClient();
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json(
      { ok: false, error: `Server misconfigured: ${msg}` },
      { status: 503 }
    );
  }

  // Resolve the event.
  const { data: event, error: eErr } = await supabase
    .from("wrestling_events")
    .select("id")
    .eq("id", eventId)
    .maybeSingle();
  if (eErr || !event) {
    return NextResponse.json(
      { ok: false, error: "Event not found." },
      { status: 404 }
    );
  }

  // Load every question so we can resolve winners by id or by text.
  const { data: questions, error: qErr } = await supabase
    .from("wrestling_questions")
    .select("id, question_text, question_type, options, correct_answer, points")
    .eq("event_id", eventId);
  if (qErr || !questions) {
    return NextResponse.json(
      { ok: false, error: `Failed to load questions: ${qErr?.message ?? ""}` },
      { status: 500 }
    );
  }

  const byId = new Map(questions.map((q) => [q.id, q]));
  const byText = new Map(questions.map((q) => [q.question_text, q]));

  const matched: string[] = [];
  const unknown: string[] = [];

  // Write correct_answer per matched question.
  for (const [key, value] of Object.entries(winners)) {
    const q = byId.get(key) ?? byText.get(key);
    if (!q) {
      unknown.push(key);
      continue;
    }
    const { error } = await supabase
      .from("wrestling_questions")
      .update({ correct_answer: value })
      .eq("id", q.id);
    if (error) {
      return NextResponse.json(
        { ok: false, error: `Failed to update question "${key}": ${error.message}` },
        { status: 500 }
      );
    }
    matched.push(q.id);
  }

  if (matched.length === 0) {
    return badRequest(
      "No winners matched any question on this event by id or text.",
      { unknown }
    );
  }

  // Re-read the fresh questions so compareAnswers sees the new correct_answer.
  const { data: freshQuestions } = await supabase
    .from("wrestling_questions")
    .select("id, question_type, correct_answer, points")
    .eq("event_id", eventId);
  const gradedQuestions = (freshQuestions ?? []).filter(
    (q) => q.correct_answer !== null && q.correct_answer !== undefined
  );
  const maxScore = gradedQuestions.reduce((s, q) => s + (q.points ?? 1), 0);

  // Re-score every submission.
  const { data: submissions } = await supabase
    .from("wrestling_submissions")
    .select("id, user_id")
    .eq("event_id", eventId);

  for (const sub of submissions ?? []) {
    const { data: answers } = await supabase
      .from("wrestling_answers")
      .select("id, question_id, answer_value")
      .eq("submission_id", sub.id);

    let total = 0;
    for (const q of freshQuestions ?? []) {
      const answer = answers?.find((a) => a.question_id === q.id);
      if (!answer) continue;

      if (q.correct_answer === null || q.correct_answer === undefined) {
        await supabase
          .from("wrestling_answers")
          .update({ is_correct: null, points_earned: null })
          .eq("id", answer.id);
        continue;
      }

      const isCorrect = compareAnswers(
        q.question_type,
        answer.answer_value,
        q.correct_answer
      );
      const earned = isCorrect ? q.points ?? 1 : 0;
      total += earned;

      await supabase
        .from("wrestling_answers")
        .update({ is_correct: isCorrect, points_earned: earned })
        .eq("id", answer.id);
    }

    await supabase
      .from("wrestling_submissions")
      .update({ score: total, max_score: maxScore })
      .eq("id", sub.id);
  }

  if (mark_graded) {
    const { error: markErr } = await supabase
      .from("wrestling_events")
      .update({ is_graded: true })
      .eq("id", eventId);
    if (markErr) {
      return NextResponse.json(
        {
          ok: false,
          error: `Scored submissions, but failed to mark event graded: ${markErr.message}`,
        },
        { status: 500 }
      );
    }
  }

  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/+$/, "");
  return NextResponse.json({
    ok: true,
    event_id: eventId,
    questions_graded: matched.length,
    questions_total: questions.length,
    unknown_winners: unknown,
    submissions_rescored: (submissions ?? []).length,
    max_score: maxScore,
    is_graded: mark_graded,
    public_url: site ? `${site}/wrestling/${eventId}` : null,
  });
}
