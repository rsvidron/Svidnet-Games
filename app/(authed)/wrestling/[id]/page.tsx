import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ChevronLeft, CalendarDays, Lock } from "lucide-react";
import { createClient, getUser } from "@/lib/supabase/server";
import PredictionForm, { type FormQuestion } from "./prediction-form";

export const dynamic = "force-dynamic";

type AnswerValue = string | string[] | null;

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const user = await getUser();

  const { data: event } = await supabase
    .from("wrestling_events")
    .select(
      "id, title, description, image_url, event_date, lock_at, is_graded"
    )
    .eq("id", id)
    .single();

  if (!event) notFound();

  const { data: questionsRaw } = await supabase
    .from("wrestling_questions")
    .select("id, question_text, question_type, options, points, sort_order")
    .eq("event_id", id)
    .order("sort_order", { ascending: true });

  const questions: FormQuestion[] = (questionsRaw ?? []).map((q) => ({
    id: q.id,
    question_text: q.question_text,
    question_type: q.question_type,
    options: normalizeOptions(q.options),
    points: q.points ?? 1,
  }));

  const locked = !!event.lock_at && new Date(event.lock_at) <= new Date();

  // Load any existing submission for this user.
  let defaultAnswers: Record<string, AnswerValue> = {};
  let alreadySubmitted = false;
  if (user) {
    const { data: submission } = await supabase
      .from("wrestling_submissions")
      .select("id")
      .eq("event_id", id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (submission) {
      alreadySubmitted = true;
      const { data: answers } = await supabase
        .from("wrestling_answers")
        .select("question_id, answer_value")
        .eq("submission_id", submission.id);

      defaultAnswers = Object.fromEntries(
        (answers ?? []).map((a) => [a.question_id, a.answer_value as AnswerValue])
      );
    }
  }

  return (
    <div className="space-y-8">
      <Link
        href="/wrestling"
        className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg"
      >
        <ChevronLeft className="w-4 h-4" />
        All events
      </Link>

      <PosterHero
        title={event.title}
        imageUrl={event.image_url}
        eventDate={event.event_date}
        lockAt={event.lock_at}
        locked={locked}
        description={event.description}
      />

      <section>
        <h2 className="text-display text-xs tracking-poster text-fg-muted mb-4 before:content-[''] before:inline-block before:w-6 before:h-[2px] before:bg-wrestling before:mr-3 before:align-middle">
          {locked ? "Final Card" : "Make Your Picks"}
        </h2>
        {questions.length === 0 ? (
          <p className="text-fg-muted">
            No questions have been added to this event yet.
          </p>
        ) : (
          <PredictionForm
            eventId={event.id}
            questions={questions}
            defaultAnswers={defaultAnswers}
            locked={locked}
            alreadySubmitted={alreadySubmitted}
          />
        )}
      </section>
    </div>
  );
}

function PosterHero({
  title,
  imageUrl,
  eventDate,
  lockAt,
  locked,
  description,
}: {
  title: string;
  imageUrl: string | null;
  eventDate: string | null;
  lockAt: string | null;
  locked: boolean;
  description: string | null;
}) {
  return (
    <section className="relative overflow-hidden rounded-2xl ring-1 ring-white/5 bg-poster-fallback">
      <div className="relative aspect-[16/9] sm:aspect-[21/9]">
        {imageUrl && (
          <Image
            src={imageUrl}
            alt=""
            fill
            sizes="100vw"
            className="object-cover"
            unoptimized
            priority
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-black/10" />
        <div className="absolute inset-0 flex flex-col justify-end p-6 sm:p-10">
          <h1 className="text-display text-4xl sm:text-6xl md:text-7xl leading-[0.95] text-white drop-shadow-[0_3px_14px_rgba(0,0,0,0.8)]">
            {title}
          </h1>
          <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
            {eventDate && (
              <span className="inline-flex items-center gap-1 text-white/80">
                <CalendarDays className="w-4 h-4" />
                {new Date(eventDate).toLocaleString(undefined, {
                  dateStyle: "full",
                  timeStyle: "short",
                })}
              </span>
            )}
            {lockAt && !locked && (
              <span className="inline-flex items-center gap-1 rounded-sm bg-gold/90 text-black px-2 py-0.5 text-xs font-bold uppercase tracking-wider">
                Locks {new Date(lockAt).toLocaleString(undefined, {
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </span>
            )}
            {locked && (
              <span className="inline-flex items-center gap-1 rounded-sm bg-wrestling px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-white">
                <Lock className="w-3.5 h-3.5" />
                Locked
              </span>
            )}
          </div>
          {description && (
            <p className="mt-3 max-w-2xl text-white/80 text-sm sm:text-base">
              {description}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

function normalizeOptions(raw: unknown): string[] | null {
  if (raw === null || raw === undefined) return null;
  if (Array.isArray(raw)) return raw.map((v) => String(v));
  return null;
}
