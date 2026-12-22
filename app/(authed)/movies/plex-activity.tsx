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
    <aside className="space-y-12 lg:space-y-6">
      {addedFull.length > 0 && (
        <Section
          title="Recently on Plex"
          icon={<Check className="w-4 h-4 text-success" />}
          items={addedFull}
          timestampLabel="Added"
        />
      )}
      {requestedFull.length > 0 && (
        <Section
          title="Recently requested"
          icon={<Download className="w-4 h-4 text-accent" />}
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
  title,
  icon,
  items,
  timestampLabel,
  showStatusChip,
}: {
  title: string;
  icon: React.ReactNode;
  items: EnrichedRow[];
  timestampLabel: string;
  showStatusChip?: boolean;
}) {
  return (
    <section className="card p-4">
      <div className="flex items-center gap-2 mb-3">
        {icon}
        <h3 className="text-sm font-semibold tracking-tight">{title}</h3>
      </div>

      {/* Mobile: edge-to-edge horizontal poster row. Negative margins
          escape the card padding so posters can scroll off-screen; px-4
          and the trailing pr-4 keep the first and last items from being
          clipped by the card edges. */}
      <ul className="flex gap-3 overflow-x-auto pb-1 -mx-4 pl-7 pr-4 scroll-pl-7 snap-x lg:hidden">
        {items.map((row) => (
          <li
            key={`${row.mediaType}:${row.tmdbId}`}
            className="shrink-0 w-24 snap-start"
          >
            <Link
              href={`/movies/title/${row.mediaType}/${row.tmdbId}`}
              className="poster-link block relative"
              title={row.tmdb.title}
            >
              {row.tmdb.poster_path ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`https://image.tmdb.org/t/p/w154${row.tmdb.poster_path}`}
                  alt=""
                  className="w-full aspect-[2/3] object-cover"
                />
              ) : (
                <div className="w-full aspect-[2/3] bg-bg-muted flex items-center justify-center">
                  {row.mediaType === "tv" ? (
                    <Tv className="w-5 h-5 text-fg-subtle" />
                  ) : (
                    <Film className="w-5 h-5 text-fg-subtle" />
                  )}
                </div>
              )}
              {showStatusChip && (
                <div className="absolute top-1 right-1">
                  <StatusDot status={row.status} />
                </div>
              )}
            </Link>
            <div className="mt-1 text-[10px] text-fg-muted truncate">
              {formatAgo(row.mediaAddedAt ?? row.requestedAt)}
            </div>
          </li>
        ))}
      </ul>

      {/* Desktop: vertical list inside the sidebar. Cap the visible
          height and scroll internally so a long list doesn't make the
          sidebar tower over the main column — the user scrolls inside
          the section, the page stays balanced. */}
      <ul className="hidden lg:block divide-y divide-border -mx-2 max-h-[28rem] overflow-y-auto">
        {items.map((row) => (
          <li key={`${row.mediaType}:${row.tmdbId}`}>
            <Link
              href={`/movies/title/${row.mediaType}/${row.tmdbId}`}
              className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-bg-hover transition-colors"
            >
              {row.tmdb.poster_path ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`https://image.tmdb.org/t/p/w92${row.tmdb.poster_path}`}
                  alt=""
                  className="w-10 rounded ring-1 ring-border object-cover shrink-0"
                />
              ) : (
                <div className="w-10 aspect-[2/3] rounded bg-bg ring-1 ring-border shrink-0 flex items-center justify-center">
                  {row.mediaType === "tv" ? (
                    <Tv className="w-4 h-4 text-fg-subtle" />
                  ) : (
                    <Film className="w-4 h-4 text-fg-subtle" />
                  )}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium truncate">
                  {row.tmdb.title}
                </div>
                <div className="text-[10px] text-fg-muted flex items-center gap-1.5 mt-0.5">
                  {showStatusChip && <StatusChip status={row.status} />}
                  <span>
                    {timestampLabel}{" "}
                    {formatAgo(row.mediaAddedAt ?? row.requestedAt)}
                    {row.requestedByName && (
                      <>
                        {" · by "}
                        <span className="text-fg-subtle">
                          {row.requestedByName}
                        </span>
                      </>
                    )}
                  </span>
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
        className="block w-2.5 h-2.5 rounded-full bg-accent ring-2 ring-bg"
        title="Downloading"
      />
    );
  }
  if (status === "PENDING") {
    return (
      <span
        className="block w-2.5 h-2.5 rounded-full bg-warning ring-2 ring-bg"
        title="Pending"
      />
    );
  }
  return null;
}

function StatusChip({ status }: { status: RecentMediaRef["status"] }) {
  if (status === "PROCESSING") {
    return (
      <span className="inline-flex items-center gap-0.5 text-accent-soft">
        <Download className="w-2.5 h-2.5" /> Downloading
      </span>
    );
  }
  if (status === "PENDING") {
    return (
      <span className="inline-flex items-center gap-0.5 text-warning">
        <Clock className="w-2.5 h-2.5" /> Pending
      </span>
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
