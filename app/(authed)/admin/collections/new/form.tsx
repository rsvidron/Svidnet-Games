"use client";

import { useState, useTransition } from "react";
import { Search, Sparkles, Plus } from "lucide-react";
import Spinner from "@/components/spinner";
import {
  searchCollections,
  createCollectionFromTmdb,
  createBlankCollection,
} from "../actions";
import type { TmdbCollectionSummary } from "@/lib/tmdb";

export default function NewCollectionForm() {
  const [pending, startTransition] = useTransition();

  // Tab / mode
  const [mode, setMode] = useState<"seed" | "blank">("seed");

  // TMDB seed path
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<TmdbCollectionSummary[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Blank path
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!query.trim()) return;
    startTransition(async () => {
      const r = await searchCollections(query);
      if (!r.ok) {
        setError(r.error);
        setResults([]);
        return;
      }
      setResults(r.items);
    });
  }

  function handleSeed(tmdbId: number) {
    startTransition(async () => {
      const r = await createCollectionFromTmdb(String(tmdbId));
      if (r && !r.ok) setError(r.error);
      // Success redirects on the server.
    });
  }

  function handleBlank(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const r = await createBlankCollection({
        title: title.trim(),
        description: description.trim() || null,
      });
      if (r && !r.ok) setError(r.error);
    });
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setMode("seed")}
          className={`rounded-xl px-3 py-3 ring-1 transition-colors text-left ${
            mode === "seed"
              ? "bg-accent/10 ring-accent/60 text-fg"
              : "bg-bg-raised ring-border hover:ring-border-strong hover:bg-bg-hover text-fg-muted hover:text-fg"
          }`}
        >
          <Sparkles className="w-4 h-4 mb-1" />
          <div className="text-sm font-semibold">Seed from TMDB</div>
          <div className="text-xs text-fg-muted mt-0.5">
            Marvel, Pixar, Bond, Star Wars, etc.
          </div>
        </button>
        <button
          type="button"
          onClick={() => setMode("blank")}
          className={`rounded-xl px-3 py-3 ring-1 transition-colors text-left ${
            mode === "blank"
              ? "bg-accent/10 ring-accent/60 text-fg"
              : "bg-bg-raised ring-border hover:ring-border-strong hover:bg-bg-hover text-fg-muted hover:text-fg"
          }`}
        >
          <Plus className="w-4 h-4 mb-1" />
          <div className="text-sm font-semibold">Start blank</div>
          <div className="text-xs text-fg-muted mt-0.5">
            You add titles after creating.
          </div>
        </button>
      </div>

      {error && (
        <p className="text-sm text-danger rounded-lg bg-danger/10 px-3 py-2 ring-1 ring-danger/30">
          {error}
        </p>
      )}

      {mode === "seed" ? (
        <div className="space-y-4">
          <form onSubmit={handleSearch} className="flex items-center gap-2">
            <div className="flex-1 relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search TMDB franchises (e.g. Toy Story, Marvel, 007)"
                className="w-full rounded-lg bg-bg-raised px-3 py-2 pl-9 placeholder:text-fg-subtle"
              />
            </div>
            <button
              type="submit"
              disabled={pending || !query.trim()}
              className="btn-primary text-sm min-w-[5.5rem]"
            >
              {pending ? (
                <>
                  <Spinner size="sm" />
                  Searching
                </>
              ) : (
                "Search"
              )}
            </button>
          </form>

          {results.length > 0 && (
            <ul className="space-y-2">
              {results.map((c) => (
                <li key={c.id} className="card p-3 flex gap-3">
                  {c.poster_path ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`https://image.tmdb.org/t/p/w92${c.poster_path}`}
                      alt=""
                      className="w-12 rounded ring-1 ring-border object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-12 aspect-[2/3] rounded bg-poster-fallback ring-1 ring-border shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm truncate">
                      {c.name}
                    </div>
                    {c.overview && (
                      <p className="text-xs text-fg-subtle line-clamp-2 mt-0.5">
                        {c.overview}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => handleSeed(c.id)}
                    className="shrink-0 self-center inline-flex items-center rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-strong disabled:opacity-50 transition-colors"
                  >
                    Use this
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <form onSubmit={handleBlank} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-fg-muted">
              Title <span className="text-danger">*</span>
            </span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="e.g. Best A24 Films"
              className="w-full rounded-lg bg-bg-raised px-3 py-2 placeholder:text-fg-subtle"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-fg-muted">Description</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="Optional. One line of context."
              className="w-full rounded-lg bg-bg-raised px-3 py-2 placeholder:text-fg-subtle"
            />
          </label>
          <button
            type="submit"
            disabled={pending || !title.trim()}
            className="btn-primary w-full py-3"
          >
            {pending ? "Creating…" : "Create blank collection"}
          </button>
        </form>
      )}
    </div>
  );
}
