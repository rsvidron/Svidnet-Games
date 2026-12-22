"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { CalendarCheck, X, Search, Plus } from "lucide-react";
import Spinner from "@/components/spinner";
import {
  logWatch,
  searchCompanions,
} from "@/app/(authed)/movies/watches/actions";

type Companion = {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
};

type TitleMeta = {
  tmdb_id: string | number;
  media_type: "movie" | "tv";
  title: string;
  poster_path: string | null;
  // Some pages carry release year as a string (e.g. "2023") from TMDB.
  release_year: number | string | null;
};

export default function LogWatch({ titleMeta }: { titleMeta: TitleMeta }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [watchedOn, setWatchedOn] = useState(() => todayIso());
  const [note, setNote] = useState("");
  const [picked, setPicked] = useState<Companion[]>([]);
  const [showPicker, setShowPicker] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Companion[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Load an initial "recent companions" list the first time the picker
  // opens, so it isn't blank before the user has typed.
  useEffect(() => {
    if (!showPicker || results.length > 0 || query) return;
    startTransition(async () => {
      const r = await searchCompanions("");
      if (r.ok) setResults(r.items);
    });
    // startTransition is stable; results/query covered below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showPicker]);

  // Debounced server search on query change.
  useEffect(() => {
    if (!showPicker) return;
    const h = setTimeout(() => {
      startTransition(async () => {
        const r = await searchCompanions(query);
        if (r.ok) setResults(r.items);
      });
    }, 200);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, showPicker]);

  function reset() {
    setWatchedOn(todayIso());
    setNote("");
    setPicked([]);
    setQuery("");
    setShowPicker(false);
    setError(null);
    setSuccess(null);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const r = await logWatch({
        title_meta: {
          tmdb_id: Number(titleMeta.tmdb_id),
          media_type: titleMeta.media_type,
          title: titleMeta.title,
          poster_path: titleMeta.poster_path,
          release_year:
            titleMeta.release_year == null
              ? null
              : typeof titleMeta.release_year === "string"
                ? parseInt(titleMeta.release_year, 10) || null
                : titleMeta.release_year,
        },
        watched_on: watchedOn,
        note: note.trim() || null,
        companion_ids: picked.map((p) => p.id),
      });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setSuccess(
        picked.length > 0
          ? `Logged — ${picked.length} ${picked.length === 1 ? "person" : "people"} will see a pending invite.`
          : "Logged."
      );
      setPicked([]);
      setNote("");
      setWatchedOn(todayIso());
      // Leave the modal open briefly so the user sees the confirmation.
      setTimeout(() => {
        setOpen(false);
        setSuccess(null);
      }, 1200);
    });
  }

  function addCompanion(c: Companion) {
    if (picked.some((p) => p.id === c.id)) return;
    setPicked((p) => [...p, c]);
    setQuery("");
  }

  function removeCompanion(id: string) {
    setPicked((p) => p.filter((x) => x.id !== id));
  }

  return (
    <>
      <div className="card p-4 space-y-3">
        <div className="text-xs font-medium uppercase tracking-wider text-fg-muted">
          Watched
        </div>
        <button
          type="button"
          onClick={() => {
            reset();
            setOpen(true);
          }}
          className="btn-primary w-full"
        >
          <CalendarCheck className="w-4 h-4" />
          Log a watch
        </button>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="min-h-full flex items-start justify-center p-2 sm:p-4">
            <div className="w-full max-w-md my-4 sm:my-8 rounded-2xl bg-bg-raised ring-1 ring-border shadow-card">
              <div className="flex items-start gap-3 p-4 border-b border-border">
                <div className="min-w-0 flex-1">
                  <div className="text-xs uppercase tracking-wider text-fg-muted">
                    Log a watch
                  </div>
                  <div className="font-semibold truncate">{titleMeta.title}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close"
                  className="shrink-0 p-2 -m-1 rounded-lg hover:bg-bg-hover text-fg-muted"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-4 space-y-4">
                <label className="block">
                  <div className="text-xs font-medium uppercase tracking-wider text-fg-muted mb-1.5">
                    When
                  </div>
                  {/* color-scheme: dark flips the whole date widget
                      (text, calendar icon, native picker popover) to
                      dark on iOS and Chromium — otherwise iOS renders
                      the value in white-on-white because it assumes
                      a light form. */}
                  <input
                    type="date"
                    value={watchedOn}
                    max={todayIso()}
                    onChange={(e) => setWatchedOn(e.target.value)}
                    className="w-full rounded-lg px-3 py-2 text-fg"
                    style={{ colorScheme: "dark" }}
                    required
                  />
                </label>

                <div>
                  <div className="text-xs font-medium uppercase tracking-wider text-fg-muted mb-1.5">
                    Watched with
                  </div>
                  {picked.length > 0 && (
                    <ul className="mb-2 flex flex-wrap gap-1.5">
                      {picked.map((p) => (
                        <li
                          key={p.id}
                          className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 text-accent-soft text-xs px-2 py-1 ring-1 ring-accent/30"
                        >
                          {p.display_name ?? "User"}
                          <button
                            type="button"
                            onClick={() => removeCompanion(p.id)}
                            aria-label={`Remove ${p.display_name ?? "user"}`}
                            className="hover:text-fg"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  {showPicker ? (
                    <div className="rounded-lg bg-bg ring-1 ring-border">
                      <div className="relative">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted" />
                        {pending && (
                          <div className="absolute right-3 top-1/2 -translate-y-1/2 text-fg-muted">
                            <Spinner size="sm" />
                          </div>
                        )}
                        <input
                          type="text"
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                          placeholder="Search by name…"
                          autoFocus
                          className="w-full pl-9 pr-9 py-2 bg-transparent border-b border-border"
                        />
                      </div>
                      <ul className="max-h-48 overflow-y-auto">
                        {results.length === 0 && !pending && (
                          <li className="px-3 py-3 text-xs text-fg-muted">
                            {query
                              ? "No matches."
                              : "No other users to tag yet — when friends join they'll show up here."}
                          </li>
                        )}
                        {results.map((c) => {
                          const added = picked.some((p) => p.id === c.id);
                          return (
                            <li key={c.id}>
                              <button
                                type="button"
                                onClick={() => addCompanion(c)}
                                disabled={added}
                                className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-bg-hover disabled:opacity-50 text-sm"
                              >
                                {c.avatar_url ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={c.avatar_url}
                                    alt=""
                                    className="w-6 h-6 rounded-full object-cover"
                                  />
                                ) : (
                                  <span className="w-6 h-6 rounded-full bg-accent/20 text-accent inline-flex items-center justify-center text-[10px] font-semibold">
                                    {(c.display_name ?? "?").slice(0, 1).toUpperCase()}
                                  </span>
                                )}
                                <span className="flex-1 truncate">
                                  {c.display_name ?? "User"}
                                </span>
                                {added && (
                                  <span className="text-[10px] text-fg-muted">Added</span>
                                )}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                      <button
                        type="button"
                        onClick={() => setShowPicker(false)}
                        className="w-full border-t border-border text-xs text-fg-muted hover:text-fg py-2"
                      >
                        Done
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowPicker(true)}
                      className="btn-secondary w-full text-sm"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {picked.length === 0 ? "Add people" : "Add more"}
                    </button>
                  )}
                </div>

                <label className="block">
                  <div className="text-xs font-medium uppercase tracking-wider text-fg-muted mb-1.5">
                    Note <span className="text-fg-subtle normal-case tracking-normal">(optional)</span>
                  </div>
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="A quick thought, how it hit, where you saw it…"
                    rows={2}
                    maxLength={500}
                    className="w-full rounded-lg px-3 py-2 resize-none"
                  />
                </label>

                {error && (
                  <p className="text-sm text-danger rounded-lg bg-danger/10 px-3 py-2 ring-1 ring-danger/30">
                    {error}
                  </p>
                )}
                {success && (
                  <p className="text-sm text-success rounded-lg bg-success/10 px-3 py-2 ring-1 ring-success/30">
                    {success}
                  </p>
                )}

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    disabled={pending}
                    className="btn-ghost flex-1 text-sm"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={pending}
                    className="btn-primary flex-1 text-sm"
                  >
                    {pending ? (
                      <>
                        <Spinner size="sm" />
                        Saving
                      </>
                    ) : (
                      "Log it"
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function todayIso() {
  const d = new Date();
  // YYYY-MM-DD in the browser's local time so a 11pm log reads as today.
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
