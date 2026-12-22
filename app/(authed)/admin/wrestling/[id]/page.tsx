import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ExternalLink } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import EditEventForm, {
  type EventInitialData,
  type QuestionDraft,
} from "./form";
import GradingPanel from "./grading-panel";
import NotifyPanel from "./notify-panel";

export const dynamic = "force-dynamic";

type AnswerValue = string | string[] | null;

export default async function AdminEventPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: event } = await supabase
    .from("wrestling_events")
    .select(
      "id, slug, title, description, image_url, event_date, lock_at, is_graded, notified_at"
    )
    .eq("id", id)
    .single();
  if (!event) notFound();

  const { data: questionsRaw } = await supabase
    .from("wrestling_questions")
    .select(
      "id, question_text, question_type, options, correct_answer, points, sort_order"
    )
    .eq("event_id", id)
    .order("sort_order", { ascending: true });

  const questions: QuestionDraft[] = (questionsRaw ?? []).map((q) => ({
    id: q.id,
    question_text: q.question_text,
    question_type: q.question_type,
    options: normalizeStringArray(q.options) ?? [],
    correct_answer: normalizeAnswerValue(q.correct_answer),
    points: q.points ?? 1,
  }));

  // Ensure non-short_answer questions always have at least 2 option slots in
  // the editor, since the form validator requires that.
  for (const q of questions) {
    if (q.question_type !== "short_answer" && q.options.length < 2) {
      while (q.options.length < 2) q.options.push("");
    }
  }

  const initialData: EventInitialData = {
    id: event.id,
    title: event.title,
    description: event.description,
    image_url: event.image_url,
    event_date: event.event_date,
    lock_at: event.lock_at,
    questions,
  };

  const questionsWithCorrect = questions.filter(
    (q) => q.correct_answer !== null && q.correct_answer !== undefined
  ).length;
  const { count: submissionsCount } = await supabase
    .from("wrestling_submissions")
    .select("id", { count: "exact", head: true })
    .eq("event_id", id);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/admin"
          className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg"
        >
          <ChevronLeft className="w-4 h-4" />
          Back to admin
        </Link>
        <Link
          href={`/wrestling/${event.slug ?? event.id}`}
          className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg"
        >
          Public view
          <ExternalLink className="w-4 h-4" />
        </Link>
      </div>

      <header>
        <div className="chip bg-accent/15 text-accent-soft ring-accent/30 mb-3">
          Editing
        </div>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">
          {event.title}
        </h1>
        {event.is_graded && (
          <p className="mt-2 text-sm text-gold">
            This event has been graded. Editing won&apos;t re-grade existing submissions.
          </p>
        )}
      </header>

      <NotifyPanel
        eventId={event.id}
        notifiedAtIso={event.notified_at}
      />

      <GradingPanel
        eventId={event.id}
        isGraded={event.is_graded}
        totalQuestions={questions.length}
        questionsWithCorrect={questionsWithCorrect}
        submissionsCount={submissionsCount ?? 0}
      />

      <EditEventForm initialData={initialData} />
    </div>
  );
}

function normalizeStringArray(raw: unknown): string[] | null {
  if (raw === null || raw === undefined) return null;
  if (Array.isArray(raw)) return raw.map((v) => String(v));
  return null;
}

function normalizeAnswerValue(raw: unknown): AnswerValue {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "string") return raw;
  if (Array.isArray(raw)) return raw.map((v) => String(v));
  return null;
}
