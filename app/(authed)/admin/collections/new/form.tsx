"use client";

import { useState, useTransition } from "react";
import { Search, Sparkles, Plus } from "lucide-react";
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
          className={`rounded-lg px-3 py-2 ring-1 transition text-left ${
            mode === "seed"
              ? "bg-movie/15 ring-movie"
              : "bg-bg-raised ring-white/10 hover:ring-white/20"
          }`}
        >
          <Sparkles className="w-4 h-4 mb-0.5" />
          <div className="text-sm font-semibold">Seed from TMDB</div>
          <div className="text-xs text-fg-muted">
            Marvel, Pixar, Bond, Star Wars, etc.
          </div>
        </button>
        <button
          type="button"
          onClick={() => setMode("blank")}
          className={`rounded-lg px-3 py-2 ring-1 transition text-left ${
            mode === "blank"
              ? "bg-bg-raised ring-white/40"
              : "bg-bg-raised ring-white/10 hover:ring-white/20"
          }`}
        >
          <Plus className="w-4 h-4 mb-0.5" />
          <div className="text-sm font-semibold">Start blank</div>
          <div className="text-xs text-fg-muted">
            You add titles after creating.
          </div>
        </button>
      </div>

      {error && (
        <p className="text-sm text-wrestling rounded-lg bg-wrestling/5 px-3 py-2 ring-1 ring-wrestling/20">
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
                className="w-full rounded-lg bg-bg-raised px-3 py-2 pl-9 ring-1 ring-white/10 focus:outline-none focus:ring-2 focus:ring-movie placeholder:text-fg-muted/50"
              />
            </div>
            <button
              type="submit"
              disabled={pending || !query.trim()}
              className="rounded-sm bg-movie px-4 py-2 text-display tracking-poster text-sm text-black hover:opacity-90 disabled:opacity-50"
            >
              {pending ? "…" : "Search"}
            </button>
          </form>

          {results.length > 0 && (
            <ul className="space-y-2">
              {results.map((c) => (
                <li
                  key={c.id}
                  className="flex gap-3 rounded-lg bg-bg-raised p-3 ring-1 ring-white/5"
                >
                  {c.poster_path ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`https://image.tmdb.org/t/p/w92${c.poster_path}`}
                      alt=""
                      className="w-12 rounded ring-1 ring-white/10 object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-12 aspect-[2/3] rounded bg-bg ring-1 ring-white/10 shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm">{c.name}</div>
                    {c.overview && (
                      <p className="text-xs text-fg-muted/80 line-clamp-2 mt-0.5">
                        {c.overview}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => handleSeed(c.id)}
                    className="shrink-0 self-center rounded-sm bg-movie px-3 py-1.5 text-xs text-display tracking-poster text-black hover:opacity-90 disabled:opacity-50"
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
          <label className="block space-y-1">
            <span className="text-sm text-fg-muted">
              Title <span className="text-movie">*</span>
            </span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="e.g. Best A24 Films"
              className="w-full rounded-lg bg-bg-raised px-3 py-2 ring-1 ring-white/10 focus:outline-none focus:ring-2 focus:ring-movie placeholder:text-fg-muted/50"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-sm text-fg-muted">Description</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="Optional. One line of context."
              className="w-full rounded-lg bg-bg-raised px-3 py-2 ring-1 ring-white/10 focus:outline-none focus:ring-2 focus:ring-movie placeholder:text-fg-muted/50"
            />
          </label>
          <button
            type="submit"
            disabled={pending || !title.trim()}
            className="w-full rounded-sm bg-movie px-5 py-3 text-display tracking-poster text-sm text-black hover:opacity-90 disabled:opacity-50"
          >
            {pending ? "Creating…" : "Create blank collection"}
          </button>
        </form>
      )}
    </div>
  );
}
