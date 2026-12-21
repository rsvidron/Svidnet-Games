"use client";

import { useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { createEvent, type CreateEventInput } from "./actions";

type QuestionType = "short_answer" | "multiple_choice" | "dropdown" | "checkbox";

type QuestionDraft = {
  question_text: string;
  question_type: QuestionType;
  options: string[];
  points: number;
};

function newQuestion(): QuestionDraft {
  return {
    question_text: "",
    question_type: "multiple_choice",
    options: ["", ""],
    points: 1,
  };
}

export default function NewEventForm() {
  const [isPending, startTransition] = useTransition();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [lockAt, setLockAt] = useState("");
  const [questions, setQuestions] = useState<QuestionDraft[]>([newQuestion()]);

  const [error, setError] = useState<string | null>(null);

  function updateQuestion(idx: number, patch: Partial<QuestionDraft>) {
    setQuestions((qs) =>
      qs.map((q, i) => (i === idx ? { ...q, ...patch } : q))
    );
  }

  function updateOption(qIdx: number, oIdx: number, value: string) {
    setQuestions((qs) =>
      qs.map((q, i) =>
        i === qIdx
          ? { ...q, options: q.options.map((o, j) => (j === oIdx ? value : o)) }
          : q
      )
    );
  }

  function addOption(qIdx: number) {
    setQuestions((qs) =>
      qs.map((q, i) => (i === qIdx ? { ...q, options: [...q.options, ""] } : q))
    );
  }

  function removeOption(qIdx: number, oIdx: number) {
    setQuestions((qs) =>
      qs.map((q, i) =>
        i === qIdx
          ? { ...q, options: q.options.filter((_, j) => j !== oIdx) }
          : q
      )
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const input: CreateEventInput = {
      title: title.trim(),
      description: description.trim() || null,
      image_url: imageUrl.trim() || null,
      event_date: eventDate ? new Date(eventDate).toISOString() : null,
      lock_at: lockAt ? new Date(lockAt).toISOString() : null,
      questions: questions.map((q) => ({
        question_text: q.question_text.trim(),
        question_type: q.question_type,
        options:
          q.question_type === "short_answer"
            ? []
            : q.options.map((o) => o.trim()).filter(Boolean),
        points: q.points,
      })),
    };

    startTransition(async () => {
      const result = await createEvent(input);
      if (!result.ok) {
        setError(result.error);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <fieldset className="space-y-4 rounded-xl bg-bg-raised p-6 ring-1 ring-white/5">
        <legend className="text-sm font-semibold uppercase tracking-wider text-fg-muted px-2">
          Event details
        </legend>
        <Field label="Title" required>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            placeholder="WWE Royal Rumble 2026"
            className={inputCls}
          />
        </Field>
        <Field label="Description">
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            placeholder="Optional. Short blurb."
            className={inputCls}
          />
        </Field>
        <Field label="Poster image URL">
          <input
            type="url"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="https://…"
            className={inputCls}
          />
        </Field>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Event date & time">
            <input
              type="datetime-local"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field
            label="Lock predictions at"
            hint="Submissions close at this time. Usually ~15 min before bell."
          >
            <input
              type="datetime-local"
              value={lockAt}
              onChange={(e) => setLockAt(e.target.value)}
              className={inputCls}
            />
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-sm font-semibold uppercase tracking-wider text-fg-muted px-2 mb-2">
          Questions
        </legend>
        <div className="space-y-4">
          {questions.map((q, idx) => (
            <QuestionRow
              key={idx}
              index={idx}
              question={q}
              onChange={(patch) => updateQuestion(idx, patch)}
              onOptionChange={(oIdx, v) => updateOption(idx, oIdx, v)}
              onAddOption={() => addOption(idx)}
              onRemoveOption={(oIdx) => removeOption(idx, oIdx)}
              onRemove={
                questions.length > 1
                  ? () =>
                      setQuestions((qs) => qs.filter((_, i) => i !== idx))
                  : undefined
              }
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() =>
            setQuestions((qs) => [...qs, newQuestion()])
          }
          className="inline-flex items-center gap-1 rounded-lg bg-bg-raised px-3 py-2 text-sm font-semibold ring-1 ring-white/10 hover:ring-brand"
        >
          <Plus className="w-4 h-4" /> Add question
        </button>
      </fieldset>

      {error && (
        <p className="text-wrestling text-sm" role="alert">
          {error}
        </p>
      )}

      <div className="flex justify-end gap-3">
        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-wrestling px-5 py-2 font-semibold text-white hover:opacity-90 disabled:opacity-50 transition-opacity"
        >
          {isPending ? "Creating…" : "Create event"}
        </button>
      </div>
    </form>
  );
}

const inputCls =
  "w-full rounded-lg bg-bg px-3 py-2 ring-1 ring-white/10 focus:outline-none focus:ring-2 focus:ring-brand placeholder:text-fg-muted/50";

function Field({
  label,
  hint,
  required,
  children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-sm text-fg-muted">
        {label}
        {required && <span className="text-wrestling"> *</span>}
      </span>
      {children}
      {hint && <span className="block text-xs text-fg-muted/70">{hint}</span>}
    </label>
  );
}

function QuestionRow({
  index,
  question,
  onChange,
  onOptionChange,
  onAddOption,
  onRemoveOption,
  onRemove,
}: {
  index: number;
  question: QuestionDraft;
  onChange: (patch: Partial<QuestionDraft>) => void;
  onOptionChange: (oIdx: number, value: string) => void;
  onAddOption: () => void;
  onRemoveOption: (oIdx: number) => void;
  onRemove?: () => void;
}) {
  const needsOptions = question.question_type !== "short_answer";

  return (
    <div className="rounded-xl bg-bg-raised p-5 ring-1 ring-white/5 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="text-sm font-semibold text-fg-muted">
          Question {index + 1}
        </div>
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="text-fg-muted hover:text-wrestling"
            aria-label="Remove question"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
      <Field label="Question" required>
        <input
          type="text"
          value={question.question_text}
          onChange={(e) => onChange({ question_text: e.target.value })}
          required
          placeholder="Who wins the Men's Royal Rumble?"
          className={inputCls}
        />
      </Field>
      <div className="grid sm:grid-cols-3 gap-3">
        <Field label="Type">
          <select
            value={question.question_type}
            onChange={(e) =>
              onChange({ question_type: e.target.value as QuestionType })
            }
            className={inputCls}
          >
            <option value="multiple_choice">Multiple choice (one answer)</option>
            <option value="dropdown">Dropdown (one answer)</option>
            <option value="checkbox">Checkbox (multiple answers)</option>
            <option value="short_answer">Short answer (text)</option>
          </select>
        </Field>
        <Field label="Points">
          <input
            type="number"
            min={1}
            max={100}
            value={question.points}
            onChange={(e) =>
              onChange({ points: Math.max(1, Number(e.target.value) || 1) })
            }
            className={inputCls}
          />
        </Field>
      </div>

      {needsOptions && (
        <div className="space-y-2">
          <div className="text-sm text-fg-muted">Options</div>
          {question.options.map((opt, oIdx) => (
            <div key={oIdx} className="flex items-center gap-2">
              <input
                type="text"
                value={opt}
                onChange={(e) => onOptionChange(oIdx, e.target.value)}
                placeholder={`Option ${oIdx + 1}`}
                className={inputCls}
              />
              {question.options.length > 2 && (
                <button
                  type="button"
                  onClick={() => onRemoveOption(oIdx)}
                  className="text-fg-muted hover:text-wrestling"
                  aria-label="Remove option"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            onClick={onAddOption}
            className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg"
          >
            <Plus className="w-4 h-4" /> Add option
          </button>
        </div>
      )}
    </div>
  );
}
