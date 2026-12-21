import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, CalendarDays, Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: event } = await supabase
    .from("wrestling_events")
    .select("id, title, description, image_url, event_date, lock_at, is_graded")
    .eq("id", id)
    .single();

  if (!event) notFound();

  const { data: questions } = await supabase
    .from("wrestling_questions")
    .select("id, question_text, question_type, options, points, sort_order")
    .eq("event_id", id)
    .order("sort_order", { ascending: true });

  const locked = event.lock_at && new Date(event.lock_at) <= new Date();

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Link
        href="/wrestling"
        className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg"
      >
        <ChevronLeft className="w-4 h-4" />
        All events
      </Link>

      <header>
        <h1 className="text-3xl font-bold">{event.title}</h1>
        {event.description && (
          <p className="text-fg-muted mt-2">{event.description}</p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-fg-muted">
          {event.event_date && (
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="w-4 h-4" />
              {new Date(event.event_date).toLocaleString(undefined, {
                dateStyle: "full",
                timeStyle: "short",
              })}
            </span>
          )}
          {locked && (
            <span className="inline-flex items-center gap-1 text-wrestling">
              <Lock className="w-4 h-4" />
              Predictions locked
            </span>
          )}
        </div>
      </header>

      <section>
        <h2 className="text-sm font-semibold uppercase tracking-wider text-fg-muted mb-3">
          Questions
        </h2>
        {!questions || questions.length === 0 ? (
          <p className="text-fg-muted">No questions have been added yet.</p>
        ) : (
          <ol className="space-y-3">
            {questions.map((q, i) => (
              <li
                key={q.id}
                className="rounded-xl bg-bg-raised p-4 ring-1 ring-white/5"
              >
                <div className="text-sm text-fg-muted">
                  Question {i + 1} · {q.points} pt{q.points === 1 ? "" : "s"}
                </div>
                <div className="font-medium mt-1">{q.question_text}</div>
                {Array.isArray(q.options) && q.options.length > 0 && (
                  <ul className="mt-2 text-sm text-fg-muted space-y-1">
                    {(q.options as string[]).map((opt, j) => (
                      <li key={j}>• {opt}</li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        )}
        <p className="text-xs text-fg-muted mt-4">
          Prediction form coming next. For now, this just shows what the event looks like.
        </p>
      </section>
    </div>
  );
}
