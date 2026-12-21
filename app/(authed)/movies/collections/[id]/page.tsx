import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Users, Trophy, Globe, Lock } from "lucide-react";
import { createClient, getUser } from "@/lib/supabase/server";
import { getMediaStatuses } from "@/lib/overseerr";
import RankButton from "./rank-button";
import OwnerPanel from "./owner-panel";
import RemoveItemButton from "./remove-item-button";
import PlexBadge from "@/components/plex-badge";

export const dynamic = "force-dynamic";

type ItemRow = {
  id: string;
  sort_order: number;
  tmdb_id: string;
  media_type: string;
  title: string;
  poster_path: string | null;
  release_year: string | null;
};

type RankerRow = {
  user_id: string;
  rank: number;
  display_name: string;
};

export default async function CollectionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const user = await getUser();

  const { data: col } = await supabase
    .from("collections")
    .select(
      "id, title, description, cover_poster, is_active, tmdb_collection_id, created_by, is_public, is_default_watchlist"
    )
    .eq("id", id)
    .single();
  if (!col) notFound();

  // Owner means "this is my personal list" — admin-curated gallery
  // collections (is_active=true) are edited from /admin, not here, even
  // by the admin who happens to be their created_by.
  const isOwner =
    !!user && col.created_by === user.id && !col.is_active;

  const { data: itemsRaw } = await supabase
    .from("collection_items")
    .select("id, sort_order, tmdb_id, media_type, title, poster_path, release_year")
    .eq("collection_id", id)
    .order("sort_order", { ascending: true });
  const items: ItemRow[] = itemsRaw ?? [];

  // Does the current user already have a ranking?
  let myListId: string | null = null;
  if (user) {
    const { data: mine } = await supabase
      .from("ranked_lists")
      .select("id")
      .eq("collection_id", id)
      .eq("user_id", user.id)
      .maybeSingle();
    myListId = mine?.id ?? null;
  }

  // Public rankings of this collection (RLS keeps everything but public +
  // own hidden, so this is a consistent, viewer-independent set of lists).
  const { data: lists } = await supabase
    .from("ranked_lists")
    .select("id, user_id")
    .eq("collection_id", id)
    .eq("is_public", true);
  const listIds = (lists ?? []).map((l) => l.id);
  const rankerCount = listIds.length;

  // Pull all answers across those lists so we can compute avg rank per item.
  let allAnswers: {
    list_id: string;
    tmdb_id: string;
    media_type: string;
    rank: number;
  }[] = [];
  if (listIds.length > 0) {
    const { data: rli } = await supabase
      .from("ranked_list_items")
      .select("list_id, tmdb_id, media_type, rank")
      .in("list_id", listIds);
    allAnswers = rli ?? [];
  }

  // Profile names for the per-item breakdown.
  const userIds = Array.from(new Set((lists ?? []).map((l) => l.user_id)));
  const listToUser = new Map(
    (lists ?? []).map((l) => [l.id, l.user_id])
  );
  let nameMap = new Map<string, string>();
  if (userIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, display_name")
      .in("id", userIds);
    nameMap = new Map(
      (profiles ?? []).map((p) => [p.id, p.display_name ?? "Someone"])
    );
  }

  // Aggregate: per (tmdb_id, media_type) key, collect ranks.
  type Bucket = {
    tmdb_id: string;
    media_type: string;
    title: string;
    poster_path: string | null;
    release_year: string | null;
    rankers: RankerRow[];
  };
  const canonicalByKey = new Map<string, Bucket>();
  for (const item of items) {
    const key = `${item.media_type}:${item.tmdb_id}`;
    canonicalByKey.set(key, {
      tmdb_id: item.tmdb_id,
      media_type: item.media_type,
      title: item.title,
      poster_path: item.poster_path,
      release_year: item.release_year,
      rankers: [],
    });
  }

  for (const a of allAnswers) {
    const key = `${a.media_type}:${a.tmdb_id}`;
    const bucket = canonicalByKey.get(key);
    if (!bucket) continue; // user ranked something no longer in the canonical set
    const uid = listToUser.get(a.list_id) ?? "";
    bucket.rankers.push({
      user_id: uid,
      rank: a.rank,
      display_name: nameMap.get(uid) ?? "Someone",
    });
  }

  // Batched Plex availability for every title in this collection.
  const plexStatuses = await getMediaStatuses(
    items.map((it) => ({
      tmdbId: Number(it.tmdb_id),
      mediaType: it.media_type as "movie" | "tv",
    }))
  );

  // Consensus: sort items by average rank ascending; items with no rankers
  // stay at the bottom in their canonical order.
  const consensus = Array.from(canonicalByKey.values()).sort((a, b) => {
    const avgA =
      a.rankers.length > 0
        ? a.rankers.reduce((s, r) => s + r.rank, 0) / a.rankers.length
        : Infinity;
    const avgB =
      b.rankers.length > 0
        ? b.rankers.reduce((s, r) => s + r.rank, 0) / b.rankers.length
        : Infinity;
    return avgA - avgB;
  });

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <Link
        href="/movies"
        className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg"
      >
        <ChevronLeft className="w-4 h-4" />
        Movies
      </Link>

      {/* Hero */}
      <section className="flex items-start gap-5">
        {col.cover_poster ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`https://image.tmdb.org/t/p/w342${col.cover_poster}`}
            alt=""
            className="w-28 sm:w-40 rounded-xl ring-1 ring-border object-cover shrink-0 shadow-card"
          />
        ) : (
          <div className="w-28 sm:w-40 aspect-[2/3] rounded-xl bg-bg-raised ring-1 ring-border shrink-0 bg-poster-fallback" />
        )}
        <div className="min-w-0 flex-1">
          <div className="inline-flex items-center gap-2 mb-3">
            <span className="chip bg-accent/15 text-accent-soft ring-accent/30">
              {col.is_active ? "Collection" : "List"}
            </span>
            {!col.is_active && (
              <span className="chip">
                {col.is_public ? (
                  <><Globe className="w-3 h-3" /> Public</>
                ) : (
                  <><Lock className="w-3 h-3" /> Private</>
                )}
              </span>
            )}
          </div>
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight">
            {col.title}
          </h1>
          {col.description && (
            <p className="mt-3 text-fg-muted text-sm max-w-xl">
              {col.description}
            </p>
          )}
          <div className="mt-4 flex items-center gap-3 text-xs text-fg-muted">
            <span>{items.length} titles</span>
            <span className="text-fg-muted/40">·</span>
            <span className="inline-flex items-center gap-1">
              <Users className="w-3.5 h-3.5" />
              {rankerCount} {rankerCount === 1 ? "ranker" : "rankers"}
            </span>
          </div>
          <div className="mt-5">
            <RankButton collectionId={col.id} alreadyRankingId={myListId} />
          </div>
        </div>
      </section>

      {isOwner && (
        <OwnerPanel
          collectionId={col.id}
          initialTitle={col.title}
          initialDescription={col.description}
          initialIsPublic={col.is_public}
          isDefaultWatchlist={col.is_default_watchlist}
        />
      )}

      {/* For user-owned lists (non-admin-curated), show a simple titles
          view instead of the ranking consensus — ranking is still
          available via the button above, but users expect their list
          page to show what's in it. */}
      {col.created_by && !col.is_active ? (
        <section>
          <h2 className="text-display text-xs tracking-poster text-fg-muted mb-4 before:content-[''] before:inline-block before:w-6 before:h-[2px] before:bg-movie before:mr-3 before:align-middle">
            Titles
          </h2>
          {items.length === 0 ? (
            <div className="card p-8 text-center text-sm text-fg-muted">
              Nothing here yet. Search for a title and use{" "}
              <span className="text-accent">Add to list</span> to drop it in.
            </div>
          ) : (
            <ul className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-3">
              {items.map((item) => (
                <li key={item.id} className="group relative">
                  <Link
                    href={`/movies/title/${item.media_type}/${item.tmdb_id}`}
                    className="poster-link block relative"
                  >
                    {item.poster_path ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`https://image.tmdb.org/t/p/w342${item.poster_path}`}
                        alt=""
                        className="w-full aspect-[2/3] object-cover"
                      />
                    ) : (
                      <div className="w-full aspect-[2/3] bg-bg-muted" />
                    )}
                    <PlexBadge
                      status={
                        plexStatuses.get(`${item.media_type}:${item.tmdb_id}`)
                          ?.status
                      }
                    />
                  </Link>
                  <div className="mt-2 px-0.5">
                    <div className="text-xs sm:text-sm font-medium line-clamp-2 group-hover:text-accent transition-colors">
                      {item.title}
                    </div>
                    {item.release_year && (
                      <div className="text-[10px] text-fg-muted mt-0.5">
                        {item.release_year}
                      </div>
                    )}
                  </div>
                  {isOwner && (
                    <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <RemoveItemButton
                        itemId={item.id}
                        title={item.title}
                      />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {/* Admin-curated collection (is_active=true, including ones that
          happen to have a created_by): show ranking consensus as before. */}
      {col.is_active && (
      <section>
        <h2 className="text-display text-xs tracking-poster text-fg-muted mb-4 before:content-[''] before:inline-block before:w-6 before:h-[2px] before:bg-movie before:mr-3 before:align-middle">
          <Trophy className="w-3 h-3 inline mr-1 -mt-0.5" />
          Consensus
        </h2>
        {rankerCount === 0 ? (
          <div className="rounded-xl bg-bg-raised p-6 text-center text-sm text-fg-muted ring-1 ring-white/5">
            No one has ranked this yet. Be the first — click Rank these above.
          </div>
        ) : (
          <ol className="space-y-2">
            {consensus.map((item, i) => {
              const avg =
                item.rankers.length > 0
                  ? item.rankers.reduce((s, r) => s + r.rank, 0) /
                    item.rankers.length
                  : null;
              return (
                <li
                  key={`${item.media_type}:${item.tmdb_id}`}
                  className="rounded-xl bg-bg-raised ring-1 ring-white/5 p-3 flex gap-3 items-start"
                >
                  <div className="text-display text-3xl text-movie w-10 shrink-0 text-center self-center">
                    {i + 1}
                  </div>
                  <Link
                    href={`/movies/title/${item.media_type}/${item.tmdb_id}`}
                    aria-label={`Open ${item.title}`}
                    className="shrink-0 relative"
                  >
                    {item.poster_path ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`https://image.tmdb.org/t/p/w92${item.poster_path}`}
                        alt=""
                        className="w-12 rounded ring-1 ring-border object-cover hover:ring-accent/50 transition"
                      />
                    ) : (
                      <div className="w-12 aspect-[2/3] rounded bg-bg ring-1 ring-border" />
                    )}
                    <PlexBadge
                      status={
                        plexStatuses.get(`${item.media_type}:${item.tmdb_id}`)
                          ?.status
                      }
                    />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/movies/title/${item.media_type}/${item.tmdb_id}`}
                      className="font-semibold hover:text-movie"
                    >
                      {item.title}
                    </Link>
                    <div className="text-xs text-fg-muted mt-0.5">
                      {item.release_year ?? ""}
                      {item.release_year ? " · " : ""}
                      {avg !== null ? (
                        <>avg {avg.toFixed(1)} across {item.rankers.length}</>
                      ) : (
                        "unranked"
                      )}
                    </div>
                    {item.rankers.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {item.rankers
                          .slice()
                          .sort((a, b) => a.rank - b.rank)
                          .map((r) => (
                            <span
                              key={`${r.user_id}-${r.rank}`}
                              className="inline-flex items-center gap-1 rounded-full bg-bg px-2 py-0.5 text-[10px] text-fg-muted ring-1 ring-white/5"
                            >
                              <span className="text-movie font-semibold">
                                #{r.rank}
                              </span>
                              {r.display_name}
                            </span>
                          ))}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>
      )}
    </div>
  );
}
