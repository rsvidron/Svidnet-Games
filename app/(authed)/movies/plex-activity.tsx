import Link from "next/link";
import { Check, Download, Clock, Film, Tv } from "lucide-react";
import {
  getRecentlyAddedMedia,
  getRecentlyRequested,
  overseerrConfigured,
  type RecentMediaRef,
} from "@/lib/overseerr";
import { tmdbGetTitleLite, type TmdbTitleLite } from "@/lib/tmdb";

// Pulls both sections at this size. Mobile swipes through them
// horizontally, desktop stacks them in the sidebar and the page
// scrolls to reveal — more content either way without crowding the
// first screen.
const LIMIT = 20;

export default async function PlexActivity() {
  if (!overseerrConfigured()) return null;

  // Hit Overseerr first (one batch of ~3 calls) then TMDB-enrich in parallel.
  const [added, requested] = await Promise.all([
    getRecentlyAddedMedia(LIMIT),
    getRecentlyRequested(LIMIT),
  ]);

  const [addedFull, requestedFull] = await Promise.all([
    enrichWithTmdb(added),
    enrichWithTmdb(requested),
  ]);

  // Hide the whole widget if Overseerr has nothing — a fresh install.
  if (addedFull.length === 0 && requestedFull.length === 0) return null;

  return (
    <aside className="space-y-6 lg:space-y-5">
      {addedFull.length > 0 && (
        <Section
          numeral="II."
          numeralColor="#5EEAD4"
          title="Recently on Plex"
          sideLabel="Live feed"
          sideColor="#5EEAD4"
          items={addedFull}
          timestampLabel="Added"
          markNewest
        />
      )}
      {requestedFull.length > 0 && (
        <Section
          numeral="III."
          numeralColor="#F59E0B"
          title="Recently requested"
          sideLabel={`${requestedFull.filter((r) => r.status !== "AVAILABLE").length} pending`}
          sideColor="#F59E0B"
          items={requestedFull}
          timestampLabel="Requested"
          showStatusChip
        />
      )}
    </aside>
  );
}

type EnrichedRow = RecentMediaRef & { tmdb: TmdbTitleLite };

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

function Section({
  numeral,
  numeralColor,
  title,
  sideLabel,
  sideColor,
  items,
  timestampLabel,
  showStatusChip,
  markNewest,
}: {
  numeral: string;
  numeralColor: string;
  title: string;
  sideLabel: string;
  sideColor: string;
  items: EnrichedRow[];
  timestampLabel: string;
  showStatusChip?: boolean;
  markNewest?: boolean;
}) {
  return (
    <section className="rounded-xl border border-[#2E2820] bg-[#1A1612] p-4">
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <div className="flex items-baseline gap-2.5 min-w-0">
          <span
            className="font-serif text-base font-semibold leading-none"
            style={{ color: numeralColor }}
          >
            {numeral}
          </span>
          <span className="font-serif text-[15px] font-semibold leading-none text-[#F7F3EC] truncate">
            {title}
          </span>
        </div>
        <span
          className="shrink-0 text-[9px] font-semibold uppercase tracking-[0.14em]"
          style={{ color: sideColor }}
        >
          {sideLabel}
        </span>
      </div>
      <div className="mb-3 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#807867]">
        {items.length} title{items.length === 1 ? "" : "s"} · newest first
      </div>

      {/* Mobile: edge-to-edge horizontal poster row. Negative margins
          escape the card padding so posters can scroll off-screen; px-4
          and the trailing pr-4 keep the first and last items from being
          clipped by the card edges. */}
      <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 scroll-pl-4 lg:hidden">
        {items.map((row, i) => (
          <li
            key={`${row.mediaType}:${row.tmdbId}`}
            className="w-24 shrink-0 snap-start"
          >
            <Link
              href={`/movies/title/${row.mediaType}/${row.tmdbId}`}
              className="relative block overflow-hidden rounded-md ring-1 ring-white/5 transition-transform hover:-translate-y-0.5"
              title={row.tmdb.title}
            >
              {row.tmdb.poster_path ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`https://image.tmdb.org/t/p/w154${row.tmdb.poster_path}`}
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
                <div className="absolute left-1 top-1 rounded-sm bg-[#5EEAD4]/15 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-[0.1em] text-[#5EEAD4] ring-1 ring-[#5EEAD4]/30">
                  New
                </div>
              )}
              {showStatusChip && (
                <div className="absolute right-1 top-1">
                  <StatusDot status={row.status} />
                </div>
              )}
            </Link>
            <div className="mt-1.5 truncate font-serif text-[11px] font-semibold text-[#F2EDE3]">
              {row.tmdb.title}
            </div>
            <div className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-[#807867]">
              {formatAgo(row.mediaAddedAt ?? row.requestedAt)}
            </div>
          </li>
        ))}
      </ul>

      {/* Desktop: editorial list inside the sidebar. Cap the visible
          height and scroll internally so a long list doesn't make the
          sidebar tower over the main column — the user scrolls inside
          the section, the page stays balanced. */}
      <ul className="hidden max-h-[28rem] flex-col overflow-y-auto lg:flex">
        {items.map((row, i) => (
          <li
            key={`${row.mediaType}:${row.tmdbId}`}
            className={i > 0 ? "border-t border-[#2E2820]" : ""}
          >
            <Link
              href={`/movies/title/${row.mediaType}/${row.tmdbId}`}
              className="group flex items-start gap-3 py-2.5 transition-colors"
            >
              {row.tmdb.poster_path ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`https://image.tmdb.org/t/p/w92${row.tmdb.poster_path}`}
                  alt=""
                  className="h-[66px] w-11 shrink-0 rounded-sm object-cover shadow-[0_6px_14px_-5px_rgba(0,0,0,0.6)] ring-1 ring-white/5"
                />
              ) : (
                <div className="flex h-[66px] w-11 shrink-0 items-center justify-center rounded-sm bg-[#0F0D0A] ring-1 ring-[#2E2820]">
                  {row.mediaType === "tv" ? (
                    <Tv className="h-4 w-4 text-[#807867]" />
                  ) : (
                    <Film className="h-4 w-4 text-[#807867]" />
                  )}
                </div>
              )}
              <div className="min-w-0 flex-1 pt-0.5">
                <div className="flex items-start gap-2">
                  <div className="font-serif text-[13px] font-semibold leading-[1.15] text-[#F7F3EC] group-hover:text-white line-clamp-2">
                    {row.tmdb.title}
                  </div>
                  {markNewest && i === 0 && (
                    <span className="shrink-0 rounded-sm bg-[#5EEAD4]/10 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-[0.1em] text-[#5EEAD4] ring-1 ring-[#5EEAD4]/25">
                      New
                    </span>
                  )}
                </div>
                {showStatusChip && <StatusLine status={row.status} />}
                <div className="mt-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#807867]">
                  {timestampLabel}{" "}
                  {formatAgo(row.mediaAddedAt ?? row.requestedAt)}
                  {row.requestedByName && (
                    <>
                      <span className="text-[#5a5346]"> · </span>
                      <span className="text-[#5a5346]">
                        by {row.requestedByName}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Tiny coloured dot used in the mobile poster row to signal
// Downloading / Pending at a glance without eating thumbnail space.
function StatusDot({ status }: { status: RecentMediaRef["status"] }) {
  if (status === "PROCESSING") {
    return (
      <span
        className="block h-2.5 w-2.5 rounded-full bg-[#F59E0B] ring-2 ring-[#1A1612]"
        title="Downloading"
      />
    );
  }
  if (status === "PENDING") {
    return (
      <span
        className="block h-2.5 w-2.5 rounded-full bg-[#FBBF24] ring-2 ring-[#1A1612]"
        title="Pending"
      />
    );
  }
  return null;
}

// Desktop status line: italic serif phrase next to a small glyph, so
// the status reads as editorial copy instead of a loud UI pill.
function StatusLine({ status }: { status: RecentMediaRef["status"] }) {
  if (status === "PROCESSING") {
    return (
      <div className="mt-1 flex items-center gap-1.5">
        <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#F59E0B] shadow-[0_0_6px_#F59E0B]" />
        <em className="font-serif text-[11px] font-medium italic text-[#F59E0B]">
          Downloading
        </em>
      </div>
    );
  }
  if (status === "PENDING") {
    return (
      <div className="mt-1 flex items-center gap-1.5">
        <Clock className="h-2.5 w-2.5 text-[#FBBF24]" />
        <em className="font-serif text-[11px] font-medium italic text-[#FBBF24]">
          Pending
        </em>
      </div>
    );
  }
  if (status === "AVAILABLE") {
    return (
      <div className="mt-1 flex items-center gap-1.5">
        <Check className="h-2.5 w-2.5 text-[#5EEAD4]" />
        <em className="font-serif text-[11px] font-medium italic text-[#5EEAD4]">
          Available on Plex
        </em>
      </div>
    );
  }
  return null;
}

// Keep Download icon imported so eslint doesn't drop the line if a
// future variant adds a chip; silence unused-var warning explicitly.
void Download;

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
