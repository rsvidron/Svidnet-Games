"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import type { TmdbPersonResult } from "@/lib/tmdb";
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
            className="w-full rounded-lg bg-bg px-3 py-2 pl-9 ring-1 ring-white/10 focus:outline-none focus:ring-2 focus:ring-movie placeholder:text-fg-muted/50"
          />
        </div>
        <button
          type="submit"
          disabled={pending || !query.trim()}
          className="rounded-sm bg-movie px-4 py-2 text-display tracking-poster text-sm text-black hover:opacity-90 disabled:opacity-50"
        >
          Search
        </button>
      </form>

      {error && <p className="text-sm text-wrestling">{error}</p>}

      {results.length > 0 ? (
        <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {results.map((p) => (
            <li key={p.id}>
              <Link
                href={`/movies/people/${p.id}`}
                className="block rounded-xl bg-bg-raised p-3 ring-1 ring-white/5 hover:ring-movie/50 transition"
              >
                <div className="flex gap-3 items-start">
                  {p.profile_path ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`https://image.tmdb.org/t/p/w92${p.profile_path}`}
                      alt=""
                      className="w-12 h-12 rounded-full object-cover ring-1 ring-white/10 shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-bg ring-1 ring-white/10 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold truncate">{p.name}</div>
                    {p.known_for_department && (
                      <div className="text-[10px] uppercase tracking-wider text-fg-muted">
                        {p.known_for_department}
                      </div>
                    )}
                  </div>
                </div>
                {p.known_for_titles.length > 0 && (
                  <div className="mt-2 text-xs text-fg-muted line-clamp-2">
                    {p.known_for_titles.join(" · ")}
                  </div>
                )}
              </Link>
            </li>
          ))}
        </ul>
      ) : searched && !pending ? (
        <div className="rounded-xl bg-bg-raised p-8 text-center text-sm text-fg-muted ring-1 ring-white/5">
          No one found. Try a different spelling.
        </div>
      ) : null}
    </div>
  );
}
