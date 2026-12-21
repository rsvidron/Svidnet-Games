import Link from "next/link";
import { Users, Library, Star, Trophy } from "lucide-react";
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

  // Personal library counts.
  const libraryCounts = { watchlist: 0, watched: 0, dropped: 0 };
  if (user) {
    const { data: statuses } = await supabase
      .from("media_reviews")
      .select("status")
      .eq("user_id", user.id);
    for (const r of statuses ?? []) {
      if (r.status in libraryCounts)
        libraryCounts[r.status as keyof typeof libraryCounts]++;
    }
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

      {/* 3. Watchlist */}
      <section>
        <h2 className="text-display text-xs tracking-poster text-fg-muted mb-4">
          <Library className="w-3 h-3 inline mr-1 -mt-0.5" />
          Your watchlist
        </h2>
        <Link
          href="/movies/library"
          className="block rounded-xl bg-bg-raised ring-1 ring-white/5 hover:ring-movie/50 transition p-5 flex items-center justify-between gap-4"
        >
          <div className="min-w-0">
            <div className="font-semibold">Watchlist &amp; reviews</div>
            <div className="text-xs text-fg-muted mt-1 flex flex-wrap gap-x-3 gap-y-1">
              <span>{libraryCounts.watchlist} on watchlist</span>
              <span className="inline-flex items-center gap-1">
                <Star className="w-3 h-3 text-gold" />
                {libraryCounts.watched} watched
              </span>
              {libraryCounts.dropped > 0 && (
                <span>{libraryCounts.dropped} dropped</span>
              )}
            </div>
          </div>
          <span className="text-movie text-sm shrink-0">Open →</span>
        </Link>
      </section>

      {/* 4. People */}
      <section>
        <h2 className="text-display text-xs tracking-poster text-fg-muted mb-4">
          <Users className="w-3 h-3 inline mr-1 -mt-0.5" />
          People
        </h2>
        <Link
          href="/movies/people"
          className="block rounded-xl bg-bg-raised ring-1 ring-white/5 hover:ring-movie/50 transition p-5 flex items-center justify-between gap-4"
        >
          <div className="min-w-0">
            <div className="font-semibold">Actors, directors, writers</div>
            <div className="text-xs text-fg-muted mt-1">
              Search TMDB · see filmographies
            </div>
          </div>
          <span className="text-movie text-sm shrink-0">Browse →</span>
        </Link>
      </section>
    </div>
  );
}
