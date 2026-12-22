"use client";

import { useState, useEffect, useRef, useTransition } from "react";
import Link from "next/link";
import { Search, X, Film, Tv, User } from "lucide-react";
import { searchAll } from "./actions";
import type { TmdbMultiResult } from "@/lib/tmdb";
import type { MediaStatus } from "@/lib/overseerr";
import PlexBadge from "@/components/plex-badge";
import Spinner from "@/components/spinner";

export default function TitleSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<TmdbMultiResult[]>([]);
  const [plexStatuses, setPlexStatuses] = useState<Record<string, MediaStatus>>(
    {}
  );
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const rootRef = useRef<HTMLDivElement>(null);
  const seqRef = useRef(0);

  // Debounced search. seqRef guards against out-of-order responses.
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
        const r = await searchAll(trimmed);
        if (seq !== seqRef.current) return;
        if (!r.ok) {
          setError(r.error);
          setResults([]);
          setPlexStatuses({});
          return;
        }
        setError(null);
        setResults(r.items);
        setPlexStatuses(r.plexStatuses);
      });
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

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

  function hrefFor(r: TmdbMultiResult) {
    if (r.media_type === "person") return `/movies/people/${r.tmdb_id}`;
    return `/movies/title/${r.media_type}/${r.tmdb_id}`;
  }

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
          placeholder="Search movies, shows, actors, directors…"
          className="w-full rounded-xl bg-bg-raised px-4 py-3.5 pl-12 pr-10 ring-1 ring-border focus:outline-none focus:ring-2 focus:ring-accent placeholder:text-fg-subtle text-base"
        />
        {pending ? (
          <div
            className="absolute right-3 top-1/2 -translate-y-1/2 text-fg-muted"
            aria-hidden
          >
            <Spinner size="sm" />
          </div>
        ) : query ? (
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
        ) : null}
      </div>

      {showDropdown && (
        <div className="absolute z-20 mt-2 w-full rounded-xl bg-bg-raised ring-1 ring-border shadow-card overflow-hidden">
          {pending && results.length === 0 && (
            <div className="p-4 text-sm text-fg-muted flex items-center gap-2">
              <Spinner size="sm" />
              Searching TMDB…
            </div>
          )}
          {error && (
            <div className="p-4 text-sm text-wrestling">{error}</div>
          )}
          {results.length > 0 && (
            <ul className="max-h-[70vh] overflow-y-auto">
              {results.map((r) => (
                <li key={`${r.media_type}:${r.tmdb_id}`}>
                  <Link
                    href={hrefFor(r)}
                    onClick={() => setOpen(false)}
                    className="flex gap-3 items-center p-3 hover:bg-bg-hover transition-colors"
                  >
                    {r.media_type === "person" ? (
                      <PersonRow result={r} />
                    ) : (
                      <TitleRow
                        result={r}
                        plexStatus={
                          plexStatuses[`${r.media_type}:${r.tmdb_id}`]
                        }
                      />
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function TitleRow({
  result,
  plexStatus,
}: {
  result: Extract<TmdbMultiResult, { media_type: "movie" | "tv" }>;
  plexStatus?: MediaStatus;
}) {
  const Icon = result.media_type === "tv" ? Tv : Film;
  return (
    <>
      <div className="relative shrink-0">
        {result.poster_path ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`https://image.tmdb.org/t/p/w92${result.poster_path}`}
            alt=""
            className="w-10 rounded ring-1 ring-border object-cover"
          />
        ) : (
          <div className="w-10 aspect-[2/3] rounded bg-bg ring-1 ring-border" />
        )}
        <PlexBadge status={plexStatus} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-semibold truncate text-sm">{result.title}</div>
        <div className="text-[10px] uppercase tracking-wider text-fg-muted flex items-center gap-1 mt-0.5">
          <Icon className="w-3 h-3" />
          {result.media_type === "tv" ? "TV" : "Movie"}
          {result.release_year ? ` · ${result.release_year}` : ""}
          {plexStatus === "AVAILABLE" && (
            <span className="text-success normal-case tracking-normal ml-1">
              · On Plex
            </span>
          )}
          {plexStatus === "PARTIALLY_AVAILABLE" && (
            <span className="text-warning normal-case tracking-normal ml-1">
              · Partially on Plex
            </span>
          )}
        </div>
      </div>
    </>
  );
}

function PersonRow({
  result,
}: {
  result: Extract<TmdbMultiResult, { media_type: "person" }>;
}) {
  return (
    <>
      {result.profile_path ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`https://image.tmdb.org/t/p/w92${result.profile_path}`}
          alt=""
          className="w-10 h-10 rounded-full ring-1 ring-white/10 object-cover shrink-0"
        />
      ) : (
        <div className="w-10 h-10 rounded-full bg-bg ring-1 ring-white/10 shrink-0 flex items-center justify-center">
          <User className="w-5 h-5 text-fg-muted" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="font-semibold truncate text-sm">{result.name}</div>
        <div className="text-[10px] uppercase tracking-wider text-fg-muted flex items-center gap-1 mt-0.5">
          <User className="w-3 h-3" />
          {result.known_for_department ?? "Person"}
          {result.known_for_titles.length > 0 && (
            <span className="opacity-60 normal-case tracking-normal">
              {" · "}
              {result.known_for_titles.slice(0, 2).join(", ")}
            </span>
          )}
        </div>
      </div>
    </>
  );
}
