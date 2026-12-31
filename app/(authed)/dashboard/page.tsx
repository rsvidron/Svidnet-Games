import Link from "next/link";
import { Clapperboard, Trophy, ArrowRight, Plus, Film, Tv } from "lucide-react";
import { createClient, getUser } from "@/lib/supabase/server";
import LinkTile from "./link-tile";
import AddLink from "./add-link";
import {
  getRecentlyAddedMedia,
  getRecentlyRequested,
  overseerrConfigured,
  type RecentMediaRef,
} from "@/lib/overseerr";
import { tmdbGetTitleLite, type TmdbTitleLite } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

type DashboardLinkRow = {
  id: string;
  title: string;
  url: string;
  description: string | null;
  icon_url: string | null;
  is_featured: boolean;
  is_shared: boolean;
  created_by: string;
};

type CollectionCover = { id: string; cover_poster: string | null };

export default async function DashboardPage() {
  const supabase = await createClient();
  const user = await getUser();
  // The (authed) layout already redirects when there's no user, but
  // TypeScript doesn't know that — assert here so link-tile props stay
  // non-nullable without an "!" on every usage.
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, can_request_plex, can_manual_search, display_name")
    .eq("id", user.id)
    .single();
  const isAdmin = profile?.role === "admin";
  const canSeePlexActivity = !!(
    profile?.can_request_plex || profile?.can_manual_search
  );
  // First-name greeting — fall back to email local-part so the hero
  // never reads "Welcome back, undefined".
  const firstName =
    profile?.display_name?.split(/\s+/)[0] ??
    user.email?.split("@")[0] ??
    "friend";

  // Top-3 featured collections for the Movies destination's poster
  // stack. Picks the admin-pinned ones first so the backdrop reflects
  // what's being promoted on /movies right now.
  const { data: coverRows } = await supabase
    .from("collections")
    .select("id, cover_poster, is_featured, updated_at")
    .eq("is_active", true)
    .order("is_featured", { ascending: false })
    .order("updated_at", { ascending: false })
    .limit(3);
  const movieCovers: CollectionCover[] = (coverRows ?? []).filter(
    (c) => c.cover_poster
  );

  const { data: linkRows } = await supabase
    .from("dashboard_links")
    .select(
      "id, title, url, description, icon_url, is_featured, is_shared, created_by"
    )
    .order("is_featured", { ascending: false })
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });
  const links: DashboardLinkRow[] = linkRows ?? [];
  const featuredOrder = links
    .filter((l) => l.is_featured)
    .map((l) => l.id);

  // Pull Plex activity up here so the horizontal rows sit next to the
  // other sections in the DOM, not as a sidebar. Enriches with TMDB so
  // we have poster_path + title for the row cards.
  const plex = await loadPlexFeeds(canSeePlexActivity);

  return (
    <div className="space-y-12 sm:space-y-16">
      {/* Hero — big serif greeting carrying the same editorial weight
          as the landing page. Section marker above, hairline, big
          italic-coloured first name. Lets the greeting feel like a
          real chapter opener on desktop; on mobile it stays tight
          with smaller type. */}
      <section className="pt-2">
        <div className="mb-5 flex items-center gap-3">
          <span className="font-serif text-xs tracking-[0.06em] text-[#807867]">
            No. 002
          </span>
          <span className="h-px w-10 bg-[#3A332A]" />
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#807867]">
            At home
          </span>
        </div>
        <h1 className="font-serif text-[2.75rem] font-medium leading-[1.02] tracking-[-0.02em] text-[#F7F3EC] sm:text-[4.5rem] lg:text-[5.5rem]">
          Welcome back,{" "}
          <em className="not-italic font-serif italic text-[#F59E0B]">
            {firstName}.
          </em>
        </h1>
        <p className="mt-4 max-w-xl font-serif text-base italic text-[#B8AFA0] sm:text-lg">
          Shortcuts, what&apos;s new on Plex, and the two sides of Svidnet —
          one page, one glance.
        </p>
      </section>

      {/* Destinations — two big magazine-style cards. Movies gets a
          tilted poster-stack backdrop drawn from the current featured
          collections; Wrestling leans on type + a soft red backdrop
          since we have no wrestling poster assets yet. Both stay the
          same height so the row reads as one spread. */}
      <section className="grid gap-5 lg:grid-cols-2 lg:gap-6">
        <MoviesDestination covers={movieCovers} />
        <WrestlingDestination />
      </section>

      {/* Links row — compact pill-cards, wrap on wide screens so the
          whole set shows without scrolling, but each card is small so
          the row is a RIBBON, not a grid of slabs. */}
      <section>
        <SectionHeader
          numeral="III."
          numeralColor="#B8AFA0"
          label="Your links"
          count={links.length}
          action={<AddLink />}
        />
        {links.length > 0 ? (
          <ul className="flex flex-wrap gap-2.5">
            {links.map((l) => (
              <li key={l.id} className="w-full sm:w-[220px]">
                <LinkTile
                  link={l}
                  currentUserId={user.id}
                  isAdmin={isAdmin}
                  featuredOrder={l.is_featured ? featuredOrder : undefined}
                />
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex items-center gap-3 rounded-xl border border-dashed border-[#2E2820] px-4 py-6 text-sm text-[#B8AFA0]">
            <Plus className="h-4 w-4 text-[#807867]" />
            No links yet. Add one — anyone signed in can share.
          </div>
        )}
      </section>

      {plex.added.length > 0 && (
        <PosterRow
          numeral="IV."
          numeralColor="#5EEAD4"
          label="Recently on Plex"
          sideBadge={{ text: "Live feed", color: "#5EEAD4" }}
          items={plex.added}
          timestampLabel="Added"
          markNewest
        />
      )}

      {plex.requested.length > 0 && (
        <PosterRow
          numeral="V."
          numeralColor="#F59E0B"
          label="Recently requested"
          sideBadge={{
            text: `${plex.requested.filter((r) => r.status !== "AVAILABLE").length} pending`,
            color: "#F59E0B",
          }}
          items={plex.requested}
          timestampLabel="Requested"
          showStatus
        />
      )}
    </div>
  );
}

function SectionHeader({
  numeral,
  numeralColor,
  label,
  count,
  action,
  sideBadge,
}: {
  numeral: string;
  numeralColor: string;
  label: string;
  count?: number;
  action?: React.ReactNode;
  sideBadge?: { text: string; color: string };
}) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4">
      <div className="min-w-0">
        <div className="flex items-baseline gap-3">
          <span
            className="font-serif text-2xl font-semibold leading-none"
            style={{ color: numeralColor }}
          >
            {numeral}
          </span>
          <h2 className="font-serif text-xl font-semibold leading-none text-[#F7F3EC] sm:text-2xl">
            {label}
          </h2>
          {typeof count === "number" && (
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#807867]">
              {count} {count === 1 ? "item" : "items"}
            </span>
          )}
        </div>
      </div>
      {sideBadge && (
        <span
          className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.16em]"
          style={{ color: sideBadge.color }}
        >
          {sideBadge.text}
        </span>
      )}
      {action}
    </div>
  );
}

function MoviesDestination({ covers }: { covers: CollectionCover[] }) {
  // Pad with nulls so the poster-stack always renders three slots —
  // keeps the composition balanced when there are fewer than three
  // active collections to pull from.
  const slots: (CollectionCover | null)[] = [
    covers[0] ?? null,
    covers[1] ?? null,
    covers[2] ?? null,
  ];

  return (
    <Link
      href="/movies"
      className="group relative flex h-[320px] flex-col justify-between overflow-hidden rounded-2xl border border-[#2E2820] bg-[#120F0C] p-7 transition-colors hover:border-[#4A3F30] sm:h-[380px]"
    >
      {/* Poster stack — right-side composition, tilted, with a dark
          gradient wash so text stays readable. absolute-positioned so
          the card's padded content stays on top. */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute inset-y-0 right-0 w-[60%]">
          {slots[0] && (
            <PosterChip
              path={slots[0].cover_poster}
              className="absolute right-12 top-1/2 h-[80%] w-[46%] -translate-y-1/2 -rotate-[8deg]"
            />
          )}
          {slots[1] && (
            <PosterChip
              path={slots[1].cover_poster}
              className="absolute right-[28%] top-1/2 h-[90%] w-[50%] -translate-y-1/2 rotate-[4deg] ring-1 ring-white/10"
            />
          )}
          {slots[2] && (
            <PosterChip
              path={slots[2].cover_poster}
              className="absolute -right-6 top-1/2 h-[72%] w-[42%] -translate-y-1/2 rotate-[11deg]"
            />
          )}
        </div>
        <div className="absolute inset-0 bg-[linear-gradient(90deg,#120F0C_42%,rgba(18,15,12,0.55)_70%,rgba(18,15,12,0.25)_100%)]" />
        <div className="absolute -left-20 top-0 h-56 w-56 bg-[radial-gradient(circle,rgba(245,158,11,0.15)_0%,transparent_60%)]" />
      </div>

      <div className="relative">
        <div className="mb-3 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F59E0B]">
          <Clapperboard className="h-3.5 w-3.5" /> I. Movies
        </div>
        <h2 className="font-serif text-[2.25rem] font-semibold leading-[1.02] tracking-[-0.02em] text-[#F7F3EC] sm:text-[2.75rem]">
          Rank the{" "}
          <em className="not-italic font-serif italic text-[#F59E0B]">films.</em>
        </h2>
        <p className="mt-2 max-w-[22rem] text-sm text-[#B8AFA0]">
          Collections to rank, your watchlist, lists, and the Plex
          request flow — in one place.
        </p>
      </div>

      <div className="relative flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F59E0B]/50 bg-[#F59E0B]/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-[#F7F3EC] transition-colors group-hover:border-[#F59E0B] group-hover:bg-[#F59E0B]/20">
          Open movies <ArrowRight className="h-3.5 w-3.5" />
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#807867]">
          /movies
        </span>
      </div>
    </Link>
  );
}

function WrestlingDestination() {
  return (
    <Link
      href="/wrestling"
      className="group relative flex h-[320px] flex-col justify-between overflow-hidden rounded-2xl border border-[#2E2820] bg-[#120F0C] p-7 transition-colors hover:border-[#5A2A26] sm:h-[380px]"
    >
      {/* Typographic backdrop — until there are wrestling posters, a
          huge ghosted serif "PPV" sits behind the headline, with a
          soft red wash from the top-right so the card still reads as
          its own territory. */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -right-24 -top-16 h-80 w-80 bg-[radial-gradient(circle,rgba(239,68,68,0.22)_0%,transparent_60%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(135deg,transparent_0%,transparent_55%,rgba(239,68,68,0.08)_100%)]" />
        <div className="absolute inset-y-0 right-0 flex items-center pr-4 opacity-[0.07] sm:pr-10">
          <span className="font-serif text-[9rem] font-bold italic leading-none tracking-[-0.03em] text-[#EF4444] sm:text-[12rem]">
            PPV
          </span>
        </div>
      </div>

      <div className="relative">
        <div className="mb-3 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#EF4444]">
          <Trophy className="h-3.5 w-3.5" /> II. Wrestling
        </div>
        <h2 className="font-serif text-[2.25rem] font-semibold leading-[1.02] tracking-[-0.02em] text-[#F7F3EC] sm:text-[2.75rem]">
          Call the{" "}
          <em className="not-italic font-serif italic text-[#EF4444]">PPV.</em>
        </h2>
        <p className="mt-2 max-w-[22rem] text-sm text-[#B8AFA0]">
          Every match on the card, every pick made before the bell,
          scored after the show.
        </p>
      </div>

      <div className="relative flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EF4444]/50 bg-[#EF4444]/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-[#F7F3EC] transition-colors group-hover:border-[#EF4444] group-hover:bg-[#EF4444]/20">
          Open wrestling <ArrowRight className="h-3.5 w-3.5" />
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#807867]">
          /wrestling
        </span>
      </div>
    </Link>
  );
}

function PosterChip({
  path,
  className,
}: {
  path: string | null;
  className: string;
}) {
  if (!path) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://image.tmdb.org/t/p/w342${path}`}
      alt=""
      aria-hidden
      className={`rounded-md object-cover shadow-[0_14px_28px_-12px_rgba(0,0,0,0.9)] ${className}`}
    />
  );
}

type EnrichedRow = RecentMediaRef & { tmdb: TmdbTitleLite };

async function loadPlexFeeds(enabled: boolean): Promise<{
  added: EnrichedRow[];
  requested: EnrichedRow[];
}> {
  if (!enabled || !overseerrConfigured()) return { added: [], requested: [] };
  const [added, requested] = await Promise.all([
    getRecentlyAddedMedia(14),
    getRecentlyRequested(14),
  ]);
  const [addedFull, requestedFull] = await Promise.all([
    enrichWithTmdb(added),
    enrichWithTmdb(requested),
  ]);
  return { added: addedFull, requested: requestedFull };
}

async function enrichWithTmdb(rows: RecentMediaRef[]): Promise<EnrichedRow[]> {
  const enriched = await Promise.all(
    rows.map(async (r) => {
      const tmdb = await tmdbGetTitleLite(r.mediaType, r.tmdbId);
      if (!tmdb) return null;
      return { ...r, tmdb };
    })
  );
  return enriched.filter((r): r is EnrichedRow => r !== null);
}

function PosterRow({
  numeral,
  numeralColor,
  label,
  sideBadge,
  items,
  timestampLabel,
  showStatus,
  markNewest,
}: {
  numeral: string;
  numeralColor: string;
  label: string;
  sideBadge: { text: string; color: string };
  items: EnrichedRow[];
  timestampLabel: string;
  showStatus?: boolean;
  markNewest?: boolean;
}) {
  return (
    <section>
      <SectionHeader
        numeral={numeral}
        numeralColor={numeralColor}
        label={label}
        sideBadge={sideBadge}
      />
      {/* Negative margins + px padding let the row scroll edge-to-edge
          while the content pad lines up with the rest of the page. */}
      <ul className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 scroll-pl-4 sm:-mx-6 sm:px-6">
        {items.map((row, i) => (
          <li
            key={`${row.mediaType}:${row.tmdbId}`}
            className="w-[128px] shrink-0 snap-start sm:w-[150px]"
          >
            <Link
              href={`/movies/title/${row.mediaType}/${row.tmdbId}`}
              className="group block"
              title={row.tmdb.title}
            >
              <div className="relative overflow-hidden rounded-md ring-1 ring-white/5 shadow-[0_10px_20px_-8px_rgba(0,0,0,0.8)] transition-transform group-hover:-translate-y-0.5">
                {row.tmdb.poster_path ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`https://image.tmdb.org/t/p/w342${row.tmdb.poster_path}`}
                    alt=""
                    className="aspect-[2/3] w-full object-cover"
                  />
                ) : (
                  <div className="flex aspect-[2/3] w-full items-center justify-center bg-[#0F0D0A]">
                    {row.mediaType === "tv" ? (
                      <Tv className="h-5 w-5 text-[#807867]" />
                    ) : (
                      <Film className="h-5 w-5 text-[#807867]" />
                    )}
                  </div>
                )}
                {markNewest && i === 0 && (
                  <div className="absolute left-1.5 top-1.5 rounded-sm bg-[#5EEAD4]/15 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-[0.1em] text-[#5EEAD4] ring-1 ring-[#5EEAD4]/30">
                    New
                  </div>
                )}
                {showStatus && <StatusChip status={row.status} />}
              </div>
              <div className="mt-2 line-clamp-1 font-serif text-[13px] font-semibold text-[#F2EDE3]">
                {row.tmdb.title}
              </div>
              <div className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#807867]">
                {timestampLabel.toLowerCase()}{" "}
                {formatAgo(row.mediaAddedAt ?? row.requestedAt)}
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function StatusChip({ status }: { status: RecentMediaRef["status"] }) {
  if (status === "PROCESSING") {
    return (
      <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center gap-1 rounded-sm bg-black/70 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-[#F59E0B] backdrop-blur-sm">
        <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" /> Downloading
      </div>
    );
  }
  if (status === "PENDING") {
    return (
      <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center gap-1 rounded-sm bg-black/70 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-[#FBBF24] backdrop-blur-sm">
        <span className="h-1.5 w-1.5 rounded-full bg-[#FBBF24]" /> Pending
      </div>
    );
  }
  return null;
}

function formatAgo(dateStr: string | undefined): string {
  if (!dateStr) return "recently";
  const then = new Date(dateStr).getTime();
  if (Number.isNaN(then)) return "recently";
  const minutes = Math.round((Date.now() - then) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.round(days / 30);
  if (months < 12) return `${months}mo ago`;
  const years = Math.round(months / 12);
  return `${years}y ago`;
}
