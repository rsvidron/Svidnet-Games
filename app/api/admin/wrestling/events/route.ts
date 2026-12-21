// POST /api/admin/wrestling/events
//
// One-shot ingest for a wrestling PLE card, designed to be driven by an AI
// skill / MCP tool rather than the admin form. Takes the whole event plus
// every match in one JSON body, writes it with the Supabase service role
// (so RLS doesn't need an admin user session), and returns the new ids.
//
// Auth: Authorization: Bearer <ADMIN_API_TOKEN>. Rejects without it.
//
// Body (JSON):
// {
//   "title": "WrestlePalooza 2026",
//   "description": "RAC Arena, Perth · Dec 12, 2026",
//   "image_url": "https://…" | null,
//   "event_date": "2026-12-12T00:00:00Z" | null,
//   "lock_at":    "2026-12-12T00:00:00Z" | null,
//   "is_graded":  true,          // optional, default false
//   "replace_if_title_exists": true, // optional, default false
//   "questions": [
//     {
//       "question_text": "Undisputed WWE Championship: A vs B",
//       "question_type": "multiple_choice",
//       "options": ["A", "B"],
//       "correct_answer": "A",   // string | string[] | null
//       "points": 1              // optional, default 1
//     },
//     …
//   ]
// }

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { uniqueSlug } from "@/lib/slug";

export const runtime = "nodejs";

const AnswerValueSchema = z.union([
  z.string(),
  z.array(z.string()),
  z.null(),
]);

const QuestionSchema = z
  .object({
    question_text: z.string().min(1).max(500),
    question_type: z.enum([
      "short_answer",
      "multiple_choice",
      "dropdown",
      "checkbox",
    ]),
    options: z.array(z.string().min(1)).default([]),
    correct_answer: AnswerValueSchema.optional().nullable(),
    points: z.number().int().min(1).max(100).default(1),
  })
  .superRefine((q, ctx) => {
    if (q.question_type !== "short_answer" && q.options.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "At least 2 options required for this question type.",
        path: ["options"],
      });
    }
  });

const EventSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional().nullable(),
  image_url: z.string().url().max(500).optional().nullable(),
  event_date: z.string().datetime().optional().nullable(),
  lock_at: z.string().datetime().optional().nullable(),
  is_graded: z.boolean().optional().default(false),
  replace_if_title_exists: z.boolean().optional().default(false),
  questions: z.array(QuestionSchema).min(1),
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

export async function POST(req: NextRequest) {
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

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return badRequest("Body must be valid JSON.");
  }

  const parsed = EventSchema.safeParse(raw);
  if (!parsed.success) {
    return badRequest("Invalid payload.", parsed.error.flatten());
  }
  const data = parsed.data;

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

  // If replace_if_title_exists, wipe any existing event with the same title.
  // Cascading FKs clean up its questions, submissions and answers.
  if (data.replace_if_title_exists) {
    const { data: dupes } = await supabase
      .from("wrestling_events")
      .select("id")
      .eq("title", data.title);
    for (const row of dupes ?? []) {
      await supabase.from("wrestling_events").delete().eq("id", row.id);
    }
  }

  const slug = await uniqueSlug(data.title, async (candidate) => {
    const { data: row } = await supabase
      .from("wrestling_events")
      .select("id")
      .eq("slug", candidate)
      .maybeSingle();
    return !!row;
  });

  const { data: event, error: insertErr } = await supabase
    .from("wrestling_events")
    .insert({
      title: data.title,
      slug,
      description: data.description || null,
      image_url: data.image_url || null,
      event_date: data.event_date || null,
      lock_at: data.lock_at || null,
      is_graded: data.is_graded ?? false,
    })
    .select("id, slug")
    .single();
  if (insertErr || !event) {
    return NextResponse.json(
      { ok: false, error: insertErr?.message ?? "Failed to create event." },
      { status: 500 }
    );
  }

  const rows = data.questions.map((q, i) => ({
    event_id: event.id,
    question_text: q.question_text,
    question_type: q.question_type,
    options: q.question_type === "short_answer" ? null : q.options,
    correct_answer:
      q.correct_answer === undefined ? null : q.correct_answer,
    points: q.points ?? 1,
    sort_order: i + 1,
  }));

  const { error: qErr } = await supabase
    .from("wrestling_questions")
    .insert(rows);

  if (qErr) {
    // Roll back the event we just created so a half-written row isn't left
    // hanging.
    await supabase.from("wrestling_events").delete().eq("id", event.id);
    return NextResponse.json(
      { ok: false, error: `Questions failed to save: ${qErr.message}` },
      { status: 500 }
    );
  }

  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  return NextResponse.json({
    ok: true,
    event_id: event.id,
    slug: event.slug,
    admin_url: site ? `${site}/admin/wrestling/${event.id}` : null,
    public_url: site ? `${site}/wrestling/${event.slug}` : null,
    question_count: rows.length,
  });
}

// Reject other methods explicitly so health-check requests get a clear 405.
export async function GET() {
  return NextResponse.json(
    { ok: false, error: "Use POST with a JSON body." },
    { status: 405 }
  );
}
