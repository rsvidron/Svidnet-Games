"use client";

import { useState, useTransition } from "react";
import { Scale, Check } from "lucide-react";
import { gradeEvent, type GradeResult } from "./actions";

export default function GradingPanel({
  eventId,
  isGraded,
  totalQuestions,
  questionsWithCorrect,
  submissionsCount,
}: {
  eventId: string;
  isGraded: boolean;
  totalQuestions: number;
  questionsWithCorrect: number;
  submissionsCount: number;
}) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<GradeResult | null>(null);

  function handleGrade() {
    const message = isGraded
      ? "Re-grade this event? Existing scores will be overwritten."
      : "Grade this event? Users will see scores and the leaderboard after this.";
    if (!confirm(message)) return;

    startTransition(async () => {
      const r = await gradeEvent(eventId);
      setResult(r);
    });
  }

  const canGrade = questionsWithCorrect > 0;
  const buttonLabel = isGraded ? "Re-grade event" : "Grade event";

  return (
    <section className="card p-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="text-xs font-medium uppercase tracking-wider text-fg-muted mb-1.5">
            Grading
          </div>
          <div className="text-sm">
            <span className="text-fg font-semibold tabular-nums">
              {questionsWithCorrect} / {totalQuestions}
            </span>{" "}
            <span className="text-fg-muted">
              question{totalQuestions === 1 ? "" : "s"} have a correct answer
              set ·{" "}
            </span>
            <span className="text-fg font-semibold tabular-nums">
              {submissionsCount}
            </span>{" "}
            <span className="text-fg-muted">
              submission{submissionsCount === 1 ? "" : "s"}
            </span>
          </div>
          {isGraded && (
            <div className="mt-2 text-xs text-gold inline-flex items-center gap-1 font-medium">
              <Check className="w-3.5 h-3.5" />
              This event is graded.
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={handleGrade}
          disabled={pending || !canGrade}
          title={
            !canGrade
              ? "Set a correct answer on at least one question first."
              : undefined
          }
          className="inline-flex items-center gap-2 rounded-lg bg-gold px-4 py-2 text-sm font-medium text-black hover:bg-gold-strong disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <Scale className="w-4 h-4" />
          {pending ? "Scoring…" : buttonLabel}
        </button>
      </div>
      {result && !result.ok && (
        <p className="mt-3 text-sm text-danger">{result.error}</p>
      )}
      {result && result.ok && (
        <p className="mt-3 text-sm text-success">
          Scored {result.graded} submission{result.graded === 1 ? "" : "s"} across{" "}
          {result.scored_questions} question
          {result.scored_questions === 1 ? "" : "s"} ({result.total_points}{" "}
          possible points).
        </p>
      )}
    </section>
  );
}
