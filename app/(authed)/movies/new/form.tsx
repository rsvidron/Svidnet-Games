"use client";

import { useState, useTransition } from "react";
import { Globe2, Lock } from "lucide-react";
import { createList } from "./actions";

export default function NewListForm() {
  const [pending, startTransition] = useTransition();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const r = await createList({
        title: title.trim(),
        description: description.trim() || null,
        is_public: isPublic,
      });
      if (!r.ok) setError(r.error);
      // success path redirects on the server
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <label className="block space-y-1.5">
        <span className="text-xs font-medium text-fg-muted">
          Title <span className="text-danger">*</span>
        </span>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          placeholder="Best movies of 2026"
          className={inputCls}
        />
      </label>
      <label className="block space-y-1.5">
        <span className="text-xs font-medium text-fg-muted">Description</span>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          placeholder="Optional. A sentence of context."
          className={inputCls}
        />
      </label>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setIsPublic(true)}
          className={`rounded-xl px-4 py-3 ring-1 transition-colors text-left ${
            isPublic
              ? "bg-accent/10 ring-accent/60 text-fg"
              : "bg-bg-raised ring-border hover:ring-border-strong hover:bg-bg-hover text-fg-muted hover:text-fg"
          }`}
        >
          <Globe2 className="w-4 h-4 mb-1" />
          <div className="text-sm font-semibold">Public</div>
          <div className="text-xs text-fg-muted mt-0.5">
            Anyone signed in can see.
          </div>
        </button>
        <button
          type="button"
          onClick={() => setIsPublic(false)}
          className={`rounded-xl px-4 py-3 ring-1 transition-colors text-left ${
            !isPublic
              ? "bg-accent/10 ring-accent/60 text-fg"
              : "bg-bg-raised ring-border hover:ring-border-strong hover:bg-bg-hover text-fg-muted hover:text-fg"
          }`}
        >
          <Lock className="w-4 h-4 mb-1" />
          <div className="text-sm font-semibold">Private</div>
          <div className="text-xs text-fg-muted mt-0.5">Just you for now.</div>
        </button>
      </div>

      {error && <p className="text-sm text-danger">{error}</p>}

      <button
        type="submit"
        disabled={pending || !title.trim()}
        className="btn-primary w-full py-3"
      >
        {pending ? "Creating…" : "Create list"}
      </button>
    </form>
  );
}

const inputCls =
  "w-full rounded-lg bg-bg-raised px-3 py-2 placeholder:text-fg-subtle";
