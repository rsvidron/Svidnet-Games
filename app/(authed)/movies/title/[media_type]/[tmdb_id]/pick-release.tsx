"use client";

import { useState, useTransition } from "react";
import {
  SlidersHorizontal,
  X,
  Download,
  Check,
  Users,
  HardDrive,
  Clock,
  AlertTriangle,
} from "lucide-react";
import {
  searchForReleases,
  grabReleaseAction,
  type SearchResult,
} from "./manual-actions";
import type { ReleaseRow } from "@/lib/arr";

export default function PickRelease({
  tmdbId,
  mediaType,
}: {
  tmdbId: number;
  mediaType: "movie" | "tv";
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<SearchResult | null>(null);
  const [selectedSeason, setSelectedSeason] = useState<number | undefined>(
    undefined
  );
  const [grabbed, setGrabbed] = useState<string | null>(null);
  const [grabError, setGrabError] = useState<string | null>(null);

  function runSearch(season?: number) {
    setGrabbed(null);
    setGrabError(null);
    startTransition(async () => {
      const r = await searchForReleases({
        tmdb_id: tmdbId,
        media_type: mediaType,
        season_number: season,
      });
      setResult(r);
      if (r.ok && r.service === "sonarr") {
        setSelectedSeason(r.seasonNumber);
      }
    });
  }

  function openDialog() {
    setOpen(true);
    if (!result) runSearch();
  }

  function pick(release: ReleaseRow) {
    if (!result || !result.ok) return;
    setGrabError(null);
    startTransition(async () => {
      const r = await grabReleaseAction({
        service: result.service,
        guid: release.guid,
        indexer_id: release.indexerId,
      });
      if (!r.ok) {
        setGrabError(r.error);
        return;
      }
      setGrabbed(release.guid);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        className="btn-secondary w-full text-xs"
      >
        <SlidersHorizontal className="w-3.5 h-3.5" />
        Pick release…
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto"
          onClick={() => setOpen(false)}
        >
          <div
            className="relative w-full max-w-3xl rounded-2xl bg-bg-raised ring-1 ring-border shadow-pop my-4 sm:my-8"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 p-4 border-b border-border">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold">Pick a release</div>
                <div className="text-xs text-fg-muted mt-0.5">
                  {result && result.ok && result.service === "sonarr" && (
                    <>
                      Season {result.seasonNumber} ·{" "}
                    </>
                  )}
                  Sorted by Radarr/Sonarr score, then seeders.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="shrink-0 text-fg-muted hover:text-fg p-2 -m-1 rounded-lg hover:bg-bg-hover transition-colors"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Season picker for TV */}
            {result && result.ok && result.service === "sonarr" && result.seasons && (
              <div className="flex items-center gap-2 flex-wrap px-4 pt-3">
                <span className="text-xs text-fg-muted font-medium">
                  Season:
                </span>
                {result.seasons.map((s) => {
                  const active = s === selectedSeason;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => runSearch(s)}
                      disabled={pending}
                      className={`text-xs px-2.5 py-1 rounded-full ring-1 transition-colors ${
                        active
                          ? "bg-accent/15 ring-accent/60 text-accent-soft"
                          : "bg-bg-muted ring-border text-fg-muted hover:ring-border-strong"
                      }`}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Body */}
            <div className="p-4 max-h-[60vh] overflow-y-auto">
              {pending && !result && (
                <div className="text-center text-sm text-fg-muted py-12 space-y-1">
                  <div>Searching indexers…</div>
                  <div className="text-[11px] text-fg-subtle">
                    First time? We&apos;ll add it to Radarr/Sonarr before
                    searching — this may take ~15s.
                  </div>
                </div>
              )}

              {result && !result.ok && (
                <div className="rounded-lg bg-danger/10 ring-1 ring-danger/30 px-3 py-2 text-sm">
                  {result.error}
                </div>
              )}

              {result && result.ok && result.releases.length === 0 && (
                <div className="text-center text-sm text-fg-muted py-12">
                  No releases found. Indexers may be quiet right now.
                </div>
              )}

              {result && result.ok && result.releases.length > 0 && (
                <ul className="space-y-2">
                  {result.releases.map((r) => (
                    <li
                      key={r.guid}
                      className={`rounded-xl p-3 ring-1 transition-colors ${
                        !r.approved
                          ? "bg-bg ring-border opacity-70"
                          : "bg-bg ring-border hover:ring-border-strong"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium break-all">
                            {r.title}
                          </div>
                          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-fg-muted">
                            <span className="chip bg-accent/15 text-accent-soft ring-accent/30 text-[10px]">
                              {r.qualityName}
                            </span>
                            <span className="chip text-[10px]">{r.indexer}</span>
                            <span className="inline-flex items-center gap-1">
                              <HardDrive className="w-3 h-3" />
                              {formatSize(r.size)}
                            </span>
                            {r.protocol === "torrent" && (
                              <span className="inline-flex items-center gap-1">
                                <Users className="w-3 h-3" />
                                {r.seeders ?? "?"}/{r.leechers ?? "?"}
                              </span>
                            )}
                            {r.ageHours !== null && (
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {formatAge(r.ageHours)}
                              </span>
                            )}
                            {r.releaseGroup && (
                              <span className="text-fg-subtle">
                                {r.releaseGroup}
                              </span>
                            )}
                            {r.customFormatScore !== 0 && (
                              <span
                                className={
                                  r.customFormatScore > 0
                                    ? "text-success font-medium"
                                    : "text-danger font-medium"
                                }
                              >
                                {r.customFormatScore > 0 ? "+" : ""}
                                {r.customFormatScore}
                              </span>
                            )}
                          </div>
                          {r.rejections.length > 0 && (
                            <div className="mt-2 flex items-start gap-1.5 text-[11px] text-warning">
                              <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
                              <span>{r.rejections.join(" · ")}</span>
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => pick(r)}
                          disabled={pending || grabbed === r.guid}
                          className={`shrink-0 self-center text-xs ${
                            grabbed === r.guid
                              ? "btn-secondary text-success"
                              : "btn-primary"
                          }`}
                        >
                          {grabbed === r.guid ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              Grabbed
                            </>
                          ) : (
                            <>
                              <Download className="w-3.5 h-3.5" />
                              Grab
                            </>
                          )}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {grabError && (
                <div className="mt-3 rounded-lg bg-danger/10 ring-1 ring-danger/30 px-3 py-2 text-sm">
                  {grabError}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let n = bytes / 1024;
  let i = 0;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return `${n.toFixed(n >= 10 ? 0 : 1)} ${units[i]}`;
}

function formatAge(hours: number): string {
  if (hours < 1) return "<1h";
  if (hours < 24) return `${Math.round(hours)}h`;
  const d = Math.round(hours / 24);
  if (d < 30) return `${d}d`;
  const m = Math.round(d / 30);
  if (m < 12) return `${m}mo`;
  const y = Math.round(m / 12);
  return `${y}y`;
}
