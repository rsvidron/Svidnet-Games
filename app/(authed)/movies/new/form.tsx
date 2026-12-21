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
      <label className="block space-y-1">
        <span className="text-sm text-fg-muted">
          Title <span className="text-movie">*</span>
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
      <label className="block space-y-1">
        <span className="text-sm text-fg-muted">Description</span>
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
          className={`rounded-lg px-4 py-3 ring-1 transition text-left ${
            isPublic
              ? "bg-movie/15 ring-movie"
              : "bg-bg-raised ring-white/10 hover:ring-white/20"
          }`}
        >
          <Globe2 className="w-4 h-4 mb-1" />
          <div className="text-sm font-semibold">Public</div>
          <div className="text-xs text-fg-muted">Anyone signed in can see.</div>
        </button>
        <button
          type="button"
          onClick={() => setIsPublic(false)}
          className={`rounded-lg px-4 py-3 ring-1 transition text-left ${
            !isPublic
              ? "bg-bg-raised ring-white/40"
              : "bg-bg-raised ring-white/10 hover:ring-white/20"
          }`}
        >
          <Lock className="w-4 h-4 mb-1" />
          <div className="text-sm font-semibold">Private</div>
          <div className="text-xs text-fg-muted">Just you for now.</div>
        </button>
      </div>

      {error && <p className="text-sm text-wrestling">{error}</p>}

      <button
        type="submit"
        disabled={pending || !title.trim()}
        className="w-full rounded-sm bg-movie px-5 py-3 text-display tracking-poster text-sm text-black hover:opacity-90 disabled:opacity-50 transition-opacity"
      >
        {pending ? "Creating…" : "Create list"}
      </button>
    </form>
  );
}

const inputCls =
  "w-full rounded-lg bg-bg-raised px-3 py-2 ring-1 ring-white/10 focus:outline-none focus:ring-2 focus:ring-movie placeholder:text-fg-muted/50";
