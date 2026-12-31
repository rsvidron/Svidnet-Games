import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Clock, Calendar, ExternalLink, Film, Tv } from "lucide-react";
import { createClient, getUser } from "@/lib/supabase/server";
import { tmdbGetTitle } from "@/lib/tmdb";
import TitleReview from "./title-review";
import AddToListPicker from "./add-to-list";
import LogWatch from "./log-watch";
import PlexStatus from "./plex-status";
import ActionTabs from "./action-tabs";

export const dynamic = "force-dynamic";

type Params = Promise<{ media_type: string; tmdb_id: string }>;

export default async function TitlePage({ params }: { params: Params }) {
  const { media_type, tmdb_id } = await params;
  if (media_type !== "movie" && media_type !== "tv") notFound();

  let title;
  try {
    title = await tmdbGetTitle(media_type, tmdb_id);
  } catch {
    notFound();
  }

  const user = await getUser();
  const supabase = await createClient();

  // User's own review (if any) + all 1–5 category scores for it.
  let review:
    | {
        id: string;
        status: "watchlist" | "watched" | "dropped";
        rating: number | null;
        review_text: string | null;
        categoryScores: Record<string, number>;
      }
    | null = null;

  if (user) {
    const { data: r } = await supabase
      .from("media_reviews")
      .select("id, status, rating, review_text")
      .eq("user_id", user.id)
      .eq("tmdb_id", title.tmdb_id)
      .eq("media_type", title.media_type)
      .maybeSingle();
    if (r) {
      const { data: scores } = await supabase
        .from("review_category_scores")
        .select("category_id, score")
        .eq("review_id", r.id);
      const categoryScores: Record<string, number> = {};
      for (const s of scores ?? []) categoryScores[s.category_id] = s.score;
      review = {
        id: r.id,
        status: r.status,
        rating: r.rating,
        review_text: r.review_text,
        categoryScores,
      };
    }
  }

  // Active rating categories, in admin-defined order.
  const { data: catRows } = await supabase
    .from("rating_categories")
    .select("id, name")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });
  const categories = catRows ?? [];

  // Plex-request permissions for this viewer.
  let canRequestPlex = false;
  let canManualSearch = false;
  if (user) {
    const { data: perm } = await supabase
      .from("profiles")
      .select("can_request_plex, can_manual_search")
      .eq("id", user.id)
      .single();
    canRequestPlex = !!perm?.can_request_plex;
    canManualSearch = !!perm?.can_manual_search;
  }

  // Ranked lists that include this title (RLS already hides private ones
  // the user shouldn't see).
  const { data: listItems } = await supabase
    .from("ranked_list_items")
    .select(
      "rank, list:ranked_lists!inner(id, title, user_id, is_public, collection_id)"
    )
    .eq("tmdb_id", title.tmdb_id)
    .eq("media_type", title.media_type);
  type ListRef = {
    list_id: string;
    list_title: string;
    user_id: string;
    rank: number;
    is_public: boolean;
    collection_id: string | null;
  };
  const lists: ListRef[] = (listItems ?? []).map((row) => {
    const list = (row as any).list;
    return {
      list_id: list.id,
      list_title: list.title,
      user_id: list.user_id,
      rank: row.rank,
      is_public: list.is_public,
      collection_id: list.collection_id,
    };
  });

  // User's own collections (= "lists"), with whether this title is already
  // in each. The default Watchlist is first, then the rest by most-recent.
  type MyList = {
    id: string;
    title: string;
    is_default_watchlist: boolean;
    is_public: boolean;
    item_id_for_this_title: string | null;
  };
  let myLists: MyList[] = [];
  if (user) {
    // Only the viewer's own personal lists — admin-curated gallery
    // collections (is_active=true) aren't user lists even if the admin
    // created them, so they don't belong in the Add-to-list picker.
    const { data: cols } = await supabase
      .from("collections")
      .select("id, title, is_default_watchlist, is_public, updated_at")
      .eq("created_by", user.id)
      .eq("is_active", false)
      .order("is_default_watchlist", { ascending: false })
      .order("updated_at", { ascending: false });
    if (cols && cols.length > 0) {
      const ids = cols.map((c) => c.id);
      const { data: existing } = await supabase
        .from("collection_items")
        .select("id, collection_id")
        .in("collection_id", ids)
        .eq("tmdb_id", title.tmdb_id)
        .eq("media_type", title.media_type);
      const inMap = new Map<string, string>();
      for (const row of existing ?? []) inMap.set(row.collection_id, row.id);
      myLists = cols.map((c) => ({
        id: c.id,
        title: c.title,
        is_default_watchlist: c.is_default_watchlist,
        is_public: c.is_public,
        item_id_for_this_title: inMap.get(c.id) ?? null,
      }));
    }
  }

  // Author display names for the lists we found.
  const authorIds = Array.from(new Set(lists.map((l) => l.user_id)));
  let authorNames = new Map<string, string>();
  if (authorIds.length > 0) {
    const { data: profs } = await supabase
      .from("profiles")
      .select("id, display_name, email")
      .in("id", authorIds);
    for (const p of profs ?? []) {
      authorNames.set(p.id, p.display_name || (p.email?.split("@")[0] ?? "user"));
    }
  }

  const backdrop = title.backdrop_path
    ? `https://image.tmdb.org/t/p/w1280${title.backdrop_path}`
    : null;
  const poster = title.poster_path
    ? `https://image.tmdb.org/t/p/w342${title.poster_path}`
    : null;

  const Icon = title.media_type === "tv" ? Tv : Film;

  return (
    <div className="-mx-4 sm:-mx-6 lg:-mx-8">
      {/* Backdrop hero — tall, with layered gradient fading to bg */}
      <div className="relative">
        {backdrop && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={backdrop}
            alt=""
            className="w-full h-48 sm:h-[26rem] object-cover"
          />
        )}
        <div
          className={`${backdrop ? "absolute inset-0" : ""} bg-hero-fade`}
        />
      </div>

      <div className={`px-4 sm:px-6 lg:px-8 ${backdrop ? "-mt-28 sm:-mt-64" : "pt-4"} relative`}>
        <Link
          href="/movies"
          className="mb-5 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#807867] transition-colors hover:text-[#F2EDE3] sm:mb-7"
        >
          <ChevronLeft className="h-3 w-3" />
          Back to discover
        </Link>

        {/* Poster + editorial title block. On mobile they sit
            side-by-side so the fold reaches the action chip without
            the poster eating the viewport; on desktop the serif
            headline carries real weight. */}
        <div className="flex flex-row items-start gap-4 sm:gap-7">
          {poster ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={poster}
              alt=""
              className="w-24 shrink-0 rounded-md shadow-[0_20px_40px_-15px_rgba(0,0,0,0.85)] ring-1 ring-white/10 sm:w-56"
            />
          ) : (
            <div className="aspect-[2/3] w-24 shrink-0 rounded-md bg-[#1A1612] ring-1 ring-[#2E2820] sm:w-56" />
          )}

          <div className="min-w-0 flex-1">
            <div className="mb-3 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F59E0B]">
              <Icon className="h-3 w-3" />
              {title.media_type === "tv" ? "TV Series" : "Feature film"}
              {title.release_year && (
                <>
                  <span className="text-[#3A332A]">·</span>
                  <span className="text-[#807867]">{title.release_year}</span>
                </>
              )}
            </div>
            <h1 className="font-serif text-[1.75rem] font-medium leading-[1.02] tracking-[-0.02em] text-[#F7F3EC] sm:text-[3.5rem]">
              {title.title}
            </h1>
            {title.original_title && title.original_title !== title.title && (
              <div className="mt-1.5 font-serif text-sm italic text-[#807867] sm:text-base">
                {title.original_title}
              </div>
            )}
            {title.tagline && (
              <div className="mt-3 max-w-xl font-serif text-sm italic text-[#B8AFA0] sm:text-lg">
                &ldquo;{title.tagline}&rdquo;
              </div>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#807867]">
              {title.release_year && (
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3 w-3" />
                  {title.release_year}
                </span>
              )}
              {title.runtime_minutes && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3 w-3" />
                  {formatRuntime(title.runtime_minutes)}
                </span>
              )}
              {title.vote_average && title.vote_average > 0 && (
                <span>
                  <span className="font-serif text-xs font-semibold not-italic normal-case tracking-normal text-[#F59E0B]">
                    {title.vote_average.toFixed(1)}
                  </span>
                  <span className="ml-1">
                    on TMDB
                    {title.vote_count ? (
                      <>
                        <span className="mx-1 text-[#3A332A]">·</span>
                        {formatVotes(title.vote_count)} votes
                      </>
                    ) : null}
                  </span>
                </span>
              )}
            </div>
            {title.genres.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {title.genres.map((g) => (
                  <span
                    key={g}
                    className="rounded-full border border-[#2E2820] px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.1em] text-[#B8AFA0]"
                  >
                    {g}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
          {/* Main column — on mobile, ordered AFTER the sidebar so the
              Plex availability card, Review controls and Add-to-list
              land above the fold. Desktop keeps main-left / aside-right. */}
          <div className="space-y-6 min-w-0 order-2 lg:order-1">
            {title.overview && (
              <section>
                <h2 className="text-display text-xs tracking-poster text-fg-muted mb-2">
                  Overview
                </h2>
                <p className="text-sm leading-relaxed">{title.overview}</p>
              </section>
            )}

            {(title.directors.length > 0 || title.writers.length > 0) && (
              <section>
                <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
                  {title.directors.length > 0 && (
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-fg-muted block mb-0.5">
                        {title.directors.length > 1 ? "Directors" : "Director"}
                      </span>
                      <span className="flex flex-wrap gap-x-2 gap-y-0.5">
                        {title.directors.map((d, i) => (
                          <Link
                            key={`${d.id}-${i}`}
                            href={`/movies/people/${d.id}`}
                            className="hover:text-movie"
                          >
                            {d.name}
                          </Link>
                        ))}
                      </span>
                    </div>
                  )}
                  {title.writers.length > 0 && (
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-fg-muted block mb-0.5">
                        Writing
                      </span>
                      <span className="flex flex-wrap gap-x-2 gap-y-0.5">
                        {title.writers.slice(0, 5).map((w, i) => (
                          <Link
                            key={`${w.id}-${i}`}
                            href={`/movies/people/${w.id}`}
                            className="hover:text-movie"
                          >
                            {w.name}
                          </Link>
                        ))}
                      </span>
                    </div>
                  )}
                </div>
              </section>
            )}

            {title.cast.length > 0 && (
              <section>
                <h2 className="text-display text-xs tracking-poster text-fg-muted mb-2">
                  Cast
                </h2>
                <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {title.cast.map((c) => (
                    <li key={c.id}>
                      <Link
                        href={`/movies/people/${c.id}`}
                        className="flex items-center gap-2 group"
                      >
                        {c.profile_path ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={`https://image.tmdb.org/t/p/w92${c.profile_path}`}
                            alt=""
                            className="w-10 h-10 rounded-full object-cover ring-1 ring-white/10 shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-bg-raised ring-1 ring-white/10 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="text-sm truncate group-hover:text-movie">
                            {c.name}
                          </div>
                          {c.character && (
                            <div className="text-[10px] text-fg-muted truncate">
                              {c.character}
                            </div>
                          )}
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {title.trailer_youtube_key && (
              <section>
                <h2 className="text-display text-xs tracking-poster text-fg-muted mb-2">
                  Trailer
                </h2>
                <div className="relative aspect-video rounded-xl overflow-hidden ring-1 ring-white/10 bg-black">
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${title.trailer_youtube_key}`}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="absolute inset-0 w-full h-full"
                  />
                </div>
              </section>
            )}

            {lists.length > 0 && (
              <section>
                <h2 className="text-display text-xs tracking-poster text-fg-muted mb-2">
                  Appears in lists
                </h2>
                <ul className="space-y-1">
                  {lists.map((l) => (
                    <li key={l.list_id + l.rank}>
                      <Link
                        href={`/movies/${l.list_id}`}
                        className="flex items-baseline gap-3 py-1.5 hover:text-movie"
                      >
                        <span className="text-display tabular-nums w-10 text-right text-movie">
                          #{l.rank}
                        </span>
                        <span className="flex-1 min-w-0 truncate">
                          {l.list_title}
                        </span>
                        <span className="text-xs text-fg-muted shrink-0">
                          {authorNames.get(l.user_id) ?? "user"}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          {/* Right-column sidebar: user library controls + off-site links.
              order-1 lg:order-2 so on mobile these jump above the long
              main column (overview, cast, trailer) — these are the primary
              actions on a title page. */}
          <aside className="space-y-4 order-1 lg:order-2">
            <PlexStatus
              tmdbId={Number(title.tmdb_id)}
              mediaType={title.media_type}
              title={title.title}
              releaseYear={
                title.release_year ? Number(title.release_year) || null : null
              }
              canRequest={canRequestPlex}
              canManualSearch={canManualSearch}
            />
            {/* Mobile: 3-tab row with the active one expanded below.
                Desktop: all three cards stacked as before. ActionTabs
                keeps every child mounted so their internal state —
                rating drafts, picker expansion, modal open-state — is
                preserved as the user flips tabs on a phone. */}
            <ActionTabs
              library={
                <TitleReview
                  userSignedIn={!!user}
                  initial={review}
                  categories={categories}
                  titleMeta={{
                    tmdb_id: title.tmdb_id,
                    media_type: title.media_type,
                    title: title.title,
                    poster_path: title.poster_path,
                    release_year: title.release_year,
                    overview: title.overview,
                  }}
                />
              }
              list={
                user ? (
                  <AddToListPicker
                    initialLists={myLists}
                    titleMeta={{
                      tmdb_id: title.tmdb_id,
                      media_type: title.media_type,
                      title: title.title,
                      poster_path: title.poster_path,
                      release_year: title.release_year,
                      overview: title.overview,
                    }}
                  />
                ) : null
              }
              watched={
                user ? (
                  <LogWatch
                    titleMeta={{
                      tmdb_id: title.tmdb_id,
                      media_type: title.media_type,
                      title: title.title,
                      poster_path: title.poster_path,
                      release_year: title.release_year,
                    }}
                  />
                ) : null
              }
            />

            {title.collection_id && (
              <Link
                href={`/movies`}
                className="block text-sm text-fg-muted hover:text-fg"
                title={title.collection_name ?? undefined}
              >
                Part of {title.collection_name}
              </Link>
            )}

            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-fg-muted">
              <a
                href={`https://www.themoviedb.org/${title.media_type}/${title.tmdb_id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-fg"
              >
                TMDB <ExternalLink className="w-3 h-3" />
              </a>
              {title.imdb_id && (
                <a
                  href={`https://www.imdb.com/title/${title.imdb_id}/`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-fg"
                >
                  IMDB <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {title.homepage && (
                <a
                  href={title.homepage}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-fg"
                >
                  Official <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

function formatRuntime(mins: number) {
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

function formatVotes(n: number) {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}
