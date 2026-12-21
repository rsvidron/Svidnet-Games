"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient, getUser } from "@/lib/supabase/server";

const QuestionSchema = z
  .object({
    question_text: z.string().min(1, "Question text required").max(500),
    question_type: z.enum([
      "short_answer",
      "multiple_choice",
      "dropdown",
      "checkbox",
    ]),
    options: z.array(z.string().min(1)).default([]),
    points: z.number().int().min(1).max(100).default(1),
  })
  .superRefine((q, ctx) => {
    const needsOptions = q.question_type !== "short_answer";
    if (needsOptions && q.options.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "At least 2 options required for this question type.",
        path: ["options"],
      });
    }
  });

const EventSchema = z.object({
  title: z.string().min(1, "Title required").max(200),
  description: z.string().max(2000).optional().nullable(),
  image_url: z.string().url().max(500).optional().nullable(),
  event_date: z.string().optional().nullable(),
  lock_at: z.string().optional().nullable(),
  questions: z.array(QuestionSchema).min(1, "Add at least one question."),
});

export type CreateEventInput = z.infer<typeof EventSchema>;

export type CreateEventResult =
  | { ok: true; eventId: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

export async function createEvent(
  input: CreateEventInput
): Promise<CreateEventResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not signed in." };

  const parsed = EventSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Please fix the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>,
    };
  }
  const data = parsed.data;

  const supabase = await createClient();

  const { data: event, error: insertErr } = await supabase
    .from("wrestling_events")
    .insert({
      title: data.title,
      description: data.description || null,
      image_url: data.image_url || null,
      event_date: data.event_date || null,
      lock_at: data.lock_at || null,
    })
    .select("id")
    .single();

  if (insertErr || !event) {
    return {
      ok: false,
      error: insertErr?.message ?? "Failed to create event.",
    };
  }

  const questionRows = data.questions.map((q, i) => ({
    event_id: event.id,
    question_text: q.question_text,
    question_type: q.question_type,
    options:
      q.question_type === "short_answer" ? null : q.options,
    points: q.points,
    sort_order: i,
  }));

  const { error: qErr } = await supabase
    .from("wrestling_questions")
    .insert(questionRows);

  if (qErr) {
    // Roll back the event we just created.
    await supabase.from("wrestling_events").delete().eq("id", event.id);
    return { ok: false, error: `Questions failed to save: ${qErr.message}` };
  }

  revalidatePath("/wrestling");
  revalidatePath("/admin");
  redirect(`/admin/wrestling/${event.id}`);
}
