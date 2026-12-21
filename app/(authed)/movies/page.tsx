import Link from "next/link";
import { Library, Star, Trophy, Film, Tv, ListPlus, Globe, Plus } from "lucide-react";
import { createClient, getUser } from "@/lib/supabase/server";
import TitleSearch from "./title-search";

export const dynamic = "force-dynamic";

type CollectionRow = {
  id: string;
  title: string;
  description: string | null;
  cover_poster: string | null;
};

export default async function MoviesPage() {
  const supabase = await createClient();
  const user = await getUser();

  // Active collections for the grid.
  const { data: collections } = await supabase
    .from("collections")
    .select("id, title, description, cover_poster")
    .eq("is_active", true)
    .order("updated_at", { ascending: false });
  const activeCollections: CollectionRow[] = collections ?? [];

  const collectionItemCounts = new Map<string, number>();
  const collectionRankerCounts = new Map<string, number>();
  if (activeCollections.length > 0) {
    const ids = activeCollections.map((c) => c.id);
    const { data: itemRows } = await supabase
      .from("collection_items")
      .select("collection_id")
      .in("collection_id", ids);
    for (const r of itemRows ?? []) {
      collectionItemCounts.set(
        r.collection_id,
        (collectionItemCounts.get(r.collection_id) ?? 0) + 1
      );
    }
    const { data: listRows } = await supabase
      .from("ranked_lists")
      .select("collection_id, user_id, is_public")
      .in("collection_id", ids)
      .eq("is_public", true);
    // Dedupe: one ranker per collection.
    const seen = new Map<string, Set<string>>();
    for (const r of listRows ?? []) {
      if (!r.collection_id) continue;
      if (!seen.has(r.collection_id)) seen.set(r.collection_id, new Set());
      seen.get(r.collection_id)!.add(r.user_id);
    }
    for (const [cid, users] of seen) {
      collectionRankerCounts.set(cid, users.size);
    }
  }

  // User's own lists (collections they own), with item counts.
  type MyList = {
    id: string;
    title: string;
    description: string | null;
    is_public: boolean;
    is_default_watchlist: boolean;
    item_count: number;
  };
  let myLists: MyList[] = [];
  if (user) {
    // Only personal lists: a user-created, non-admin-curated collection.
    // is_active=true collections belong to the admin gallery regardless of
    // who created them, so they stay out of "Your lists".
    const { data: ownCols } = await supabase
      .from("collections")
      .select("id, title, description, is_public, is_default_watchlist, updated_at")
      .eq("created_by", user.id)
      .eq("is_active", false)
      .order("is_default_watchlist", { ascending: false })
      .order("updated_at", { ascending: false });
    if (ownCols && ownCols.length > 0) {
      const ids = ownCols.map((c) => c.id);
      const { data: countRows } = await supabase
        .from("collection_items")
        .select("collection_id")
        .in("collection_id", ids);
      const countMap = new Map<string, number>();
      for (const r of countRows ?? []) {
        countMap.set(r.collection_id, (countMap.get(r.collection_id) ?? 0) + 1);
      }
      myLists = ownCols.map((c) => ({
        id: c.id,
        title: c.title,
        description: c.description,
        is_public: c.is_public,
        is_default_watchlist: c.is_default_watchlist,
        item_count: countMap.get(c.id) ?? 0,
      }));
    }
  }

  // Personal library counts + most-recent watchlist posters.
  const libraryCounts = { watchlist: 0, watched: 0, dropped: 0 };
  type WatchlistItem = {
    tmdb_id: string;
    media_type: "movie" | "tv";
    title: string;
    poster_path: string | null;
  };
  let recentWatchlist: WatchlistItem[] = [];
  if (user) {
    const { data: statuses } = await supabase
      .from("media_reviews")
      .select("status")
      .eq("user_id", user.id);
    for (const r of statuses ?? []) {
      if (r.status in libraryCounts)
        libraryCounts[r.status as keyof typeof libraryCounts]++;
    }

    const { data: recent } = await supabase
      .from("media_reviews")
      .select("tmdb_id, media_type, title, poster_path, updated_at")
      .eq("user_id", user.id)
      .eq("status", "watchlist")
      .order("updated_at", { ascending: false })
      .limit(8);
    recentWatchlist = (recent ?? []).map((r) => ({
      tmdb_id: r.tmdb_id,
      media_type: r.media_type as "movie" | "tv",
      title: r.title,
      poster_path: r.poster_path,
    }));
  }

  return (
    <div className="space-y-10 max-w-4xl mx-auto">
      {/* Header */}
      <header className="text-center sm:text-left">
        <div className="inline-block mb-2 px-2 py-0.5 text-[10px] tracking-widest uppercase text-movie ring-1 ring-movie/40 rounded-sm">
          Rankings
        </div>
        <h1 className="text-display text-5xl sm:text-7xl leading-none">
          Movies &amp; <span className="text-movie">Takes</span>
        </h1>
        <p className="text-fg-muted mt-3 text-base">
          Look up any film, rank franchises against friends, track what
          you&apos;ve seen.
        </p>
      </header>

      {/* 1. Search */}
      <section>
        <TitleSearch />
      </section>

      {/* 2. Collections */}
      <section>
        <div className="flex items-baseline justify-between mb-4">
          <h2 className="text-display text-xs tracking-poster text-fg-muted">
            <Trophy className="w-3 h-3 inline mr-1 -mt-0.5" />
            Collections to rank
          </h2>
          <Link
            href="/movies/new"
            className="text-xs text-fg-muted hover:text-fg"
          >
            + Make your own list
          </Link>
        </div>
        {activeCollections.length === 0 ? (
          <div className="rounded-xl bg-bg-raised p-8 text-center text-sm text-fg-muted ring-1 ring-white/5">
            No collections yet. Admin can seed one from a TMDB franchise.
          </div>
        ) : (
          <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {activeCollections.map((c) => {
              const items = collectionItemCounts.get(c.id) ?? 0;
              const rankers = collectionRankerCounts.get(c.id) ?? 0;
              return (
                <li key={c.id}>
                  <Link
                    href={`/movies/collections/${c.id}`}
                    className="group block rounded-xl overflow-hidden ring-1 ring-white/5 bg-bg-raised hover:ring-movie/50 transition"
                  >
                    {c.cover_poster ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`https://image.tmdb.org/t/p/w342${c.cover_poster}`}
                        alt=""
                        className="w-full aspect-[2/3] object-cover"
                      />
                    ) : (
                      <div className="w-full aspect-[2/3] bg-bg" />
                    )}
                    <div className="p-3">
                      <div className="font-semibold text-sm truncate group-hover:text-movie">
                        {c.title}
                      </div>
                      <div className="text-[10px] text-fg-muted mt-1 flex items-center gap-2">
                        <span>{items} titles</span>
                        <span className="opacity-40">·</span>
                        <span>
                          {rankers} ranker{rankers === 1 ? "" : "s"}
                        </span>
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* 2b. Your own lists (user-created collections) */}
      {user && (
        <section>
          <div className="flex items-baseline justify-between mb-4">
            <h2 className="text-display text-xs tracking-poster text-fg-muted">
              <ListPlus className="w-3 h-3 inline mr-1 -mt-0.5" />
              Your lists
              {myLists.length > 0 && (
                <span className="opacity-60 ml-1">· {myLists.length}</span>
              )}
            </h2>
            <Link
              href="/movies/collections/new"
              className="inline-flex items-center gap-1 text-xs text-fg-muted hover:text-fg"
            >
              <Plus className="w-3 h-3" /> New list
            </Link>
          </div>
          {myLists.length === 0 ? (
            <div className="rounded-xl bg-bg-raised p-8 text-center text-sm text-fg-muted ring-1 ring-white/5">
              You don&apos;t have any lists yet.{" "}
              <Link
                href="/movies/collections/new"
                className="text-movie hover:underline"
              >
                Create one
              </Link>
              .
            </div>
          ) : (
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {myLists.map((l) => (
                <li key={l.id}>
                  <Link
                    href={`/movies/collections/${l.id}`}
                    className="group block rounded-xl ring-1 ring-white/5 bg-bg-raised hover:ring-movie/50 transition p-4"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="font-semibold text-sm truncate group-hover:text-movie">
                        {l.title}
                      </div>
                      {l.is_public && (
                        <Globe className="w-3 h-3 text-fg-muted shrink-0" />
                      )}
                    </div>
                    {l.description && (
                      <div className="text-xs text-fg-muted line-clamp-2">
                        {l.description}
                      </div>
                    )}
                    <div className="text-[10px] text-fg-muted mt-2">
                      {l.item_count} title{l.item_count === 1 ? "" : "s"}
                      {l.is_default_watchlist && (
                        <span className="ml-2 inline-flex items-center gap-1 px-1.5 py-0.5 bg-movie/10 ring-1 ring-movie/30 text-movie uppercase tracking-wider text-[9px] rounded-sm">
                          Watchlist
                        </span>
                      )}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* 3. Watchlist — inline poster strip, full library one click away */}
      <section>
        <div className="flex items-baseline justify-between mb-4">
          <h2 className="text-display text-xs tracking-poster text-fg-muted">
            <Library className="w-3 h-3 inline mr-1 -mt-0.5" />
            Your watchlist
            {libraryCounts.watchlist > 0 && (
              <span className="opacity-60 ml-1">· {libraryCounts.watchlist}</span>
            )}
          </h2>
          <Link
            href="/movies/library"
            className="text-xs text-fg-muted hover:text-fg"
          >
            View library
            {libraryCounts.watched > 0 && (
              <span className="ml-1 inline-flex items-center gap-0.5">
                <Star className="w-3 h-3 text-gold" />
                {libraryCounts.watched}
              </span>
            )}{" "}
            →
          </Link>
        </div>
        {recentWatchlist.length === 0 ? (
          <div className="rounded-xl bg-bg-raised p-8 text-center text-sm text-fg-muted ring-1 ring-white/5">
            Nothing on your watchlist yet. Search above and tap a title to add
            it.
          </div>
        ) : (
          <ul className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 gap-3">
            {recentWatchlist.map((r) => {
              const Icon = r.media_type === "tv" ? Tv : Film;
              return (
                <li key={`${r.media_type}:${r.tmdb_id}`}>
                  <Link
                    href={`/movies/title/${r.media_type}/${r.tmdb_id}`}
                    title={r.title}
                    className="group block"
                  >
                    {r.poster_path ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`https://image.tmdb.org/t/p/w185${r.poster_path}`}
                        alt=""
                        className="w-full aspect-[2/3] rounded-lg object-cover ring-1 ring-white/10 group-hover:ring-movie/60 transition"
                      />
                    ) : (
                      <div className="w-full aspect-[2/3] rounded-lg bg-bg-raised ring-1 ring-white/10 flex items-center justify-center">
                        <Icon className="w-5 h-5 text-fg-muted" />
                      </div>
                    )}
                    <div className="text-[11px] font-medium mt-1 line-clamp-2 group-hover:text-movie">
                      {r.title}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
