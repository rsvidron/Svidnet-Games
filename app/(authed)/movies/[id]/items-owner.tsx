"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search, Plus, Trash2, ChevronUp, ChevronDown } from "lucide-react";
import type { TmdbResult } from "@/lib/tmdb";
import { searchTmdb, addItem, removeItem, moveItem } from "./actions";

export type ListedItem = {
  id: string;
  rank: number;
  tmdb_id: string;
  media_type: "movie" | "tv";
  title: string;
  poster_path: string | null;
  release_year: string | null;
};

export default function ItemsOwnerControls({
  listId,
  items,
}: {
  listId: string;
  items: ListedItem[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<TmdbResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // On-list lookup to show "Added" state and to dedupe searches.
  const onListKeys = new Set(items.map((i) => `${i.media_type}:${i.tmdb_id}`));

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setSearchError(null);
    const q = query.trim();
    if (!q) return;
    setSearching(true);
    startTransition(async () => {
      const r = await searchTmdb(q);
      setSearching(false);
      if (!r.ok) {
        setSearchError(r.error);
        setResults([]);
        return;
      }
      setResults(r.items);
    });
  }

  function handleAdd(item: TmdbResult) {
    startTransition(async () => {
      const r = await addItem({ list_id: listId, ...item });
      if (!r.ok) {
        setSearchError(r.error);
        return;
      }
      router.refresh();
    });
  }

  function handleRemove(itemId: string, title: string) {
    if (!confirm(`Remove "${title}" from the list?`)) return;
    startTransition(async () => {
      await removeItem(itemId);
      router.refresh();
    });
  }

  function handleMove(itemId: string, direction: "up" | "down") {
    startTransition(async () => {
      await moveItem(itemId, direction);
      router.refresh();
    });
  }

  return (
    <>
      {/* Per-item owner controls overlay, rendered as a sibling row. */}
      {items.length > 0 && (
        <ol className="space-y-2 -mt-2">
          {items.map((item, i) => {
            const isFirst = i === 0;
            const isLast = i === items.length - 1;
            return (
              <li
                key={item.id}
                className="rounded-xl bg-bg-raised ring-1 ring-movie/20 p-2 flex items-center gap-2 text-xs text-fg-muted"
              >
                <span>Rank {item.rank}</span>
                <span className="flex-1 truncate">{item.title}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleMove(item.id, "up")}
                    disabled={pending || isFirst}
                    className="p-1 rounded hover:bg-white/10 disabled:opacity-30"
                    aria-label="Move up"
                  >
                    <ChevronUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMove(item.id, "down")}
                    disabled={pending || isLast}
                    className="p-1 rounded hover:bg-white/10 disabled:opacity-30"
                    aria-label="Move down"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemove(item.id, item.title)}
                    disabled={pending}
                    className="p-1 rounded hover:bg-wrestling/10 text-fg-muted hover:text-wrestling disabled:opacity-30"
                    aria-label="Remove"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {/* Search + add */}
      <section className="mt-6 rounded-xl bg-bg-raised p-5 ring-1 ring-white/5">
        <div className="text-display text-xs tracking-poster text-fg-muted mb-3">
          Add picks
        </div>
        <form onSubmit={handleSearch} className="flex items-center gap-2">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search TMDB for a movie or show…"
              className="w-full rounded-lg bg-bg px-3 py-2 pl-9 ring-1 ring-white/10 focus:outline-none focus:ring-2 focus:ring-movie placeholder:text-fg-muted/50"
            />
          </div>
          <button
            type="submit"
            disabled={searching || pending || !query.trim()}
            className="rounded-sm bg-movie px-4 py-2 text-display tracking-poster text-sm text-black hover:opacity-90 disabled:opacity-50 transition-opacity"
          >
            {searching ? "Searching…" : "Search"}
          </button>
        </form>

        {searchError && (
          <p className="mt-3 text-sm text-wrestling">{searchError}</p>
        )}

        {results.length > 0 && (
          <ul className="mt-4 space-y-2">
            {results.map((r) => {
              const added = onListKeys.has(`${r.media_type}:${r.tmdb_id}`);
              return (
                <li
                  key={`${r.media_type}:${r.tmdb_id}`}
                  className="flex gap-3 rounded-lg bg-bg p-2 ring-1 ring-white/5"
                >
                  {r.poster_path ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`https://image.tmdb.org/t/p/w92${r.poster_path}`}
                      alt=""
                      className="w-12 rounded ring-1 ring-white/10 object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-12 aspect-[2/3] rounded bg-bg-raised ring-1 ring-white/10 shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm truncate">
                      {r.title}
                    </div>
                    <div className="text-xs text-fg-muted">
                      {r.release_year ?? "—"} · {r.media_type === "tv" ? "TV" : "Movie"}
                    </div>
                    {r.overview && (
                      <p className="text-xs text-fg-muted/80 line-clamp-2 mt-0.5">
                        {r.overview}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={pending || added}
                    onClick={() => handleAdd(r)}
                    className="shrink-0 inline-flex items-center gap-1 rounded-sm bg-movie px-3 py-1.5 text-xs text-display tracking-poster text-black hover:opacity-90 disabled:opacity-40 transition-opacity self-center"
                  >
                    {added ? "Added" : (<><Plus className="w-3 h-3" /> Add</>)}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
