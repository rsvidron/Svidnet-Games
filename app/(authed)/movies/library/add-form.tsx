"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search, Plus } from "lucide-react";
import type { TmdbResult } from "@/lib/tmdb";
import { searchTmdb, addReview } from "./actions";

export default function AddForm({
  existingKeys,
}: {
  existingKeys: string[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<TmdbResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [addedKeys, setAddedKeys] = useState<Set<string>>(
    () => new Set(existingKeys)
  );

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!query.trim()) return;
    startTransition(async () => {
      const r = await searchTmdb(query);
      if (!r.ok) {
        setError(r.error);
        setResults([]);
        return;
      }
      setResults(r.items);
    });
  }

  function handleAdd(item: TmdbResult) {
    const key = `${item.media_type}:${item.tmdb_id}`;
    startTransition(async () => {
      const r = await addReview({ ...item, status: "watchlist" });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setAddedKeys((prev) => new Set(prev).add(key));
      router.refresh();
    });
  }

  return (
    <section className="rounded-xl bg-bg-raised p-5 ring-1 ring-white/5">
      <div className="text-display text-xs tracking-poster text-fg-muted mb-3">
        Add to your library
      </div>
      <form onSubmit={handleSearch} className="flex items-center gap-2">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search TMDB…"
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

      {error && <p className="mt-3 text-sm text-wrestling">{error}</p>}

      {results.length > 0 && (
        <ul className="mt-4 space-y-2">
          {results.map((r) => {
            const key = `${r.media_type}:${r.tmdb_id}`;
            const added = addedKeys.has(key);
            return (
              <li
                key={key}
                className="flex gap-3 rounded-lg bg-bg p-2 ring-1 ring-white/5"
              >
                {r.poster_path ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`https://image.tmdb.org/t/p/w92${r.poster_path}`}
                    alt=""
                    className="w-10 rounded ring-1 ring-white/10 object-cover shrink-0"
                  />
                ) : (
                  <div className="w-10 aspect-[2/3] rounded bg-bg-raised ring-1 ring-white/10 shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold truncate">{r.title}</div>
                  <div className="text-xs text-fg-muted">
                    {r.release_year ?? "—"} ·{" "}
                    {r.media_type === "tv" ? "TV" : "Movie"}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={pending || added}
                  onClick={() => handleAdd(r)}
                  className="shrink-0 self-center inline-flex items-center gap-1 rounded-sm bg-movie px-3 py-1.5 text-xs text-display tracking-poster text-black hover:opacity-90 disabled:opacity-40"
                >
                  {added ? "Added" : (<><Plus className="w-3 h-3" /> Watchlist</>)}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
