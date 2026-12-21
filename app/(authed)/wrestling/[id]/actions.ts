"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient, getUser } from "@/lib/supabase/server";
import { REACTION_EMOJIS } from "./constants";

const AnswerSchema = z.object({
  question_id: z.string().uuid(),
  answer_value: z.union([
    z.string(),
    z.array(z.string()),
    z.null(),
  ]),
});

const SubmitSchema = z.object({
  event_id: z.string().uuid(),
  answers: z.array(AnswerSchema),
});

export type SubmitInput = z.infer<typeof SubmitSchema>;

export type SubmitResult =
  | { ok: true }
  | { ok: false; error: string };

export async function submitPredictions(
  input: SubmitInput
): Promise<SubmitResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not signed in." };

  const parsed = SubmitSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid submission." };
  }

  const supabase = await createClient();

  // Fast fail for locked events (RLS also guards this, but friendlier error).
  const { data: event, error: evErr } = await supabase
    .from("wrestling_events")
    .select("id, lock_at")
    .eq("id", parsed.data.event_id)
    .single();
  if (evErr || !event) {
    return { ok: false, error: "Event not found." };
  }
  if (event.lock_at && new Date(event.lock_at) <= new Date()) {
    return { ok: false, error: "Predictions are locked for this event." };
  }

  // Upsert submission on (event_id, user_id).
  const { data: submission, error: subErr } = await supabase
    .from("wrestling_submissions")
    .upsert(
      { event_id: event.id, user_id: user.id, submitted_at: new Date().toISOString() },
      { onConflict: "event_id,user_id" }
    )
    .select("id")
    .single();
  if (subErr || !submission) {
    return {
      ok: false,
      error: subErr?.message ?? "Failed to save submission.",
    };
  }

  // Replace answers for this submission.
  const { error: delErr } = await supabase
    .from("wrestling_answers")
    .delete()
    .eq("submission_id", submission.id);
  if (delErr) {
    return { ok: false, error: `Failed to clear previous picks: ${delErr.message}` };
  }

  const answerRows = parsed.data.answers
    .filter((a) => a.answer_value !== null && a.answer_value !== "")
    .map((a) => ({
      submission_id: submission.id,
      question_id: a.question_id,
      answer_value: a.answer_value,
    }));

  if (answerRows.length > 0) {
    const { error: insErr } = await supabase
      .from("wrestling_answers")
      .insert(answerRows);
    if (insErr) {
      return { ok: false, error: `Failed to save picks: ${insErr.message}` };
    }
  }

  revalidatePath(`/wrestling/${event.id}`);
  revalidatePath("/wrestling");
  return { ok: true };
}

// ── Comments ──────────────────────────────────────────────────────────────

const CommentSchema = z.object({
  event_id: z.string().uuid(),
  body: z.string().min(1, "Say something.").max(1000),
});

export type PostCommentResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

export async function postComment(
  input: z.infer<typeof CommentSchema>
): Promise<PostCommentResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not signed in." };

  const parsed = CommentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid comment.",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wrestling_comments")
    .insert({
      event_id: parsed.data.event_id,
      user_id: user.id,
      body: parsed.data.body.trim(),
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Failed to post." };
  }

  revalidatePath(`/wrestling/${parsed.data.event_id}`);
  return { ok: true, id: data.id };
}

export async function deleteComment(commentId: string): Promise<{
  ok: boolean;
  error?: string;
}> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not signed in." };

  const supabase = await createClient();

  // Grab event_id first so we can revalidate the right page.
  const { data: existing } = await supabase
    .from("wrestling_comments")
    .select("event_id")
    .eq("id", commentId)
    .single();

  const { error } = await supabase
    .from("wrestling_comments")
    .delete()
    .eq("id", commentId);

  if (error) return { ok: false, error: error.message };
  if (existing?.event_id) {
    revalidatePath(`/wrestling/${existing.event_id}`);
  }
  return { ok: true };
}

// ── Reactions ─────────────────────────────────────────────────────────────

const ReactionSchema = z.object({
  event_id: z.string().uuid(),
  emoji: z.enum(REACTION_EMOJIS),
});

export async function toggleReaction(
  input: z.infer<typeof ReactionSchema>
): Promise<{ ok: boolean; error?: string; active?: boolean }> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not signed in." };

  const parsed = ReactionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid reaction." };
  }

  const supabase = await createClient();

  // Is it already there?
  const { data: existing } = await supabase
    .from("wrestling_reactions")
    .select("id")
    .eq("event_id", parsed.data.event_id)
    .eq("user_id", user.id)
    .eq("emoji", parsed.data.emoji)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase
      .from("wrestling_reactions")
      .delete()
      .eq("id", existing.id);
    if (error) return { ok: false, error: error.message };
    revalidatePath(`/wrestling/${parsed.data.event_id}`);
    return { ok: true, active: false };
  }

  const { error } = await supabase.from("wrestling_reactions").insert({
    event_id: parsed.data.event_id,
    user_id: user.id,
    emoji: parsed.data.emoji,
  });
  if (error) return { ok: false, error: error.message };
  revalidatePath(`/wrestling/${parsed.data.event_id}`);
  return { ok: true, active: true };
}
