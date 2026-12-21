"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Check, Star, Plus } from "lucide-react";
import {
  addReview,
  updateReview,
  deleteReview,
} from "@/app/(authed)/movies/library/actions";
import {
  STATUSES,
  type Status,
} from "@/app/(authed)/movies/library/constants";

type Category = { id: string; name: string };

type InitialReview = {
  id: string;
  status: Status;
  rating: number | null;
  review_text: string | null;
  categoryScores: Record<string, number>;
};

type TitleMeta = {
  tmdb_id: string;
  media_type: "movie" | "tv";
  title: string;
  poster_path: string | null;
  release_year: string | null;
  overview: string | null;
};

const statusLabels: Record<Status, { text: string; chipClass: string }> = {
  watchlist: {
    text: "Watchlist",
    chipClass: "bg-bg ring-white/10 text-fg-muted",
  },
  watched: {
    text: "Watched",
    chipClass: "bg-movie/15 ring-movie/40 text-movie",
  },
  dropped: {
    text: "Dropped",
    chipClass: "bg-wrestling/10 ring-wrestling/30 text-wrestling",
  },
};

export default function TitleReview({
  userSignedIn,
  initial,
  categories,
  titleMeta,
}: {
  userSignedIn: boolean;
  initial: InitialReview | null;
  categories: Category[];
  titleMeta: TitleMeta;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [review, setReview] = useState<InitialReview | null>(initial);

  const [status, setStatus] = useState<Status>(
    initial?.status ?? "watchlist"
  );
  const [rating, setRating] = useState<number | null>(initial?.rating ?? null);
  const [text, setText] = useState<string>(initial?.review_text ?? "");
  const [hover, setHover] = useState<number | null>(null);
  const [categoryScores, setCategoryScores] = useState<Record<string, number | null>>(
    () => {
      const seed: Record<string, number | null> = {};
      for (const c of categories)
        seed[c.id] = initial?.categoryScores[c.id] ?? null;
      return seed;
    }
  );
  const [error, setError] = useState<string | null>(null);

  if (!userSignedIn) {
    return (
      <div className="rounded-xl bg-bg-raised p-4 ring-1 ring-white/5 text-sm text-fg-muted">
        Sign in to track and rate this title.
      </div>
    );
  }

  function handleAdd() {
    setError(null);
    startTransition(async () => {
      const r = await addReview({ ...titleMeta, status: "watchlist" });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      router.refresh();
    });
  }

  function handleSave() {
    if (!review) return;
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
      router.refresh();
    });
  }

  function handleDelete() {
    if (!review) return;
    if (!confirm(`Remove "${titleMeta.title}" from your library?`)) return;
    startTransition(async () => {
      const r = await deleteReview(review.id);
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setReview(null);
      router.refresh();
    });
  }

  if (!review) {
    return (
      <div className="rounded-xl bg-bg-raised p-4 ring-1 ring-white/5 space-y-3">
        <div className="text-display text-xs tracking-poster text-fg-muted">
          Your library
        </div>
        <button
          type="button"
          onClick={handleAdd}
          disabled={pending}
          className="w-full inline-flex items-center justify-center gap-2 rounded-sm bg-movie px-4 py-2.5 text-display tracking-poster text-sm text-black hover:opacity-90 disabled:opacity-50"
        >
          <Plus className="w-4 h-4" /> Add to watchlist
        </button>
        {error && <p className="text-xs text-wrestling">{error}</p>}
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-bg-raised p-4 ring-1 ring-white/5 space-y-3">
      <div className="text-display text-xs tracking-poster text-fg-muted">
        Your library
      </div>

      {/* Status pills */}
      <div className="flex gap-1">
        {STATUSES.map((s) => {
          const isOn = status === s;
          return (
            <button
              key={s}
              type="button"
              onClick={() => setStatus(s)}
              className={`text-xs px-2 py-1 rounded-full ring-1 transition ${
                isOn
                  ? statusLabels[s].chipClass
                  : "bg-bg ring-white/10 text-fg-muted hover:ring-white/30"
              }`}
            >
              {statusLabels[s].text}
            </button>
          );
        })}
      </div>

      {status === "watched" && (
        <>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-fg-muted mb-1">
              Overall
            </div>
            <div
              className="flex items-center gap-1 flex-wrap"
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
                <span className="ml-1 text-xs text-fg-muted">{rating} / 10</span>
              )}
            </div>
          </div>

          {categories.length > 0 && (
            <div>
              <div className="text-[10px] uppercase tracking-wider text-fg-muted mb-1">
                Categories
              </div>
              <div className="space-y-1">
                {categories.map((c) => {
                  const score = categoryScores[c.id] ?? 0;
                  return (
                    <div
                      key={c.id}
                      className="flex items-center gap-2 text-sm"
                    >
                      <span className="w-24 shrink-0 text-xs text-fg-muted truncate">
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
                                filled ? "text-movie" : "text-fg-muted/30"
                              } hover:scale-110 transition-transform`}
                            >
                              ★
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        maxLength={2000}
        placeholder="Notes (optional)"
        className="w-full rounded-lg bg-bg px-3 py-2 ring-1 ring-white/10 focus:outline-none focus:ring-2 focus:ring-movie text-sm placeholder:text-fg-muted/50"
      />

      {error && <p className="text-xs text-wrestling">{error}</p>}

      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={handleDelete}
          disabled={pending}
          className="inline-flex items-center gap-1 text-xs text-wrestling hover:bg-wrestling/10 px-2 py-1 rounded disabled:opacity-50"
        >
          <Trash2 className="w-3 h-3" /> Remove
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={pending}
          className="inline-flex items-center gap-1 rounded-sm bg-movie px-4 py-1.5 text-xs text-display tracking-poster text-black hover:opacity-90 disabled:opacity-50"
        >
          <Check className="w-3 h-3" /> Save
        </button>
      </div>

      <div className="flex items-center gap-1">
        <Star className="w-3 h-3 text-gold" />
        <span className="text-[10px] text-fg-muted">
          Changes save together — Save when you&apos;re done.
        </span>
      </div>
    </div>
  );
}
