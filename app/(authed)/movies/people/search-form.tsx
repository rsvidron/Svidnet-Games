"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import type { TmdbPersonResult } from "@/lib/tmdb";
import Spinner from "@/components/spinner";
import { searchPeople } from "./actions";

export default function PeopleSearchForm() {
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<TmdbPersonResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setError(null);
    startTransition(async () => {
      const r = await searchPeople(query);
      setSearched(true);
      if (!r.ok) {
        setResults([]);
        setError(r.error);
        return;
      }
      setResults(r.items);
    });
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Actor, director, writer…"
            className="w-full rounded-lg bg-bg px-3 py-2 pl-9 placeholder:text-fg-subtle"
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

      {error && <p className="text-sm text-danger">{error}</p>}

      {results.length > 0 ? (
        <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {results.map((p) => (
            <li key={p.id}>
              <Link
                href={`/movies/people/${p.id}`}
                className="card p-3 block hover:ring-accent/40 hover:bg-bg-hover transition-colors"
              >
                <div className="flex gap-3 items-start">
                  {p.profile_path ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`https://image.tmdb.org/t/p/w92${p.profile_path}`}
                      alt=""
                      className="w-12 h-12 rounded-full object-cover ring-1 ring-border shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-accent/15 ring-1 ring-border shrink-0 flex items-center justify-center text-accent text-sm font-semibold">
                      {p.name.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold truncate">{p.name}</div>
                    {p.known_for_department && (
                      <div className="text-[10px] uppercase tracking-wider text-fg-muted font-medium mt-0.5">
                        {p.known_for_department}
                      </div>
                    )}
                  </div>
                </div>
                {p.known_for_titles.length > 0 && (
                  <div className="mt-2 text-xs text-fg-subtle line-clamp-2">
                    {p.known_for_titles.join(" · ")}
                  </div>
                )}
              </Link>
            </li>
          ))}
        </ul>
      ) : searched && !pending ? (
        <div className="card p-8 text-center text-sm text-fg-muted">
          No one found. Try a different spelling.
        </div>
      ) : null}
    </div>
  );
}
