"use client";

import { useState, useTransition } from "react";
import { Check, Save } from "lucide-react";
import { submitPredictions } from "./actions";

type QuestionType =
  | "short_answer"
  | "multiple_choice"
  | "dropdown"
  | "checkbox";

export type FormQuestion = {
  id: string;
  question_text: string;
  question_type: QuestionType;
  options: string[] | null;
  points: number;
};

type AnswerValue = string | string[] | null;

export default function PredictionForm({
  eventId,
  questions,
  defaultAnswers,
  locked,
  alreadySubmitted,
}: {
  eventId: string;
  questions: FormQuestion[];
  defaultAnswers: Record<string, AnswerValue>;
  locked: boolean;
  alreadySubmitted: boolean;
}) {
  const [answers, setAnswers] =
    useState<Record<string, AnswerValue>>(defaultAnswers);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<Date | null>(null);

  function setAnswer(qId: string, v: AnswerValue) {
    setAnswers((a) => ({ ...a, [qId]: v }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await submitPredictions({
        event_id: eventId,
        answers: questions.map((q) => ({
          question_id: q.id,
          answer_value: answers[q.id] ?? null,
        })),
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSavedAt(new Date());
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <ol className="space-y-4">
        {questions.map((q, i) => (
          <QuestionRow
            key={q.id}
            index={i}
            question={q}
            value={answers[q.id] ?? null}
            onChange={(v) => setAnswer(q.id, v)}
            disabled={locked}
          />
        ))}
      </ol>

      {!locked && (
        <div className="sticky bottom-4 flex items-center justify-between gap-4 rounded-xl bg-bg-raised p-4 ring-1 ring-white/10 backdrop-blur">
          <div className="text-sm">
            {error ? (
              <span className="text-wrestling">{error}</span>
            ) : savedAt ? (
              <span className="inline-flex items-center gap-1 text-gold">
                <Check className="w-4 h-4" />
                Picks saved
              </span>
            ) : alreadySubmitted ? (
              <span className="text-fg-muted">
                You submitted. Edit anytime before lock.
              </span>
            ) : (
              <span className="text-fg-muted">
                Save when you&apos;re ready — you can edit until lock.
              </span>
            )}
          </div>
          <button
            type="submit"
            disabled={pending}
            className="inline-flex items-center gap-2 rounded-sm bg-wrestling px-5 py-2.5 text-display tracking-poster text-sm text-white hover:bg-wrestling-ink disabled:opacity-50 transition-colors"
          >
            <Save className="w-4 h-4" />
            {pending ? "Saving…" : alreadySubmitted ? "Update picks" : "Save picks"}
          </button>
        </div>
      )}
    </form>
  );
}

function QuestionRow({
  index,
  question,
  value,
  onChange,
  disabled,
}: {
  index: number;
  question: FormQuestion;
  value: AnswerValue;
  onChange: (v: AnswerValue) => void;
  disabled: boolean;
}) {
  return (
    <li className="rounded-xl bg-bg-raised p-5 ring-1 ring-white/5">
      <div className="flex items-start justify-between gap-3">
        <div className="text-[10px] uppercase tracking-widest text-fg-muted">
          Q{index + 1} · {question.points} pt{question.points === 1 ? "" : "s"}
        </div>
      </div>
      <div className="mt-1 text-lg font-semibold">{question.question_text}</div>
      <div className="mt-4">
        <QuestionInput
          question={question}
          value={value}
          onChange={onChange}
          disabled={disabled}
        />
      </div>
    </li>
  );
}

function QuestionInput({
  question,
  value,
  onChange,
  disabled,
}: {
  question: FormQuestion;
  value: AnswerValue;
  onChange: (v: AnswerValue) => void;
  disabled: boolean;
}) {
  const options = question.options ?? [];

  if (question.question_type === "short_answer") {
    return (
      <input
        type="text"
        value={(value as string) ?? ""}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        placeholder="Type your answer"
        className="w-full rounded-lg bg-bg px-3 py-2 ring-1 ring-white/10 focus:outline-none focus:ring-2 focus:ring-wrestling placeholder:text-fg-muted/50 disabled:opacity-60"
      />
    );
  }

  if (question.question_type === "dropdown") {
    return (
      <select
        value={(value as string) ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
        disabled={disabled}
        className="w-full rounded-lg bg-bg px-3 py-2 ring-1 ring-white/10 focus:outline-none focus:ring-2 focus:ring-wrestling disabled:opacity-60"
      >
        <option value="">Pick one…</option>
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    );
  }

  if (question.question_type === "checkbox") {
    const selected = Array.isArray(value) ? value : [];
    return (
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((opt) => {
          const checked = selected.includes(opt);
          return (
            <label
              key={opt}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 ring-1 cursor-pointer transition ${
                checked
                  ? "bg-wrestling/15 ring-wrestling text-fg"
                  : "bg-bg ring-white/10 hover:ring-white/20"
              } ${disabled ? "opacity-60 cursor-not-allowed" : ""}`}
            >
              <input
                type="checkbox"
                className="accent-wrestling"
                checked={checked}
                disabled={disabled}
                onChange={(e) => {
                  if (e.target.checked) onChange([...selected, opt]);
                  else onChange(selected.filter((v) => v !== opt));
                }}
              />
              <span className="text-sm">{opt}</span>
            </label>
          );
        })}
      </div>
    );
  }

  // multiple_choice (radio)
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {options.map((opt) => {
        const checked = value === opt;
        return (
          <label
            key={opt}
            className={`flex items-center gap-2 rounded-lg px-3 py-2 ring-1 cursor-pointer transition ${
              checked
                ? "bg-wrestling/15 ring-wrestling text-fg"
                : "bg-bg ring-white/10 hover:ring-white/20"
            } ${disabled ? "opacity-60 cursor-not-allowed" : ""}`}
          >
            <input
              type="radio"
              name={question.id}
              className="accent-wrestling"
              value={opt}
              checked={checked}
              disabled={disabled}
              onChange={() => onChange(opt)}
            />
            <span className="text-sm">{opt}</span>
          </label>
        );
      })}
    </div>
  );
}
