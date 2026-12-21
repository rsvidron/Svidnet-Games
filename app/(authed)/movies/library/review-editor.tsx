"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Trash2, Pencil, Check, X, Star } from "lucide-react";
import { updateReview, deleteReview } from "./actions";
import { STATUSES, type Status } from "./constants";
import PlexBadge from "@/components/plex-badge";
import type { MediaStatus } from "@/lib/overseerr";

export type RatingCategory = { id: string; name: string };

export type Review = {
  id: string;
  tmdb_id: string;
  media_type: "movie" | "tv";
  title: string;
  poster_path: string | null;
  release_year: string | null;
  status: Status;
  rating: number | null;
  review_text: string | null;
  categoryScores: Record<string, number>; // category_id → 1–5
  plexStatus?: MediaStatus | null;
};

function categoryAverage(
  categories: RatingCategory[],
  scores: Record<string, number | null | undefined>
): number | null {
  const filled = categories
    .map((c) => scores[c.id])
    .filter((s): s is number => typeof s === "number" && s > 0);
  if (filled.length === 0) return null;
  return filled.reduce((sum, n) => sum + n, 0) / filled.length;
}

const statusLabels: Record<Status, { text: string; chipClass: string }> = {
  watchlist: {
    text: "Watchlist",
    chipClass: "bg-bg-muted ring-border text-fg",
  },
  watched: {
    text: "Watched",
    chipClass: "bg-accent/15 ring-accent/40 text-accent-soft",
  },
  dropped: {
    text: "Dropped",
    chipClass: "bg-danger/10 ring-danger/30 text-danger",
  },
};

export default function ReviewCard({
  review,
  categories,
}: {
  review: Review;
  categories: RatingCategory[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState(false);

  const [status, setStatus] = useState<Status>(review.status);
  const [rating, setRating] = useState<number | null>(review.rating);
  const [text, setText] = useState(review.review_text ?? "");
  const [hover, setHover] = useState<number | null>(null);
  const [categoryScores, setCategoryScores] = useState<Record<string, number | null>>(
    () => {
      const seed: Record<string, number | null> = {};
      for (const c of categories) seed[c.id] = review.categoryScores[c.id] ?? null;
      return seed;
    }
  );
  const [error, setError] = useState<string | null>(null);

  function handleSave() {
    setError(null);
    startTransition(async () => {
      const r = await updateReview({
        id: review.id,
        status,
        rating: status === "watched" ? rating : null,
        review_text: text || null,
        categoryScores: categories.map((c) => ({
          category_id: c.id,
          score: categoryScores[c.id] ?? null,
        })),
      });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setEditing(false);
      router.refresh();
    });
  }

  function handleDelete() {
    if (!confirm(`Remove "${review.title}" from your library?`)) return;
    startTransition(async () => {
      const r = await deleteReview(review.id);
      if (!r.ok) setError(r.error);
      router.refresh();
    });
  }

  function handleCancel() {
    setStatus(review.status);
    setRating(review.rating);
    setText(review.review_text ?? "");
    const reset: Record<string, number | null> = {};
    for (const c of categories) reset[c.id] = review.categoryScores[c.id] ?? null;
    setCategoryScores(reset);
    setEditing(false);
    setError(null);
  }

  const chip = statusLabels[status];

  // Aggregate: average of filled 1–5 scores. Editor uses the live state
  // so the number updates as stars are clicked; read-only mode uses the
  // persisted scores so it stays truthful.
  const liveAverage = categoryAverage(categories, categoryScores);
  const savedAverage = categoryAverage(categories, review.categoryScores);

  // Read-only summary: list the categories the user has scored.
  const scoredCategoryLines = categories
    .filter((c) => review.categoryScores[c.id])
    .map((c) => ({ name: c.name, score: review.categoryScores[c.id] }));

  const titleHref = `/movies/title/${review.media_type}/${review.tmdb_id}`;

  return (
    <div className="card p-3 flex gap-3">
      <Link
        href={titleHref}
        aria-label={`Open ${review.title}`}
        className="shrink-0 self-start relative"
      >
        {review.poster_path ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`https://image.tmdb.org/t/p/w154${review.poster_path}`}
            alt=""
            className="w-16 rounded-lg ring-1 ring-border object-cover hover:ring-accent/50 transition-colors shadow-card"
          />
        ) : (
          <div className="w-16 aspect-[2/3] rounded-lg bg-poster-fallback ring-1 ring-border" />
        )}
        <PlexBadge status={review.plexStatus} />
      </Link>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link
              href={titleHref}
              className="font-semibold truncate block hover:text-accent transition-colors"
            >
              {review.title}
            </Link>
            <div className="text-xs text-fg-muted">
              {review.release_year ?? "—"} ·{" "}
              {review.media_type === "tv" ? "TV" : "Movie"}
            </div>
          </div>
          {!editing && (
            <div className="flex items-center gap-1.5 shrink-0">
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] uppercase tracking-wider ring-1 font-medium ${chip.chipClass}`}
              >
                {chip.text}
              </span>
              {status === "watched" && rating && (
                <span className="inline-flex items-center gap-0.5 text-xs text-gold font-semibold">
                  <Star className="w-3.5 h-3.5 fill-gold" />
                  {rating}
                </span>
              )}
              {status === "watched" && savedAverage !== null && (
                <span className="inline-flex items-center gap-0.5 text-[10px] text-accent-soft font-semibold">
                  <Star className="w-3 h-3 fill-accent" />
                  {savedAverage.toFixed(1)}
                </span>
              )}
            </div>
          )}
        </div>

        {editing ? (
          <div className="mt-3 space-y-3">
            {/* Status pills */}
            <div className="flex gap-1">
              {STATUSES.map((s) => {
                const isOn = status === s;
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStatus(s)}
                    className={`text-xs px-2.5 py-1 rounded-full ring-1 transition-colors font-medium ${
                      isOn
                        ? statusLabels[s].chipClass
                        : "bg-bg-muted ring-border text-fg-muted hover:ring-border-strong hover:text-fg"
                    }`}
                  >
                    {statusLabels[s].text}
                  </button>
                );
              })}
            </div>

            {/* Overall star rating (only for watched) */}
            {status === "watched" && (
              <div>
                <div className="text-[10px] uppercase tracking-wider text-fg-muted mb-1 font-medium">
                  Overall
                </div>
                <div
                  className="flex items-center gap-1"
                  onMouseLeave={() => setHover(null)}
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => {
                    const filled = (hover ?? rating ?? 0) >= n;
                    return (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setRating(rating === n ? null : n)}
                        onMouseEnter={() => setHover(n)}
                        aria-label={`${n} / 10`}
                        className={`text-lg leading-none ${
                          filled ? "text-gold" : "text-fg-muted/40"
                        } hover:scale-110 transition-transform`}
                      >
                        ★
                      </button>
                    );
                  })}
                  {rating && (
                    <span className="ml-2 text-xs text-fg-muted">
                      {rating} / 10
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Per-category 1–5 (only for watched, only if admin defined any) */}
            {status === "watched" && categories.length > 0 && (
              <div>
                <div className="flex items-baseline justify-between mb-1">
                  <span className="text-[10px] uppercase tracking-wider text-fg-muted font-medium">
                    Categories
                  </span>
                  {liveAverage !== null && (
                    <span className="text-[10px] text-accent-soft">
                      Avg&nbsp;
                      <span className="font-semibold">
                        {liveAverage.toFixed(1)}
                      </span>
                      &nbsp;/ 5
                    </span>
                  )}
                </div>
                <div className="space-y-1">
                  {categories.map((c) => {
                    const score = categoryScores[c.id] ?? 0;
                    return (
                      <div
                        key={c.id}
                        className="flex items-center gap-2 text-sm"
                      >
                        <span className="w-28 shrink-0 text-xs text-fg-muted">
                          {c.name}
                        </span>
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((n) => {
                            const filled = score >= n;
                            return (
                              <button
                                key={n}
                                type="button"
                                aria-label={`${c.name} ${n} / 5`}
                                onClick={() =>
                                  setCategoryScores((prev) => ({
                                    ...prev,
                                    [c.id]: prev[c.id] === n ? null : n,
                                  }))
                                }
                                className={`text-base leading-none ${
                                  filled ? "text-accent" : "text-fg-subtle/60"
                                } hover:scale-110 transition-transform`}
                              >
                                ★
                              </button>
                            );
                          })}
                        </div>
                        {score > 0 && (
                          <span className="text-[10px] text-fg-muted">
                            {score}/5
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={2}
              maxLength={2000}
              placeholder="Notes (optional)"
              className="w-full rounded-lg bg-bg px-3 py-2 text-sm placeholder:text-fg-subtle"
            />

            {error && <p className="text-xs text-danger">{error}</p>}

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={handleDelete}
                disabled={pending}
                className="inline-flex items-center gap-1 text-xs text-danger hover:bg-danger/10 px-2 py-1 rounded transition-colors disabled:opacity-50"
              >
                <Trash2 className="w-3 h-3" /> Delete
              </button>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleCancel}
                  disabled={pending}
                  className="inline-flex items-center gap-1 text-xs text-fg-muted hover:text-fg px-2 py-1 rounded transition-colors"
                >
                  <X className="w-3 h-3" /> Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={pending}
                  className="btn-primary text-xs px-3 py-1.5"
                >
                  <Check className="w-3 h-3" /> Save
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            {scoredCategoryLines.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                {scoredCategoryLines.map(({ name, score }) => (
                  <span
                    key={name}
                    className="inline-flex items-center gap-1 text-[11px]"
                  >
                    <span className="text-fg-muted">{name}</span>
                    <span className="text-accent-soft">
                      {"★".repeat(score ?? 0)}
                      <span className="text-fg-subtle/60">
                        {"★".repeat(5 - (score ?? 0))}
                      </span>
                    </span>
                  </span>
                ))}
              </div>
            )}
            {review.review_text && (
              <p className="mt-2 text-sm text-fg-subtle line-clamp-2">
                {review.review_text}
              </p>
            )}
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="mt-2 inline-flex items-center gap-1 text-xs text-fg-muted hover:text-accent transition-colors"
            >
              <Pencil className="w-3 h-3" /> Edit
            </button>
          </>
        )}
      </div>
    </div>
  );
}
