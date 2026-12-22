import Link from "next/link";
import { Film, Tv, Globe, Plus, ArrowRight, CalendarCheck } from "lucide-react";
import { createClient, getUser } from "@/lib/supabase/server";
import { getMediaStatuses, type MediaStatus } from "@/lib/overseerr";
import TitleSearch from "./title-search";
import PlexBadge from "@/components/plex-badge";
import PlexActivity from "./plex-activity";

export const dynamic = "force-dynamic";

type CollectionRow = {
  id: string;
  title: string;
  description: string | null;
  cover_poster: string | null;
  is_featured: boolean | null;
};

export default async function MoviesPage() {
  const supabase = await createClient();
  const user = await getUser();

  // Active collections for the grid. Featured ones (admin-pinned)
  // always lead; within each bucket we fall back to most-recently
  // updated so new or edited collections still surface.
  const { data: collections } = await supabase
    .from("collections")
    .select("id, title, description, cover_poster, is_featured")
    .eq("is_active", true)
    .order("is_featured", { ascending: false })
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

  // Batched Plex availability for the watchlist row. Overseerr is slow-ish
  // per call so we only lookup what we're about to render.
  const plexStatuses = await getMediaStatuses(
    recentWatchlist.map((r) => ({
      tmdbId: Number(r.tmdb_id),
      mediaType: r.media_type,
    }))
  );

  // Gate the Plex activity sidebar on request access — it shows what other
  // users have requested, which is only useful to someone who can request
  // themselves. can_manual_search is a strict superset in practice.
  let canSeePlexActivity = false;
  if (user) {
    const { data: perm } = await supabase
      .from("profiles")
      .select("can_request_plex, can_manual_search")
      .eq("id", user.id)
      .single();
    canSeePlexActivity = !!(perm?.can_request_plex || perm?.can_manual_search);
  }

  // Pending companion invites — the small red-dot driver on the Watch
  // log chip. Head-only count so we don't pull the rows we'll never
  // show here.
  let pendingInviteCount = 0;
  if (user) {
    const { count } = await supabase
      .from("watch_event_companions")
      .select("event_id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("status", "pending");
    pendingInviteCount = count ?? 0;
  }

  return (
    <div className="space-y-8">
      {/* Header — Overseerr-style: title left, big search below */}
      <header className="pt-2">
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">
          Discover
        </h1>
        <p className="text-fg-muted mt-1 text-sm">
          Search anything on TMDB, track what you&apos;re watching, share lists.
        </p>
      </header>

      <section>
        <TitleSearch />
      </section>

      {/* Grid activates only at lg so mobile stays a plain block.
          Under `grid`, a 1fr implicit column sizes to its grid item's
          min-content, and a horizontal scroll row has very wide
          min-content — which was forcing the whole page to ~700px
          on a 375px phone no matter what `min-w-0` said. */}
      <div
        className={
          canSeePlexActivity
            ? // On mobile the two columns stack as plain block children;
              // space-y-12 adds the gap between them (between "Collections
              // to rank" and "Recently on Plex"). Desktop uses the grid's
              // own gap-10 and zeros out space-y so stacking rules don't
              // double up.
              "space-y-8 lg:space-y-0 lg:grid lg:gap-10 lg:grid-cols-[1fr_280px] lg:items-start"
            : ""
        }
      >
        <div className="space-y-8 min-w-0">

      {/* Watchlist — the Overseerr "Continue" row */}
      {recentWatchlist.length > 0 && (
        <SectionRow
          title="Your watchlist"
          count={libraryCounts.watchlist}
          cta={{ href: "/movies/library", label: "View library" }}
          card
        >
          <PosterRow>
            {recentWatchlist.map((r) => (
              <PosterTile
                key={`${r.media_type}:${r.tmdb_id}`}
                href={`/movies/title/${r.media_type}/${r.tmdb_id}`}
                title={r.title}
                posterPath={r.poster_path}
                mediaType={r.media_type}
                plexStatus={
                  plexStatuses.get(`${r.media_type}:${r.tmdb_id}`)?.status
                }
              />
            ))}
          </PosterRow>
        </SectionRow>
      )}

      {/* My lists — Overseerr-style request/list cards */}
      {user && (
        <SectionRow
          title="Your lists"
          count={myLists.length}
          cta={{
            href: "/movies/collections/new",
            label: "New list",
            primary: true,
          }}
        >
          {myLists.length === 0 ? (
            <EmptyCard>
              You don&apos;t have any lists yet.{" "}
              <Link
                href="/movies/collections/new"
                className="text-accent hover:underline"
              >
                Create one
              </Link>
              .
            </EmptyCard>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {myLists.map((l) => (
                <Link
                  key={l.id}
                  href={`/movies/collections/${l.id}`}
                  className="group card p-4 hover:ring-accent/40 transition-all"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-base truncate group-hover:text-accent">
                        {l.title}
                      </div>
                      {l.description && (
                        <p className="text-xs text-fg-muted line-clamp-2 mt-1">
                          {l.description}
                        </p>
                      )}
                    </div>
                    {l.is_public && (
                      <Globe className="w-3.5 h-3.5 text-fg-muted shrink-0 mt-1" />
                    )}
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <span className="text-xs text-fg-muted">
                      {l.item_count} {l.item_count === 1 ? "title" : "titles"}
                    </span>
                    {l.is_default_watchlist && (
                      <span className="chip text-[10px] bg-accent/15 text-accent-soft ring-accent/30">
                        Watchlist
                      </span>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </SectionRow>
      )}

      {/* Admin-curated collections — compact size on mobile so this row
          matches the Plex activity rows below it (same tile width, same
          label density). Desktop keeps the grid layout. */}
      <SectionRow
        title="Collections to rank"
        count={activeCollections.length}
        card
      >
        {activeCollections.length === 0 ? (
          <EmptyCard>No collections yet. An admin can seed one from TMDB.</EmptyCard>
        ) : (
          <PosterRow compact>
            {activeCollections.map((c) => {
              const items = collectionItemCounts.get(c.id) ?? 0;
              const rankers = collectionRankerCounts.get(c.id) ?? 0;
              return (
                <PosterTile
                  key={c.id}
                  href={`/movies/collections/${c.id}`}
                  title={c.title}
                  subtitle={`${items} titles · ${rankers} ${rankers === 1 ? "ranker" : "rankers"}`}
                  posterPath={c.cover_poster}
                  compact
                  featured={!!c.is_featured}
                />
              );
            })}
          </PosterRow>
        )}
      </SectionRow>
        </div>

        {/* Plex activity sidebar — stacks below on <lg and only renders
            for users with request access. */}
        {canSeePlexActivity && <PlexActivity />}
      </div>

      {/* Watch log entry — seek-out feature, so it lives at the very
          bottom. Still carries a pending-invite badge when applicable
          so you don't miss a tag someone sent you. */}
      {user && (
        <div className="flex flex-wrap gap-2 pt-2">
          <Link
            href="/movies/watches"
            className="relative inline-flex items-center gap-1.5 rounded-full bg-bg-raised ring-1 ring-border hover:ring-border-strong px-3 py-1.5 text-xs text-fg-muted hover:text-fg"
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            Watch log
            {pendingInviteCount > 0 && (
              <span className="ml-0.5 inline-flex items-center justify-center min-w-[1.25rem] h-4 px-1 rounded-full bg-accent text-white text-[10px] font-semibold">
                {pendingInviteCount}
              </span>
            )}
          </Link>
        </div>
      )}
    </div>
  );
}

function SectionRow({
  title,
  count,
  cta,
  children,
  card,
}: {
  title: string;
  count?: number;
  cta?: { href: string; label: string; primary?: boolean };
  children: React.ReactNode;
  /**
   * Wrap the section in the same `card p-4` container used by the Plex
   * activity sidebar so sibling panels read as the same component. The
   * horizontal scroll rows inside already use `-mx-4 px-4` to escape
   * parent padding, so they continue to bleed edge-to-edge of the card.
   */
  card?: boolean;
}) {
  return (
    <section className={card ? "card p-4" : ""}>
      <div className={`flex items-center justify-between ${card ? "mb-3" : "mb-4"}`}>
        <h2
          className={
            card
              ? "text-sm font-semibold tracking-tight"
              : "text-lg font-semibold tracking-tight"
          }
        >
          {title}
          {typeof count === "number" && count > 0 && (
            <span className="text-fg-muted font-normal ml-2 text-xs">
              {count}
            </span>
          )}
        </h2>
        {cta && (
          <Link
            href={cta.href}
            className={
              cta.primary
                ? "btn-primary text-xs px-3 py-1.5"
                : "inline-flex items-center gap-1 text-xs text-fg-muted hover:text-fg"
            }
          >
            {cta.primary && <Plus className="w-3.5 h-3.5" />}
            {cta.label}
            {!cta.primary && <ArrowRight className="w-3.5 h-3.5" />}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

function PosterRow({
  children,
  compact,
}: {
  children: React.ReactNode;
  compact?: boolean;
}) {
  // compact: mobile row keeps horizontal scroll but packs tiles at the
  // same cadence as the Plex activity rows (w-20). Desktop grid is
  // unchanged — the compact flag only drives mobile width.
  // -mx-4 extends the scroll area out to the card's inner border so
  // tiles can still bleed past the right edge as you swipe; px-4 matches
  // the card's own p-4, so the first tile sits at the same inset as
  // the gap between tiles. scroll-pl-4 tells snap to treat that padding
  // as the snap edge — otherwise snap-start pre-scrolls past it on load
  // and the first tile ends up flush with the card border.
  return (
    <ul
      className={`flex gap-3 overflow-x-auto pb-2 -mx-4 px-4 scroll-pl-4 snap-x sm:grid ${
        compact ? "sm:grid-cols-5 lg:grid-cols-8" : "sm:grid-cols-4 lg:grid-cols-6"
      } sm:gap-4 sm:mx-0 sm:px-0 sm:overflow-visible`}
    >
      {children}
    </ul>
  );
}

function PosterTile({
  href,
  title,
  subtitle,
  posterPath,
  mediaType,
  plexStatus,
  compact,
  featured,
}: {
  href: string;
  title: string;
  subtitle?: string;
  posterPath: string | null;
  mediaType?: "movie" | "tv";
  plexStatus?: MediaStatus;
  compact?: boolean;
  featured?: boolean;
}) {
  const Icon = mediaType === "tv" ? Tv : Film;
  // Featured gets a gold ring + soft outer glow so admin-pinned
  // collections pop out of the scroll row.
  const featuredClass = featured
    ? "ring-2 ring-gold shadow-[0_0_18px_-2px_rgba(255,184,0,0.55)]"
    : "";
  return (
    <li
      className={`shrink-0 ${compact ? "w-24" : "w-28"} sm:w-auto snap-start`}
    >
      <Link
        href={href}
        className={`poster-link block relative ${featuredClass}`}
        title={title}
      >
        {posterPath ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`https://image.tmdb.org/t/p/w342${posterPath}`}
            alt=""
            className="w-full aspect-[2/3] object-cover"
          />
        ) : (
          <div className="w-full aspect-[2/3] bg-bg-muted flex items-center justify-center">
            <Icon className="w-6 h-6 text-fg-subtle" />
          </div>
        )}
        <PlexBadge status={plexStatus} />
      </Link>
      <div className={`${compact ? "mt-1" : "mt-2"} px-0.5`}>
        <div
          className={`${
            compact ? "text-[11px] leading-tight line-clamp-3" : "text-xs line-clamp-2"
          } sm:text-sm sm:line-clamp-2 font-medium`}
        >
          {title}
        </div>
        {subtitle && (
          <div
            className={`${
              compact ? "text-[10px] line-clamp-1" : "text-[10px]"
            } sm:text-xs text-fg-muted mt-0.5`}
          >
            {subtitle}
          </div>
        )}
      </div>
    </li>
  );
}

function EmptyCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="card p-8 text-center text-sm text-fg-muted">{children}</div>
  );
}
