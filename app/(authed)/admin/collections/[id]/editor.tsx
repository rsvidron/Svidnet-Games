"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Save, Trash2, Plus, Search, Star } from "lucide-react";
import type { TmdbResult } from "@/lib/tmdb";
import Spinner from "@/components/spinner";
import {
  updateCollection,
  deleteCollection,
  searchMedia,
  addCollectionItem,
  removeCollectionItem,
} from "../actions";

type Item = {
  id: string;
  tmdb_id: string;
  media_type: "movie" | "tv";
  title: string;
  poster_path: string | null;
  release_year: string | null;
};

export type CollectionInitial = {
  id: string;
  title: string;
  description: string | null;
  cover_poster: string | null;
  is_active: boolean;
  is_featured: boolean;
  tmdb_collection_id: string | null;
  items: Item[];
};

export default function CollectionEditor({
  initial,
}: {
  initial: CollectionInitial;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [title, setTitle] = useState(initial.title);
  const [description, setDescription] = useState(initial.description ?? "");
  const [coverPoster, setCoverPoster] = useState(initial.cover_poster ?? "");
  const [isActive, setIsActive] = useState(initial.is_active);
  const [isFeatured, setIsFeatured] = useState(initial.is_featured);

  const [dirty, setDirty] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Item search
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<TmdbResult[]>([]);
  const onListKeys = new Set(
    initial.items.map((i) => `${i.media_type}:${i.tmdb_id}`)
  );

  function mark() {
    setDirty(true);
    setSavedAt(null);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const r = await updateCollection({
        id: initial.id,
        title: title.trim(),
        description: description.trim() || null,
        cover_poster: coverPoster.trim() || null,
        is_active: isActive,
        is_featured: isFeatured,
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
        `Delete "${initial.title}" and all its items? Everyone's rankings of it stay but lose the link.`
      )
    )
      return;
    startTransition(async () => {
      const r = await deleteCollection(initial.id);
      if (r && !r.ok) setError(r.error);
    });
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!query.trim()) return;
    startTransition(async () => {
      const r = await searchMedia(query);
      if (!r.ok) {
        setError(r.error);
        setResults([]);
        return;
      }
      setResults(r.items);
    });
  }

  function handleAdd(item: TmdbResult) {
    startTransition(async () => {
      const r = await addCollectionItem({
        collection_id: initial.id,
        ...item,
      });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      router.refresh();
    });
  }

  function handleRemove(itemId: string, titleStr: string) {
    if (!confirm(`Remove "${titleStr}" from this collection?`)) return;
    startTransition(async () => {
      await removeCollectionItem(itemId);
      router.refresh();
    });
  }

  return (
    <div className="space-y-8">
      {/* Settings */}
      <form onSubmit={handleSave} className="card p-5 space-y-4">
        <div className="text-xs font-medium uppercase tracking-wider text-fg-muted">
          Settings
        </div>
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-fg-muted">Title</span>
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
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-fg-muted">Description</span>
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
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-fg-muted">
            Cover poster path (TMDB)
          </span>
          <input
            type="text"
            value={coverPoster}
            onChange={(e) => {
              setCoverPoster(e.target.value);
              mark();
            }}
            placeholder="/abc123.jpg"
            className={inputCls}
          />
          <span className="block text-xs text-fg-subtle">
            The /…jpg bit from a TMDB poster. Leave blank to fall back to the
            first item.
          </span>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => {
              setIsActive(e.target.checked);
              mark();
            }}
            className="accent-accent"
          />
          <span>Active (shows on the public /movies page)</span>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={isFeatured}
            onChange={(e) => {
              setIsFeatured(e.target.checked);
              mark();
            }}
            className="accent-gold mt-0.5"
          />
          <span className="flex-1">
            <span className="inline-flex items-center gap-1 font-medium">
              <Star className="w-3.5 h-3.5 text-gold" />
              Featured
            </span>
            <span className="block text-xs text-fg-subtle mt-0.5">
              Pins this collection to the front of &ldquo;Collections to
              rank&rdquo; on /movies.
            </span>
          </span>
        </label>

        <div className="flex items-center justify-between gap-3 pt-3 border-t border-border">
          <div className="text-sm">
            {error ? (
              <span className="text-danger">{error}</span>
            ) : dirty ? (
              <span className="text-fg-muted">Unsaved changes.</span>
            ) : savedAt ? (
              <span className="text-success font-medium">Saved.</span>
            ) : (
              <span className="text-fg-subtle">Up to date.</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDelete}
              disabled={pending}
              className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm text-danger hover:bg-danger/10 disabled:opacity-50 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              Delete
            </button>
            <button
              type="submit"
              disabled={pending || !dirty}
              className="btn-primary text-sm"
            >
              <Save className="w-4 h-4" />
              Save
            </button>
          </div>
        </div>
      </form>

      {/* Items */}
      <section>
        <div className="text-xs font-medium uppercase tracking-wider text-fg-muted mb-3">
          Titles · {initial.items.length}
        </div>
        {initial.items.length === 0 ? (
          <p className="text-sm text-fg-muted">
            Nothing yet. Search below to add titles.
          </p>
        ) : (
          <ol className="space-y-2">
            {initial.items.map((item, i) => (
              <li
                key={item.id}
                className="card p-3 flex gap-3 items-center"
              >
                <div className="text-lg font-bold text-accent w-8 shrink-0 text-center tabular-nums">
                  {i + 1}
                </div>
                {item.poster_path ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`https://image.tmdb.org/t/p/w92${item.poster_path}`}
                    alt=""
                    className="w-10 rounded ring-1 ring-border object-cover shrink-0"
                  />
                ) : (
                  <div className="w-10 aspect-[2/3] rounded bg-poster-fallback ring-1 ring-border shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold truncate">
                    {item.title}
                  </div>
                  <div className="text-xs text-fg-muted">
                    {item.release_year ?? "—"} ·{" "}
                    {item.media_type === "tv" ? "TV" : "Movie"}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemove(item.id, item.title)}
                  disabled={pending}
                  className="p-1.5 rounded-lg hover:bg-danger/10 text-fg-muted hover:text-danger disabled:opacity-30 transition-colors"
                  aria-label="Remove"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ol>
        )}
      </section>

      {/* Add item */}
      <section className="card p-5">
        <div className="text-xs font-medium uppercase tracking-wider text-fg-muted mb-3">
          Add a title
        </div>
        <form onSubmit={handleSearch} className="flex items-center gap-2">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search TMDB for a movie or show…"
              className={inputCls + " pl-9"}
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
          <ul className="mt-4 space-y-2">
            {results.map((r) => {
              const added = onListKeys.has(`${r.media_type}:${r.tmdb_id}`);
              return (
                <li
                  key={`${r.media_type}:${r.tmdb_id}`}
                  className="flex gap-3 rounded-xl bg-bg p-2 ring-1 ring-border"
                >
                  {r.poster_path ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`https://image.tmdb.org/t/p/w92${r.poster_path}`}
                      alt=""
                      className="w-10 rounded ring-1 ring-border object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-10 aspect-[2/3] rounded bg-poster-fallback ring-1 ring-border shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold truncate">
                      {r.title}
                    </div>
                    <div className="text-xs text-fg-muted">
                      {r.release_year ?? "—"} ·{" "}
                      {r.media_type === "tv" ? "TV" : "Movie"}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={pending || added}
                    onClick={() => handleAdd(r)}
                    className="shrink-0 self-center inline-flex items-center gap-1 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-strong disabled:opacity-40 transition-colors"
                  >
                    {added ? "Added" : (<><Plus className="w-3 h-3" /> Add</>)}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

const inputCls =
  "w-full rounded-lg bg-bg px-3 py-2 placeholder:text-fg-subtle";
