"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient, getUser } from "@/lib/supabase/server";

const AnswerValueSchema = z.union([
  z.string(),
  z.array(z.string()),
  z.null(),
]);

const QuestionSchema = z
  .object({
    id: z.string().uuid().optional().nullable(),
    question_text: z.string().min(1, "Question text required").max(500),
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
    const needsOptions = q.question_type !== "short_answer";
    if (needsOptions && q.options.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "At least 2 options required for this question type.",
        path: ["options"],
      });
    }
  });

const UpdateEventSchema = z.object({
  event_id: z.string().uuid(),
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional().nullable(),
  image_url: z.string().url().max(500).optional().nullable(),
  event_date: z.string().optional().nullable(),
  lock_at: z.string().optional().nullable(),
  questions: z.array(QuestionSchema).min(1),
});

export type UpdateEventInput = z.infer<typeof UpdateEventSchema>;

export type UpdateEventResult =
  | { ok: true }
  | { ok: false; error: string };

async function assertAdmin() {
  const user = await getUser();
  if (!user) return { user: null, isAdmin: false };
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  return { user, isAdmin: data?.role === "admin" };
}

export async function updateEvent(
  input: UpdateEventInput
): Promise<UpdateEventResult> {
  const { user, isAdmin } = await assertAdmin();
  if (!user) return { ok: false, error: "Not signed in." };
  if (!isAdmin) return { ok: false, error: "Admin only." };

  const parsed = UpdateEventSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Please fix the highlighted fields." };
  }
  const data = parsed.data;

  const supabase = await createClient();

  // Update event fields.
  const { error: eventErr } = await supabase
    .from("wrestling_events")
    .update({
      title: data.title,
      description: data.description || null,
      image_url: data.image_url || null,
      event_date: data.event_date || null,
      lock_at: data.lock_at || null,
    })
    .eq("id", data.event_id);
  if (eventErr) {
    return { ok: false, error: `Failed to update event: ${eventErr.message}` };
  }

  // Load existing question ids so we know what to delete.
  const { data: existingRows } = await supabase
    .from("wrestling_questions")
    .select("id")
    .eq("event_id", data.event_id);
  const existingIds = new Set((existingRows ?? []).map((r) => r.id));
  const incomingIds = new Set(
    data.questions.filter((q) => q.id).map((q) => q.id!)
  );

  // Delete questions that the admin removed from the form. Answers cascade.
  const toDelete = [...existingIds].filter((id) => !incomingIds.has(id));
  if (toDelete.length > 0) {
    const { error } = await supabase
      .from("wrestling_questions")
      .delete()
      .in("id", toDelete);
    if (error) {
      return { ok: false, error: `Failed to remove questions: ${error.message}` };
    }
  }

  // Upsert the submitted questions in form order.
  for (let i = 0; i < data.questions.length; i++) {
    const q = data.questions[i];
    const row = {
      event_id: data.event_id,
      question_text: q.question_text,
      question_type: q.question_type,
      options: q.question_type === "short_answer" ? null : q.options,
      correct_answer: emptyToNull(q.correct_answer),
      points: q.points,
      sort_order: i,
    };
    if (q.id) {
      const { error } = await supabase
        .from("wrestling_questions")
        .update(row)
        .eq("id", q.id);
      if (error) {
        return { ok: false, error: `Failed to update a question: ${error.message}` };
      }
    } else {
      const { error } = await supabase
        .from("wrestling_questions")
        .insert(row);
      if (error) {
        return { ok: false, error: `Failed to add a question: ${error.message}` };
      }
    }
  }

  revalidatePath(`/wrestling/${data.event_id}`);
  revalidatePath(`/admin/wrestling/${data.event_id}`);
  revalidatePath("/admin");
  revalidatePath("/wrestling");
  return { ok: true };
}

export async function deleteEvent(eventId: string): Promise<UpdateEventResult> {
  const { user, isAdmin } = await assertAdmin();
  if (!user) return { ok: false, error: "Not signed in." };
  if (!isAdmin) return { ok: false, error: "Admin only." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("wrestling_events")
    .delete()
    .eq("id", eventId);
  if (error) {
    return { ok: false, error: `Failed to delete event: ${error.message}` };
  }

  revalidatePath("/wrestling");
  revalidatePath("/admin");
  redirect("/admin");
}

export type GradeResult =
  | { ok: true; graded: number; scored_questions: number; total_points: number }
  | { ok: false; error: string };

export async function gradeEvent(eventId: string): Promise<GradeResult> {
  const { user, isAdmin } = await assertAdmin();
  if (!user) return { ok: false, error: "Not signed in." };
  if (!isAdmin) return { ok: false, error: "Admin only." };

  const supabase = await createClient();

  // Load questions
  const { data: questions, error: qErr } = await supabase
    .from("wrestling_questions")
    .select("id, question_type, correct_answer, points")
    .eq("event_id", eventId);
  if (qErr || !questions) {
    return { ok: false, error: `Failed to load questions: ${qErr?.message ?? ""}` };
  }

  const gradedQuestions = questions.filter(
    (q) => q.correct_answer !== null && q.correct_answer !== undefined
  );
  if (gradedQuestions.length === 0) {
    return {
      ok: false,
      error: "Set a correct answer on at least one question before grading.",
    };
  }
  const maxScore = gradedQuestions.reduce(
    (s, q) => s + (q.points ?? 1),
    0
  );

  // Load all submissions
  const { data: submissions, error: sErr } = await supabase
    .from("wrestling_submissions")
    .select("id, user_id")
    .eq("event_id", eventId);
  if (sErr) {
    return { ok: false, error: `Failed to load submissions: ${sErr.message}` };
  }

  for (const sub of submissions ?? []) {
    const { data: answers } = await supabase
      .from("wrestling_answers")
      .select("id, question_id, answer_value")
      .eq("submission_id", sub.id);

    let totalScore = 0;
    for (const q of questions) {
      const answer = answers?.find((a) => a.question_id === q.id);
      if (!answer) continue;

      if (q.correct_answer === null || q.correct_answer === undefined) {
        // Not a graded question — clear any previous scoring.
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
      totalScore += earned;

      await supabase
        .from("wrestling_answers")
        .update({ is_correct: isCorrect, points_earned: earned })
        .eq("id", answer.id);
    }

    await supabase
      .from("wrestling_submissions")
      .update({ score: totalScore, max_score: maxScore })
      .eq("id", sub.id);
  }

  const { error: markErr } = await supabase
    .from("wrestling_events")
    .update({ is_graded: true })
    .eq("id", eventId);
  if (markErr) {
    return {
      ok: false,
      error: `Scored submissions, but failed to mark event graded: ${markErr.message}`,
    };
  }

  revalidatePath(`/wrestling/${eventId}`);
  revalidatePath(`/admin/wrestling/${eventId}`);
  revalidatePath("/wrestling");
  revalidatePath("/admin");

  return {
    ok: true,
    graded: submissions?.length ?? 0,
    scored_questions: gradedQuestions.length,
    total_points: maxScore,
  };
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
      const subArr = Array.isArray(submitted)
        ? submitted.map(String)
        : [];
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

function emptyToNull(
  v: string | string[] | null | undefined
): string | string[] | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "string") return v.trim() ? v : null;
  const arr = v.filter((s) => s && s.length > 0);
  return arr.length ? arr : null;
}
