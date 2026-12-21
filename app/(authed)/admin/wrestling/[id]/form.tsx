"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Save, AlertTriangle } from "lucide-react";
import { updateEvent, deleteEvent, type UpdateEventInput } from "./actions";

type QuestionType =
  | "short_answer"
  | "multiple_choice"
  | "dropdown"
  | "checkbox";

type AnswerValue = string | string[] | null;

export type QuestionDraft = {
  id?: string;
  question_text: string;
  question_type: QuestionType;
  options: string[];
  correct_answer: AnswerValue;
  points: number;
};

export type EventInitialData = {
  id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  event_date: string | null;
  lock_at: string | null;
  questions: QuestionDraft[];
};

export default function EditEventForm({
  initialData,
}: {
  initialData: EventInitialData;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [title, setTitle] = useState(initialData.title);
  const [description, setDescription] = useState(initialData.description ?? "");
  const [imageUrl, setImageUrl] = useState(initialData.image_url ?? "");
  const [eventDate, setEventDate] = useState(toLocalInput(initialData.event_date));
  const [lockAt, setLockAt] = useState(toLocalInput(initialData.lock_at));
  const [questions, setQuestions] = useState<QuestionDraft[]>(
    initialData.questions.length ? initialData.questions : [blankQuestion()]
  );

  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  function markDirty() {
    setDirty(true);
    setSavedAt(null);
  }

  function updateQuestion(idx: number, patch: Partial<QuestionDraft>) {
    markDirty();
    setQuestions((qs) =>
      qs.map((q, i) => (i === idx ? { ...q, ...patch } : q))
    );
  }

  function updateOption(qIdx: number, oIdx: number, value: string) {
    markDirty();
    setQuestions((qs) =>
      qs.map((q, i) => {
        if (i !== qIdx) return q;
        const nextOptions = q.options.map((o, j) =>
          j === oIdx ? value : o
        );
        // If the renamed option was the (or a) correct answer, update it too.
        const prev = q.options[oIdx];
        let correct: AnswerValue = q.correct_answer;
        if (typeof correct === "string" && correct === prev) correct = value;
        if (Array.isArray(correct)) {
          correct = correct.map((c) => (c === prev ? value : c));
        }
        return { ...q, options: nextOptions, correct_answer: correct };
      })
    );
  }

  function addOption(qIdx: number) {
    markDirty();
    setQuestions((qs) =>
      qs.map((q, i) =>
        i === qIdx ? { ...q, options: [...q.options, ""] } : q
      )
    );
  }

  function removeOption(qIdx: number, oIdx: number) {
    markDirty();
    setQuestions((qs) =>
      qs.map((q, i) => {
        if (i !== qIdx) return q;
        const removed = q.options[oIdx];
        const nextOptions = q.options.filter((_, j) => j !== oIdx);
        let correct: AnswerValue = q.correct_answer;
        if (typeof correct === "string" && correct === removed) correct = null;
        if (Array.isArray(correct)) {
          correct = correct.filter((c) => c !== removed);
          if (correct.length === 0) correct = null;
        }
        return { ...q, options: nextOptions, correct_answer: correct };
      })
    );
  }

  function changeQuestionType(idx: number, type: QuestionType) {
    markDirty();
    setQuestions((qs) =>
      qs.map((q, i) => {
        if (i !== idx) return q;
        // Reset correct_answer when the type changes — different shape.
        return { ...q, question_type: type, correct_answer: null };
      })
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const input: UpdateEventInput = {
      event_id: initialData.id,
      title: title.trim(),
      description: description.trim() || null,
      image_url: imageUrl.trim() || null,
      event_date: eventDate ? new Date(eventDate).toISOString() : null,
      lock_at: lockAt ? new Date(lockAt).toISOString() : null,
      questions: questions.map((q) => ({
        id: q.id,
        question_text: q.question_text.trim(),
        question_type: q.question_type,
        options:
          q.question_type === "short_answer"
            ? []
            : q.options.map((o) => o.trim()).filter(Boolean),
        correct_answer: q.correct_answer,
        points: q.points,
      })),
    };

    startTransition(async () => {
      const result = await updateEvent(input);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSavedAt(new Date());
      setDirty(false);
      router.refresh();
    });
  }

  function handleDelete() {
    if (
      !confirm(
        `Delete "${initialData.title}" and all of its questions, submissions, comments, and reactions? This cannot be undone.`
      )
    ) {
      return;
    }
    startTransition(async () => {
      const result = await deleteEvent(initialData.id);
      if (result && !result.ok) {
        setError(result.error);
      }
      // Success path redirects on the server; the client never gets a result.
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <fieldset className="space-y-4 rounded-xl bg-bg-raised p-6 ring-1 ring-white/5">
        <legend className="text-display text-xs tracking-poster text-fg-muted px-2">
          Event details
        </legend>
        <Field label="Title" required>
          <input
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              markDirty();
            }}
            required
            className={inputCls}
          />
        </Field>
        <Field label="Description">
          <textarea
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              markDirty();
            }}
            rows={3}
            className={inputCls}
          />
        </Field>
        <Field label="Poster image URL">
          <input
            type="url"
            value={imageUrl}
            onChange={(e) => {
              setImageUrl(e.target.value);
              markDirty();
            }}
            placeholder="https://…"
            className={inputCls}
          />
        </Field>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Event date & time">
            <input
              type="datetime-local"
              value={eventDate}
              onChange={(e) => {
                setEventDate(e.target.value);
                markDirty();
              }}
              className={inputCls}
            />
          </Field>
          <Field
            label="Lock predictions at"
            hint="Submissions close at this time."
          >
            <input
              type="datetime-local"
              value={lockAt}
              onChange={(e) => {
                setLockAt(e.target.value);
                markDirty();
              }}
              className={inputCls}
            />
          </Field>
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-display text-xs tracking-poster text-fg-muted px-2 mb-3">
          Questions
        </legend>
        <div className="space-y-4">
          {questions.map((q, idx) => (
            <QuestionRow
              key={q.id ?? `new-${idx}`}
              index={idx}
              question={q}
              onChange={(patch) => updateQuestion(idx, patch)}
              onTypeChange={(t) => changeQuestionType(idx, t)}
              onOptionChange={(oIdx, v) => updateOption(idx, oIdx, v)}
              onAddOption={() => addOption(idx)}
              onRemoveOption={(oIdx) => removeOption(idx, oIdx)}
              onRemove={
                questions.length > 1
                  ? () => {
                      markDirty();
                      setQuestions((qs) => qs.filter((_, i) => i !== idx));
                    }
                  : undefined
              }
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            markDirty();
            setQuestions((qs) => [...qs, blankQuestion()]);
          }}
          className="mt-4 inline-flex items-center gap-1 rounded-lg bg-bg-raised px-3 py-2 text-sm font-semibold ring-1 ring-white/10 hover:ring-wrestling"
        >
          <Plus className="w-4 h-4" /> Add question
        </button>
      </fieldset>

      <div className="sticky bottom-4 flex items-center justify-between gap-4 rounded-xl bg-bg-raised p-4 ring-1 ring-white/10 backdrop-blur">
        <div className="text-sm">
          {error ? (
            <span className="text-wrestling">{error}</span>
          ) : dirty ? (
            <span className="text-fg-muted">Unsaved changes.</span>
          ) : savedAt ? (
            <span className="text-gold">Saved.</span>
          ) : (
            <span className="text-fg-muted/60">Up to date.</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDelete}
            disabled={isPending}
            className="inline-flex items-center gap-1 rounded-sm px-3 py-2 text-sm text-wrestling hover:bg-wrestling/10 disabled:opacity-50 transition-colors"
          >
            <AlertTriangle className="w-4 h-4" />
            Delete
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex items-center gap-2 rounded-sm bg-wrestling px-5 py-2.5 text-display tracking-poster text-sm text-white hover:bg-wrestling-ink disabled:opacity-50 transition-colors"
          >
            <Save className="w-4 h-4" />
            {isPending ? "Saving…" : "Save changes"}
          </button>
        </div>
      </div>
    </form>
  );
}

function blankQuestion(): QuestionDraft {
  return {
    question_text: "",
    question_type: "multiple_choice",
    options: ["", ""],
    correct_answer: null,
    points: 1,
  };
}

function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  // YYYY-MM-DDTHH:MM in local time, which <input type="datetime-local"> expects.
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

const inputCls =
  "w-full rounded-lg bg-bg px-3 py-2 ring-1 ring-white/10 focus:outline-none focus:ring-2 focus:ring-wrestling placeholder:text-fg-muted/50";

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
  onTypeChange,
  onOptionChange,
  onAddOption,
  onRemoveOption,
  onRemove,
}: {
  index: number;
  question: QuestionDraft;
  onChange: (patch: Partial<QuestionDraft>) => void;
  onTypeChange: (type: QuestionType) => void;
  onOptionChange: (oIdx: number, value: string) => void;
  onAddOption: () => void;
  onRemoveOption: (oIdx: number) => void;
  onRemove?: () => void;
}) {
  const needsOptions = question.question_type !== "short_answer";

  return (
    <div className="rounded-xl bg-bg-raised p-5 ring-1 ring-white/5 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="text-[10px] uppercase tracking-widest text-fg-muted">
          Q{index + 1}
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
          className={inputCls}
        />
      </Field>
      <div className="grid sm:grid-cols-3 gap-3">
        <Field label="Type">
          <select
            value={question.question_type}
            onChange={(e) => onTypeChange(e.target.value as QuestionType)}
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

      <div className="pt-2 border-t border-white/5">
        <Field
          label="Correct answer"
          hint="Optional while you're setting up. Needed before grading."
        >
          <CorrectAnswerInput
            question={question}
            value={question.correct_answer}
            onChange={(v) => onChange({ correct_answer: v })}
          />
        </Field>
      </div>
    </div>
  );
}

function CorrectAnswerInput({
  question,
  value,
  onChange,
}: {
  question: QuestionDraft;
  value: AnswerValue;
  onChange: (v: AnswerValue) => void;
}) {
  const options = question.options.filter(Boolean);

  if (question.question_type === "short_answer") {
    return (
      <input
        type="text"
        value={(value as string) ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
        placeholder="e.g. Cody Rhodes"
        className={inputCls}
      />
    );
  }

  if (question.question_type === "checkbox") {
    const selected = Array.isArray(value) ? value : [];
    if (options.length === 0) {
      return <div className="text-xs text-fg-muted">Add options first.</div>;
    }
    return (
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((opt) => {
          const checked = selected.includes(opt);
          return (
            <label
              key={opt}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 ring-1 cursor-pointer transition ${
                checked
                  ? "bg-gold/15 ring-gold text-fg"
                  : "bg-bg ring-white/10 hover:ring-white/20"
              }`}
            >
              <input
                type="checkbox"
                className="accent-gold"
                checked={checked}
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

  // multiple_choice or dropdown — single select from options.
  if (options.length === 0) {
    return <div className="text-xs text-fg-muted">Add options first.</div>;
  }
  return (
    <select
      value={(value as string) ?? ""}
      onChange={(e) => onChange(e.target.value || null)}
      className={inputCls}
    >
      <option value="">— not set —</option>
      {options.map((opt) => (
        <option key={opt} value={opt}>
          {opt}
        </option>
      ))}
    </select>
  );
}
