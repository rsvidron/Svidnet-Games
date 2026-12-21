"use client";

import { useState, useEffect, useRef, useTransition } from "react";
import Link from "next/link";
import { Search, X, Film, Tv } from "lucide-react";
import { searchTmdb } from "./library/actions";
import type { TmdbResult } from "@/lib/tmdb";

export default function TitleSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<TmdbResult[]>([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const rootRef = useRef<HTMLDivElement>(null);
  const seqRef = useRef(0);

  // Debounced search. The seqRef guards against out-of-order responses.
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setError(null);
      return;
    }
    const seq = ++seqRef.current;
    const t = setTimeout(() => {
      startTransition(async () => {
        const r = await searchTmdb(trimmed);
        if (seq !== seqRef.current) return;
        if (!r.ok) {
          setError(r.error);
          setResults([]);
          return;
        }
        setError(null);
        setResults(r.items);
      });
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  // Click outside / Escape closes the dropdown.
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (!rootRef.current) return;
      if (!rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  const showDropdown =
    open && query.trim().length >= 2 && (results.length > 0 || error || pending);

  return (
    <div ref={rootRef} className="relative">
      <div className="relative">
        <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-fg-muted" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder="Look up any movie or TV show…"
          className="w-full rounded-xl bg-bg-raised px-4 py-3.5 pl-12 pr-10 ring-1 ring-white/10 focus:outline-none focus:ring-2 focus:ring-movie placeholder:text-fg-muted/60 text-base"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setResults([]);
            }}
            aria-label="Clear"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-fg-muted hover:text-fg p-1"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {showDropdown && (
        <div className="absolute z-20 mt-2 w-full rounded-xl bg-bg-raised ring-1 ring-white/10 shadow-xl overflow-hidden">
          {pending && results.length === 0 && (
            <div className="p-4 text-sm text-fg-muted">Searching…</div>
          )}
          {error && (
            <div className="p-4 text-sm text-wrestling">{error}</div>
          )}
          {results.length > 0 && (
            <ul className="max-h-[70vh] overflow-y-auto">
              {results.map((r) => {
                const Icon = r.media_type === "tv" ? Tv : Film;
                return (
                  <li key={`${r.media_type}:${r.tmdb_id}`}>
                    <Link
                      href={`/movies/title/${r.media_type}/${r.tmdb_id}`}
                      onClick={() => setOpen(false)}
                      className="flex gap-3 items-center p-3 hover:bg-white/5 transition"
                    >
                      {r.poster_path ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={`https://image.tmdb.org/t/p/w92${r.poster_path}`}
                          alt=""
                          className="w-10 rounded ring-1 ring-white/10 object-cover shrink-0"
                        />
                      ) : (
                        <div className="w-10 aspect-[2/3] rounded bg-bg ring-1 ring-white/10 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold truncate text-sm">
                          {r.title}
                        </div>
                        <div className="text-[10px] uppercase tracking-wider text-fg-muted flex items-center gap-1 mt-0.5">
                          <Icon className="w-3 h-3" />
                          {r.media_type === "tv" ? "TV" : "Movie"}
                          {r.release_year ? ` · ${r.release_year}` : ""}
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
