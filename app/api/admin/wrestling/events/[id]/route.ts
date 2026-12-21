// PATCH /api/admin/wrestling/events/[id]
//
// Update event metadata in place — change lock_at, event_date, title,
// description, image_url, or flip is_graded, without touching
// submissions, reactions or comments. Optional clear_correct_answers
// wipes every question's winner (handy when you want to "undo grading"
// and open picks again for a new window).
//
// Auth: Authorization: Bearer <ADMIN_API_TOKEN>
//
// Body (JSON, every field optional):
// {
//   "title":       "string",
//   "description": "string" | null,
//   "image_url":   "https://…" | null,
//   "event_date":  "2026-12-12T00:00:00Z" | null,
//   "lock_at":     "2026-12-28T02:00:00Z" | null,
//   "is_graded":   false,
//   "clear_correct_answers": true
// }

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { slugify, uniqueSlug } from "@/lib/slug";

export const runtime = "nodejs";

const BodySchema = z
  .object({
    title: z.string().min(1).max(200).optional(),
    description: z.string().max(2000).nullable().optional(),
    image_url: z.string().url().max(500).nullable().optional(),
    event_date: z.string().datetime().nullable().optional(),
    lock_at: z.string().datetime().nullable().optional(),
    is_graded: z.boolean().optional(),
    clear_correct_answers: z.boolean().optional(),
    slug: z.string().min(1).max(120).optional(),
  })
  .refine(
    (b) =>
      b.title !== undefined ||
      b.description !== undefined ||
      b.image_url !== undefined ||
      b.event_date !== undefined ||
      b.lock_at !== undefined ||
      b.is_graded !== undefined ||
      b.clear_correct_answers !== undefined ||
      b.slug !== undefined,
    { message: "Nothing to update." }
  );

function unauthorized(message: string) {
  return NextResponse.json({ ok: false, error: message }, { status: 401 });
}
function badRequest(message: string, extra?: unknown) {
  return NextResponse.json(
    { ok: false, error: message, ...(extra ? { details: extra } : {}) },
    { status: 400 }
  );
}

export async function PATCH(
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
  const b = parsed.data;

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

  const update: Record<string, unknown> = {};
  if (b.title !== undefined) update.title = b.title;
  if (b.description !== undefined) update.description = b.description;
  if (b.image_url !== undefined) update.image_url = b.image_url;
  if (b.event_date !== undefined) update.event_date = b.event_date;
  if (b.lock_at !== undefined) update.lock_at = b.lock_at;
  if (b.is_graded !== undefined) update.is_graded = b.is_graded;
  if (b.slug !== undefined) {
    // Caller-provided slug: run it through slugify so we never store
    // something that won't fit in a URL, then enforce uniqueness
    // against OTHER events (same event keeping its own slug is fine).
    const normalized = slugify(b.slug);
    const picked = await uniqueSlug(normalized, async (candidate) => {
      const { data: clash } = await supabase
        .from("wrestling_events")
        .select("id")
        .eq("slug", candidate)
        .neq("id", eventId)
        .maybeSingle();
      return !!clash;
    });
    update.slug = picked;
  }

  let cleared = 0;
  if (b.clear_correct_answers) {
    const { data: cleared_rows, error } = await supabase
      .from("wrestling_questions")
      .update({ correct_answer: null })
      .eq("event_id", eventId)
      .select("id");
    if (error) {
      return NextResponse.json(
        { ok: false, error: `Failed to clear winners: ${error.message}` },
        { status: 500 }
      );
    }
    cleared = cleared_rows?.length ?? 0;
  }

  let finalSlug: string | null = null;
  if (Object.keys(update).length > 0) {
    const { data: event, error } = await supabase
      .from("wrestling_events")
      .update(update)
      .eq("id", eventId)
      .select("id, title, slug, lock_at, is_graded")
      .single();
    if (error || !event) {
      return NextResponse.json(
        { ok: false, error: error?.message ?? "Event not found." },
        { status: 404 }
      );
    }
    finalSlug = event.slug;
  } else {
    const { data: event } = await supabase
      .from("wrestling_events")
      .select("slug")
      .eq("id", eventId)
      .maybeSingle();
    finalSlug = event?.slug ?? null;
  }

  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/+$/, "");
  return NextResponse.json({
    ok: true,
    event_id: eventId,
    slug: finalSlug,
    updated_fields: Object.keys(update),
    winners_cleared: cleared,
    public_url: site && finalSlug ? `${site}/wrestling/${finalSlug}` : null,
  });
}
