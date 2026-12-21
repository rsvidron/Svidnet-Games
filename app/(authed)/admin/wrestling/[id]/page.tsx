import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminEventPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: event } = await supabase
    .from("wrestling_events")
    .select("id, title, description, event_date, lock_at, is_graded")
    .eq("id", id)
    .single();

  if (!event) notFound();

  const { data: questions } = await supabase
    .from("wrestling_questions")
    .select("id, question_text, question_type, options, points, sort_order")
    .eq("event_id", id)
    .order("sort_order", { ascending: true });

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Link
        href="/admin"
        className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg"
      >
        <ChevronLeft className="w-4 h-4" />
        Back to admin
      </Link>

      <header>
        <h1 className="text-3xl font-bold">{event.title}</h1>
        <p className="text-fg-muted mt-1">
          Event created.{" "}
          <Link href={`/wrestling/${event.id}`} className="underline">
            See the public view
          </Link>
          .
        </p>
      </header>

      <section className="rounded-xl bg-bg-raised p-6 ring-1 ring-white/5">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-fg-muted mb-3">
          {questions?.length ?? 0} question{questions?.length === 1 ? "" : "s"}
        </h2>
        {questions && questions.length > 0 ? (
          <ol className="space-y-2">
            {questions.map((q, i) => (
              <li key={q.id} className="text-sm">
                <span className="text-fg-muted">
                  {i + 1}. [{q.question_type.replace("_", " ")} ·{" "}
                  {q.points} pt{q.points === 1 ? "" : "s"}]
                </span>{" "}
                {q.question_text}
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-fg-muted text-sm">No questions yet.</p>
        )}
        <p className="text-xs text-fg-muted mt-6">
          Editing questions and grading come in the next step.
        </p>
      </section>
    </div>
  );
}
