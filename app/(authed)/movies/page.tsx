import Link from "next/link";
import { Film, Tv, Globe, Plus, ArrowRight } from "lucide-react";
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

  // Pending companion invites — shown as a small badge on the
  // Watch log card so it's noticed from the home screen.
  let pendingInviteCount = 0;
  if (user) {
    const { count } = await supabase
      .from("watch_event_companions")
      .select("event_id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("status", "pending");
    pendingInviteCount = count ?? 0;
  }

  // Recent watches — the last 20 events "on my log": my own + any
  // event I've accepted as a companion. RLS lets us read tagged
  // events, so we overfetch (own + tagged) and filter accepted
  // companions client-side — cheap at this scale.
  type RecentWatch = {
    id: string;
    media_type: "movie" | "tv";
    tmdb_id: number;
    title: string;
    poster_path: string | null;
    watched_on: string;
    mine: boolean;
  };
  const recentWatches: RecentWatch[] = [];
  let watchYearCount = 0;
  if (user) {
    const { data: watchRows } = await supabase
      .from("watch_events")
      .select("id, user_id, media_type, tmdb_id, title, poster_path, watched_on")
      .order("watched_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(60);
    const rows = watchRows ?? [];

    // For rows I don't own, we need their companion status. Batch
    // lookup so we don't N+1 — one query, filtered to me.
    const otherIds = rows.filter((r) => r.user_id !== user.id).map((r) => r.id);
    const acceptedIds = new Set<string>();
    if (otherIds.length > 0) {
      const { data: myCompanions } = await supabase
        .from("watch_event_companions")
        .select("event_id, status")
        .eq("user_id", user.id)
        .in("event_id", otherIds);
      for (const c of myCompanions ?? []) {
        if (c.status === "accepted") acceptedIds.add(c.event_id);
      }
    }

    for (const r of rows) {
      const mine = r.user_id === user.id;
      if (!mine && !acceptedIds.has(r.id)) continue;
      recentWatches.push({
        id: r.id,
        media_type: r.media_type as "movie" | "tv",
        tmdb_id: r.tmdb_id,
        title: r.title,
        poster_path: r.poster_path,
        watched_on: r.watched_on,
        mine,
      });
      if (recentWatches.length >= 20) break;
    }

    // Quick stat: watches this calendar year — surfaces in the card header.
    const thisYear = new Date().getFullYear().toString();
    watchYearCount = recentWatches.filter((r) =>
      r.watched_on.startsWith(thisYear)
    ).length;
  }

  return (
    <div className="space-y-8">
      {/* Editorial header — section marker + big serif headline with
          italic coloured emphasis. The four-thing primer becomes a
          row of small-caps chips under the headline, sitting on the
          same horizontal rhythm as the section labels further down. */}
      <header className="pt-2">
        <div className="mb-4 flex items-center gap-3">
          <span className="font-serif text-xs tracking-[0.06em] text-[#807867]">
            No. 003
          </span>
          <span className="h-px w-10 bg-[#3A332A]" />
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#807867]">
            Discover
          </span>
        </div>
        <h1 className="font-serif text-[2.5rem] font-medium leading-[1.02] tracking-[-0.02em] text-[#F7F3EC] sm:text-[3.75rem] lg:text-[4.5rem]">
          Rank, request,{" "}
          <em className="not-italic font-serif italic text-[#F59E0B]">watch.</em>
        </h1>
        <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#807867]">
          <li>Rank collections</li>
          <li className="text-[#3A332A]">·</li>
          <li>Review movies</li>
          <li className="text-[#3A332A]">·</li>
          <li>Add to Plex</li>
          <li className="text-[#3A332A]">·</li>
          <li>Watch log</li>
        </ul>
      </header>

      <section>
        <TitleSearch />
      </section>

      {/* One unified grid wraps every mid-page section so Plex runs as a
          true sidebar alongside Collections / Watchlist / Your lists /
          Watch log, instead of being pushed below whichever full-width
          section rendered above it (previously only Watchlist + Your
          lists sat beside Plex; Collections pushed it down and Watch
          log rendered under the sidebar with empty space beside it).

          Grid is lg-only so mobile keeps the plain block stack. DOM
          order is Collections → Plex → Watchlist → Lists → Watch log,
          which is exactly the mobile stack we want. On desktop,
          lg:col-start-2 + row-span park Plex in the 280px right
          column and let it span every row, while all the main-column
          items auto-place in col 1 top-to-bottom.

          minmax(0,1fr) on the left column stops horizontal poster
          rows from blowing up the grid track width — a 1fr column
          sizes to its item's min-content, and a horizontal scroll
          row has very wide min-content. */}
      <div
        className={
          canSeePlexActivity
            ? "space-y-8 lg:space-y-0 lg:grid lg:gap-x-10 lg:gap-y-8 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start"
            : "space-y-8"
        }
      >
      {/* Admin-curated collections — pinned to the top while we're
          onboarding testers: the ranking flow is the first thing
          we want friends trying, so it should greet them before
          their personal library/lists do. Move this back down to
          its usual spot below "Your lists" once onboarding settles. */}
      <SectionRow
        title="Collections to rank"
        count={activeCollections.length}
        card
      >
        {activeCollections.length === 0 ? (
          <EmptyCard>No collections yet. An admin can seed one from TMDB.</EmptyCard>
        ) : (
          <PosterRow compact singleRow>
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

      {canSeePlexActivity && (
        // "1 / span 99" explicitly spans 99 rows from row 1. "1 / -1"
        // alone doesn't work here — -1 refers to the last line of the
        // EXPLICIT grid, and we haven't defined explicit rows, so the
        // span collapses to one row and later items get auto-placed
        // into col 2 next to the sidebar.
        <aside className="min-w-0 lg:col-start-2 lg:[grid-row:1/span_99]">
          <PlexActivity />
        </aside>
      )}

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

      {/* Watch log — lives in the main (left) column of the grid so
          the Plex sidebar runs down alongside it instead of leaving
          empty space to its right. */}
      {user && recentWatches.length > 0 && (
        <SectionRow
          title="Watch log"
          count={pendingInviteCount > 0 ? pendingInviteCount : undefined}
          cta={{
            href: "/movies/watches",
            label: watchYearCount > 0 ? `View log · ${watchYearCount} this year` : "View log",
          }}
          card
        >
          <PosterRow compact>
            {recentWatches.map((w) => (
              <PosterTile
                key={w.id}
                href={`/movies/title/${w.media_type}/${w.tmdb_id}`}
                title={w.title}
                subtitle={formatShort(w.watched_on)}
                posterPath={w.poster_path}
                mediaType={w.media_type}
                compact
              />
            ))}
          </PosterRow>
        </SectionRow>
      )}

      {/* If someone has zero watches but pending invites, give them a
          way to see the invites without a poster row to anchor to. */}
      {user && recentWatches.length === 0 && pendingInviteCount > 0 && (
        <SectionRow
          title="Watch log"
          count={pendingInviteCount}
          cta={{ href: "/movies/watches", label: "View log" }}
          card
        >
          <div className="text-sm text-fg-muted">
            {pendingInviteCount === 1
              ? "You have 1 pending tag waiting."
              : `You have ${pendingInviteCount} pending tags waiting.`}
          </div>
        </SectionRow>
      )}
      </div>
    </div>
  );
}

// Short "Mon 15" or "Jan 15" date shown under the poster tile — no
// year so the subtitle stays as tight as the other rows'.
function formatShort(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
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
  singleRow,
}: {
  children: React.ReactNode;
  compact?: boolean;
  /**
   * Keep the horizontal scroll on every breakpoint instead of
   * switching to a wrapping grid on sm+. Use for lists that are
   * better browsed as one scrolling row than as a two- or three-row
   * wall of posters — e.g. the Collections carousel, where 10
   * entries currently wrap and dominate the main column.
   */
  singleRow?: boolean;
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
  if (singleRow) {
    // Children are PosterTile <li>s whose width collapses to w-auto at
    // sm: (they expect a grid to size them). Force a fixed carousel
    // width via a descendant selector so the one-row scroll keeps its
    // poster cadence at every breakpoint. Slightly wider on sm+ so the
    // card doesn't feel cramped next to the Plex sidebar.
    return (
      <ul className="scrollbar-none flex gap-3 sm:gap-4 overflow-x-auto pb-2 -mx-4 px-4 scroll-pl-4 snap-x [&>li]:!w-24 sm:[&>li]:!w-32">
        {children}
      </ul>
    );
  }
  return (
    <ul
      className={`scrollbar-none flex gap-3 overflow-x-auto pb-2 -mx-4 px-4 scroll-pl-4 snap-x sm:grid ${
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
