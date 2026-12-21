"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Save, Trash2, Globe2, Lock } from "lucide-react";
import { updateList, deleteList } from "./actions";

export type ListInitialData = {
  id: string;
  title: string;
  description: string | null;
  is_public: boolean;
};

export default function ListEditor({
  initialData,
}: {
  initialData: ListInitialData;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [title, setTitle] = useState(initialData.title);
  const [description, setDescription] = useState(initialData.description ?? "");
  const [isPublic, setIsPublic] = useState(initialData.is_public);

  const [dirty, setDirty] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  function mark() {
    setDirty(true);
    setSavedAt(null);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const r = await updateList({
        list_id: initialData.id,
        title: title.trim(),
        description: description.trim() || null,
        is_public: isPublic,
      });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setDirty(false);
      setSavedAt(new Date());
      router.refresh();
    });
  }

  function handleDelete() {
    if (
      !confirm(
        `Delete "${initialData.title}" and all its picks? This can't be undone.`
      )
    )
      return;
    startTransition(async () => {
      const r = await deleteList(initialData.id);
      if (r && !r.ok) setError(r.error);
    });
  }

  return (
    <section className="card mt-10 p-5 space-y-4">
      <div className="text-xs font-medium uppercase tracking-wider text-fg-muted">
        List settings
      </div>
      <form onSubmit={handleSave} className="space-y-4">
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-fg-muted">Title</span>
          <input
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              mark();
            }}
            required
            className={inputCls}
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-fg-muted">Description</span>
          <textarea
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              mark();
            }}
            rows={2}
            className={inputCls}
          />
        </label>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setIsPublic(true);
              mark();
            }}
            className={`rounded-xl px-3 py-2.5 ring-1 transition-colors text-left ${
              isPublic
                ? "bg-accent/10 ring-accent/60 text-fg"
                : "bg-bg ring-border hover:ring-border-strong text-fg-muted hover:text-fg"
            }`}
          >
            <Globe2 className="w-4 h-4 mb-1" />
            <div className="text-xs font-semibold">Public</div>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPublic(false);
              mark();
            }}
            className={`rounded-xl px-3 py-2.5 ring-1 transition-colors text-left ${
              !isPublic
                ? "bg-accent/10 ring-accent/60 text-fg"
                : "bg-bg ring-border hover:ring-border-strong text-fg-muted hover:text-fg"
            }`}
          >
            <Lock className="w-4 h-4 mb-1" />
            <div className="text-xs font-semibold">Private</div>
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 pt-3 border-t border-border">
          <div className="text-sm">
            {error ? (
              <span className="text-danger">{error}</span>
            ) : dirty ? (
              <span className="text-fg-muted">Unsaved changes.</span>
            ) : savedAt ? (
              <span className="text-success font-medium">Saved.</span>
            ) : (
              <span className="text-fg-subtle">Up to date.</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDelete}
              disabled={pending}
              className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm text-danger hover:bg-danger/10 disabled:opacity-50 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              Delete
            </button>
            <button
              type="submit"
              disabled={pending || !dirty}
              className="btn-primary text-sm"
            >
              <Save className="w-4 h-4" />
              {pending ? "Saving…" : "Save"}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}

const inputCls =
  "w-full rounded-lg bg-bg px-3 py-2 placeholder:text-fg-subtle";
