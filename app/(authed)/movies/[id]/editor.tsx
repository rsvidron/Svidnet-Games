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
    <section className="mt-10 rounded-xl bg-bg-raised p-5 ring-1 ring-white/5 space-y-4">
      <div className="text-display text-xs tracking-poster text-fg-muted">
        List settings
      </div>
      <form onSubmit={handleSave} className="space-y-4">
        <label className="block space-y-1">
          <span className="text-sm text-fg-muted">Title</span>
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
        <label className="block space-y-1">
          <span className="text-sm text-fg-muted">Description</span>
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
            className={`rounded-lg px-3 py-2 ring-1 transition text-left ${
              isPublic
                ? "bg-movie/15 ring-movie"
                : "bg-bg ring-white/10 hover:ring-white/20"
            }`}
          >
            <Globe2 className="w-4 h-4 mb-0.5" />
            <div className="text-xs font-semibold">Public</div>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPublic(false);
              mark();
            }}
            className={`rounded-lg px-3 py-2 ring-1 transition text-left ${
              !isPublic
                ? "bg-bg ring-white/40"
                : "bg-bg ring-white/10 hover:ring-white/20"
            }`}
          >
            <Lock className="w-4 h-4 mb-0.5" />
            <div className="text-xs font-semibold">Private</div>
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/5">
          <div className="text-sm">
            {error ? (
              <span className="text-wrestling">{error}</span>
            ) : dirty ? (
              <span className="text-fg-muted">Unsaved changes.</span>
            ) : savedAt ? (
              <span className="text-movie">Saved.</span>
            ) : (
              <span className="text-fg-muted/60">Up to date.</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDelete}
              disabled={pending}
              className="inline-flex items-center gap-1 rounded-sm px-3 py-2 text-sm text-wrestling hover:bg-wrestling/10 disabled:opacity-50 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              Delete
            </button>
            <button
              type="submit"
              disabled={pending || !dirty}
              className="inline-flex items-center gap-2 rounded-sm bg-movie px-4 py-2 text-display tracking-poster text-sm text-black hover:opacity-90 disabled:opacity-50 transition-opacity"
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
  "w-full rounded-lg bg-bg px-3 py-2 ring-1 ring-white/10 focus:outline-none focus:ring-2 focus:ring-movie placeholder:text-fg-muted/50";
