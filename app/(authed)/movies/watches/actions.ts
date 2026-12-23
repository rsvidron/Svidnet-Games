"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient, getUser } from "@/lib/supabase/server";

const TitleMetaSchema = z.object({
  tmdb_id: z.coerce.number().int().positive(),
  media_type: z.enum(["movie", "tv"]),
  title: z.string().min(1),
  poster_path: z.string().nullable(),
  release_year: z.number().int().nullable(),
});

const CreateSchema = z.object({
  title_meta: TitleMetaSchema,
  // ISO date 'YYYY-MM-DD'. Default is today on the server for anyone who
  // skips the date picker.
  watched_on: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  note: z.string().max(500).optional().nullable(),
  // Companion user_ids. Each gets a pending row they can accept/decline.
  companion_ids: z.array(z.string().uuid()).max(20).optional().default([]),
});

export type CreateWatchInput = z.input<typeof CreateSchema>;

export async function logWatch(input: CreateWatchInput) {
  const user = await getUser();
  if (!user) return { ok: false as const, error: "Sign in required." };

  const parsed = CreateSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.errors[0]?.message ?? "Invalid input." };
  }
  const { title_meta, watched_on, note, companion_ids } = parsed.data;

  const supabase = await createClient();
  // The event itself. RLS insert policy checks auth.uid() = user_id.
  const { data: event, error } = await supabase
    .from("watch_events")
    .insert({
      user_id: user.id,
      media_type: title_meta.media_type,
      tmdb_id: title_meta.tmdb_id,
      title: title_meta.title,
      poster_path: title_meta.poster_path,
      release_year: title_meta.release_year,
      watched_on: watched_on ?? new Date().toISOString().slice(0, 10),
      note: note || null,
    })
    .select("id")
    .single();
  if (error || !event) {
    return { ok: false as const, error: error?.message ?? "Could not save." };
  }

  // Companion rows — skip the logger themselves (shouldn't happen but
  // cheaper to guard here than let the check constraint fire).
  const companions = Array.from(new Set(companion_ids)).filter((id) => id !== user.id);
  if (companions.length > 0) {
    const rows = companions.map((id) => ({
      event_id: event.id,
      user_id: id,
      status: "pending" as const,
    }));
    const { error: cErr } = await supabase.from("watch_event_companions").insert(rows);
    if (cErr) {
      // Non-fatal: the event is logged, but we tell the caller the tag
      // failed so they can retry adding companions from the log view.
      return {
        ok: true as const,
        event_id: event.id,
        warning: `Logged, but couldn't tag companions: ${cErr.message}`,
      };
    }
  }

  revalidatePath("/movies/watches");
  revalidatePath(`/movies/title/${title_meta.media_type}/${title_meta.tmdb_id}`);
  return { ok: true as const, event_id: event.id };
}

const UpdateSchema = z.object({
  watched_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note: z.string().max(500).nullable(),
  companion_ids: z.array(z.string().uuid()).max(20).default([]),
});

export type UpdateWatchInput = z.input<typeof UpdateSchema>;

/**
 * Edit an existing watch entry: date, note, companion list. The caller
 * passes the full desired companion set; we diff it against what's
 * stored and add/remove rows accordingly. New companions come in as
 * pending so they still get the accept/decline flow. RLS on
 * watch_events restricts the update to the owner.
 */
export async function updateWatch(eventId: string, input: UpdateWatchInput) {
  const user = await getUser();
  if (!user) return { ok: false as const, error: "Sign in required." };

  const parsed = UpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.errors[0]?.message ?? "Invalid input." };
  }
  const { watched_on, note, companion_ids } = parsed.data;

  const supabase = await createClient();

  const { data: updated, error } = await supabase
    .from("watch_events")
    .update({ watched_on, note })
    .eq("id", eventId)
    .select("id, media_type, tmdb_id")
    .single();
  if (error || !updated) {
    return { ok: false as const, error: error?.message ?? "Could not update." };
  }

  const desired = new Set(
    Array.from(new Set(companion_ids)).filter((id) => id !== user.id)
  );
  const { data: existing } = await supabase
    .from("watch_event_companions")
    .select("user_id")
    .eq("event_id", eventId);
  const existingSet = new Set((existing ?? []).map((r) => r.user_id));

  const toAdd = [...desired].filter((id) => !existingSet.has(id));
  const toRemove = [...existingSet].filter((id) => !desired.has(id));

  if (toAdd.length > 0) {
    const rows = toAdd.map((id) => ({
      event_id: eventId,
      user_id: id,
      status: "pending" as const,
    }));
    const { error: addErr } = await supabase.from("watch_event_companions").insert(rows);
    if (addErr) {
      return { ok: true as const, warning: `Saved, but couldn't tag: ${addErr.message}` };
    }
  }
  if (toRemove.length > 0) {
    const { error: delErr } = await supabase
      .from("watch_event_companions")
      .delete()
      .eq("event_id", eventId)
      .in("user_id", toRemove);
    if (delErr) {
      return { ok: true as const, warning: `Saved, but couldn't untag: ${delErr.message}` };
    }
  }

  revalidatePath("/movies/watches");
  revalidatePath(`/movies/title/${updated.media_type}/${updated.tmdb_id}`);
  return { ok: true as const };
}

export async function deleteWatch(eventId: string) {
  const user = await getUser();
  if (!user) return { ok: false as const, error: "Sign in required." };

  const supabase = await createClient();
  const { error } = await supabase.from("watch_events").delete().eq("id", eventId);
  if (error) return { ok: false as const, error: error.message };

  revalidatePath("/movies/watches");
  return { ok: true as const };
}

export async function respondToCompanion(
  eventId: string,
  response: "accepted" | "declined"
) {
  const user = await getUser();
  if (!user) return { ok: false as const, error: "Sign in required." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("watch_event_companions")
    .update({ status: response, responded_at: new Date().toISOString() })
    .eq("event_id", eventId)
    .eq("user_id", user.id);
  if (error) return { ok: false as const, error: error.message };

  revalidatePath("/movies/watches");
  return { ok: true as const };
}

// Picker uses this to search the profile directory. Empty query returns
// a handful of recently-active people so the picker isn't blank.
export async function searchCompanions(query: string) {
  const user = await getUser();
  if (!user) return { ok: false as const, error: "Sign in required." };
  const supabase = await createClient();

  const q = query.trim();
  let builder = supabase
    .from("profiles")
    .select("id, display_name, avatar_url")
    .neq("id", user.id)
    .order("display_name", { ascending: true })
    .limit(10);
  if (q.length > 0) {
    builder = builder.ilike("display_name", `%${q}%`);
  }
  const { data, error } = await builder;
  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const, items: data ?? [] };
}
