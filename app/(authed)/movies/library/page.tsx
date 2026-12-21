import Link from "next/link";
import { ChevronLeft, Library } from "lucide-react";
import { createClient, getUser } from "@/lib/supabase/server";
import ReviewCard, { type Review, type RatingCategory } from "./review-editor";
import AddForm from "./add-form";
import { STATUSES, type Status } from "./constants";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ status?: string }>;

const ALL_FILTER = "all" as const;
type Filter = typeof ALL_FILTER | Status;

const filterLabels: Record<Filter, string> = {
  all: "All",
  watchlist: "Watchlist",
  watched: "Watched",
  dropped: "Dropped",
};

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const requested = (params.status ?? ALL_FILTER) as Filter;
  const filter: Filter = (
    [ALL_FILTER, ...STATUSES] as readonly string[]
  ).includes(requested)
    ? (requested as Filter)
    : ALL_FILTER;

  const user = await getUser();
  const supabase = await createClient();

  let query = supabase
    .from("media_reviews")
    .select(
      "id, tmdb_id, media_type, title, poster_path, release_year, status, rating, review_text, updated_at"
    );
  if (filter !== ALL_FILTER) {
    query = query.eq("status", filter);
  }
  const { data: rows } = await query.order("updated_at", { ascending: false });

  // Counts for filter pills — one query per status is fine for MVP.
  const counts: Record<Filter, number> = {
    all: 0,
    watchlist: 0,
    watched: 0,
    dropped: 0,
  };
  if (user) {
    const { data: all } = await supabase
      .from("media_reviews")
      .select("status")
      .eq("user_id", user.id);
    for (const r of all ?? []) {
      counts.all++;
      if (r.status in counts) counts[r.status as Status]++;
    }
  }

  // Active rating categories, in admin-defined order.
  const { data: catRows } = await supabase
    .from("rating_categories")
    .select("id, name")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });
  const categories: RatingCategory[] = catRows ?? [];

  // Per-review category scores, loaded in one shot for the rows we're showing.
  const reviewIds = (rows ?? []).map((r) => r.id);
  let scoresByReview: Record<string, Record<string, number>> = {};
  if (reviewIds.length > 0) {
    const { data: scoreRows } = await supabase
      .from("review_category_scores")
      .select("review_id, category_id, score")
      .in("review_id", reviewIds);
    for (const s of scoreRows ?? []) {
      (scoresByReview[s.review_id] ??= {})[s.category_id] = s.score;
    }
  }

  const reviews: Review[] = (rows ?? []).map((r) => ({
    id: r.id,
    tmdb_id: r.tmdb_id,
    media_type: r.media_type as "movie" | "tv",
    title: r.title,
    poster_path: r.poster_path,
    release_year: r.release_year,
    status: r.status as Status,
    rating: r.rating,
    review_text: r.review_text,
    categoryScores: scoresByReview[r.id] ?? {},
  }));

  const existingKeys = reviews.map((r) => `${r.media_type}:${r.tmdb_id}`);

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <Link
        href="/movies"
        className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg"
      >
        <ChevronLeft className="w-4 h-4" />
        Movies
      </Link>

      <header>
        <div className="inline-block mb-2 px-2 py-0.5 text-[10px] tracking-widest uppercase text-movie ring-1 ring-movie/40 rounded-sm">
          Your library
        </div>
        <h1 className="text-display text-4xl sm:text-5xl leading-none">
          <Library className="w-8 h-8 inline -mt-2 mr-2 text-movie" />
          Watchlist &amp; Reviews
        </h1>
        <p className="text-fg-muted mt-2 text-sm">
          Track what you want to watch, what you&apos;ve seen, and how you
          rated it. Private to you.
        </p>
      </header>

      <AddForm existingKeys={existingKeys} />

      {/* Filter pills */}
      <div className="flex flex-wrap items-center gap-2">
        {([ALL_FILTER, ...STATUSES] as Filter[]).map((f) => {
          const isOn = filter === f;
          return (
            <Link
              key={f}
              href={
                f === ALL_FILTER
                  ? "/movies/library"
                  : `/movies/library?status=${f}`
              }
              className={`inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full ring-1 transition ${
                isOn
                  ? "bg-movie/15 ring-movie text-movie"
                  : "bg-bg-raised ring-white/10 text-fg-muted hover:ring-white/30"
              }`}
            >
              <span>{filterLabels[f]}</span>
              <span className="text-[10px] opacity-70">{counts[f]}</span>
            </Link>
          );
        })}
      </div>

      {reviews.length === 0 ? (
        <div className="rounded-xl bg-bg-raised p-8 text-center text-sm text-fg-muted ring-1 ring-white/5">
          {filter === ALL_FILTER
            ? "Nothing here yet. Add something via search above."
            : `No titles in ${filterLabels[filter].toLowerCase()}.`}
        </div>
      ) : (
        <ul className="space-y-2">
          {reviews.map((r) => (
            <li key={r.id}>
              <ReviewCard review={r} categories={categories} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
