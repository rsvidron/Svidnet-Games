import Link from "next/link";
import { ChevronLeft, Trash2, Check, X, UsersRound, Film, Tv } from "lucide-react";
import { createClient, getUser } from "@/lib/supabase/server";
import { respondToCompanion, deleteWatch } from "./actions";
import EditWatch from "./edit-watch";

export const dynamic = "force-dynamic";

type Companion = {
  user_id: string;
  status: "pending" | "accepted" | "declined";
  display_name: string | null;
};

type EventRow = {
  id: string;
  user_id: string;
  owner_name: string | null;
  media_type: "movie" | "tv";
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  release_year: number | null;
  watched_on: string;
  note: string | null;
  companions: Companion[];
  // Did *I* own this event (vs been tagged on it)?
  mine: boolean;
};

export default async function WatchesPage() {
  const user = await getUser();
  if (!user) return null;
  const supabase = await createClient();

  // Pull every event the current user can see (RLS does the filtering:
  // their own + anything they've been tagged on). Oldest-first? No —
  // the log reads chronologically newest at the top, the way a feed does.
  const { data: eventsRaw } = await supabase
    .from("watch_events")
    .select(
      "id, user_id, media_type, tmdb_id, title, poster_path, release_year, watched_on, note"
    )
    .order("watched_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(200);
  const events = eventsRaw ?? [];

  // One batched lookup of all companions on these events, and one more
  // for the profile names (owner + companions).
  const ids = events.map((e) => e.id);
  const { data: cRows } = ids.length
    ? await supabase
        .from("watch_event_companions")
        .select("event_id, user_id, status")
        .in("event_id", ids)
    : { data: [] as { event_id: string; user_id: string; status: Companion["status"] }[] };

  const peopleIds = new Set<string>();
  for (const e of events) peopleIds.add(e.user_id);
  for (const c of cRows ?? []) peopleIds.add(c.user_id);
  const { data: profiles } = peopleIds.size
    ? await supabase
        .from("profiles")
        .select("id, display_name")
        .in("id", Array.from(peopleIds))
    : { data: [] as { id: string; display_name: string | null }[] };
  const nameOf = new Map<string, string | null>();
  for (const p of profiles ?? []) nameOf.set(p.id, p.display_name);

  const companionsByEvent = new Map<string, Companion[]>();
  for (const c of cRows ?? []) {
    const arr = companionsByEvent.get(c.event_id) ?? [];
    arr.push({
      user_id: c.user_id,
      status: c.status,
      display_name: nameOf.get(c.user_id) ?? null,
    });
    companionsByEvent.set(c.event_id, arr);
  }

  const rows: EventRow[] = events.map((e) => ({
    id: e.id,
    user_id: e.user_id,
    owner_name: nameOf.get(e.user_id) ?? null,
    media_type: e.media_type as "movie" | "tv",
    tmdb_id: e.tmdb_id,
    title: e.title,
    poster_path: e.poster_path,
    release_year: e.release_year,
    watched_on: e.watched_on,
    note: e.note,
    companions: companionsByEvent.get(e.id) ?? [],
    mine: e.user_id === user.id,
  }));

  // Pending invites: events someone else logged that include me as
  // pending. Surface at the top so they're easy to resolve.
  const pendingInvites = rows.filter(
    (r) =>
      !r.mine &&
      r.companions.some((c) => c.user_id === user.id && c.status === "pending")
  );

  // Year stats: events on *my* log — my own + ones I've accepted.
  const myYear = new Map<number, number>();
  for (const r of rows) {
    const includesMe =
      r.mine ||
      r.companions.some((c) => c.user_id === user.id && c.status === "accepted");
    if (!includesMe) continue;
    const y = Number(r.watched_on.slice(0, 4));
    myYear.set(y, (myYear.get(y) ?? 0) + 1);
  }
  const years = [...myYear.entries()].sort(([a], [b]) => b - a);

  // Group the visible rows by month so the feed breaks up naturally.
  const sections = groupByMonth(rows);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/movies"
          className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg"
        >
          <ChevronLeft className="w-4 h-4" />
          Movies
        </Link>
      </div>

      <header>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
          Watch log
        </h1>
        <p className="text-sm text-fg-muted mt-1">
          Every viewing you've logged, plus anything friends tagged you on.
        </p>
      </header>

      {/* Year counters. One chip per year that's got anything in your
          log (your own + accepted tags). Small and quiet; the real
          "year in review" will live elsewhere. */}
      {years.length > 0 && (
        <section className="card p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-fg-muted mb-2">
            Your totals
          </div>
          <div className="flex flex-wrap gap-2">
            {years.map(([y, n]) => (
              <div
                key={y}
                className="rounded-lg bg-bg px-3 py-1.5 ring-1 ring-border text-sm"
              >
                <span className="text-fg-muted">{y}</span>{" "}
                <span className="font-semibold">{n}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Pending invites — you've been tagged, hasn't been resolved. */}
      {pendingInvites.length > 0 && (
        <section className="card p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-fg-muted mb-3">
            Pending invites <span className="normal-case tracking-normal text-fg-subtle">— someone says you watched these with them</span>
          </div>
          <ul className="space-y-3">
            {pendingInvites.map((r) => (
              <PendingInviteRow key={r.id} row={r} />
            ))}
          </ul>
        </section>
      )}

      {rows.length === 0 ? (
        <div className="card p-8 text-center text-sm text-fg-muted">
          Nothing logged yet. Pop open any title and hit <span className="font-medium text-fg">Log a watch</span>.
        </div>
      ) : (
        sections.map(([label, items]) => (
          <section key={label} className="space-y-3">
            <div className="text-xs font-medium uppercase tracking-wider text-fg-muted px-1">
              {label}
            </div>
            <ul className="space-y-3">
              {items.map((r) => (
                <EventRowCard key={r.id} row={r} currentUserId={user.id} />
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}

function PendingInviteRow({ row }: { row: EventRow }) {
  async function accept() {
    "use server";
    await respondToCompanion(row.id, "accepted");
  }
  async function decline() {
    "use server";
    await respondToCompanion(row.id, "declined");
  }
  return (
    <li className="flex gap-3 items-center">
      <Poster path={row.poster_path} mediaType={row.media_type} size="sm" />
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium truncate">
          <Link
            href={`/movies/title/${row.media_type}/${row.tmdb_id}`}
            className="hover:underline"
          >
            {row.title}
          </Link>
        </div>
        <div className="text-xs text-fg-muted">
          {row.owner_name ?? "Someone"} · {formatDate(row.watched_on)}
        </div>
      </div>
      <form action={accept}>
        <button
          type="submit"
          className="inline-flex items-center gap-1 text-xs rounded-lg bg-success/15 text-success ring-1 ring-success/30 px-2.5 py-1.5 hover:bg-success/25"
        >
          <Check className="w-3.5 h-3.5" />
          Accept
        </button>
      </form>
      <form action={decline}>
        <button
          type="submit"
          className="inline-flex items-center gap-1 text-xs rounded-lg bg-bg text-fg-muted ring-1 ring-border px-2.5 py-1.5 hover:bg-bg-hover hover:text-fg"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </form>
    </li>
  );
}

function EventRowCard({
  row,
  currentUserId,
}: {
  row: EventRow;
  currentUserId: string;
}) {
  async function remove() {
    "use server";
    await deleteWatch(row.id);
  }
  const tagged = row.companions
    .filter((c) => c.status === "accepted" || c.status === "pending")
    .map((c) => ({
      name: c.display_name ?? "User",
      pending: c.status === "pending",
    }));

  return (
    <li className="card p-3 flex gap-3 items-start">
      <Poster path={row.poster_path} mediaType={row.media_type} size="md" />
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2">
          <Link
            href={`/movies/title/${row.media_type}/${row.tmdb_id}`}
            className="font-semibold truncate hover:underline"
          >
            {row.title}
          </Link>
          {row.release_year && (
            <span className="text-xs text-fg-muted">{row.release_year}</span>
          )}
        </div>
        <div className="text-xs text-fg-muted mt-0.5 flex items-center gap-2 flex-wrap">
          <span>{formatDate(row.watched_on)}</span>
          {!row.mine && (
            <span className="inline-flex items-center gap-1">
              · logged by {row.owner_name ?? "someone"}
            </span>
          )}
          {tagged.length > 0 && (
            <span className="inline-flex items-center gap-1">
              · <UsersRound className="w-3 h-3" />
              {tagged.map((t, i) => (
                <span key={i}>
                  {t.name}
                  {t.pending && <span className="text-fg-subtle"> (pending)</span>}
                  {i < tagged.length - 1 && ", "}
                </span>
              ))}
            </span>
          )}
        </div>
        {row.note && (
          <p className="mt-1.5 text-sm text-fg-muted">{row.note}</p>
        )}
      </div>
      {row.user_id === currentUserId && (
        <div className="flex items-center gap-0.5 shrink-0">
          <EditWatch
            eventId={row.id}
            title={row.title}
            initialWatchedOn={row.watched_on}
            initialNote={row.note}
            initialCompanions={row.companions.map((c) => ({
              id: c.user_id,
              display_name: c.display_name,
              avatar_url: null,
            }))}
          />
          <form action={remove}>
            <button
              type="submit"
              aria-label="Delete entry"
              title="Delete entry"
              className="p-1.5 rounded-lg hover:bg-danger/10 text-fg-muted hover:text-danger"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </li>
  );
}

function Poster({
  path,
  mediaType,
  size,
}: {
  path: string | null;
  mediaType: "movie" | "tv";
  size: "sm" | "md";
}) {
  const w = size === "sm" ? "w-10" : "w-14";
  if (!path) {
    return (
      <div
        className={`${w} aspect-[2/3] rounded bg-poster-fallback ring-1 ring-border shrink-0 flex items-center justify-center`}
      >
        {mediaType === "tv" ? (
          <Tv className="w-4 h-4 text-fg-subtle" />
        ) : (
          <Film className="w-4 h-4 text-fg-subtle" />
        )}
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://image.tmdb.org/t/p/w154${path}`}
      alt=""
      className={`${w} aspect-[2/3] rounded ring-1 ring-border object-cover shrink-0`}
    />
  );
}

function groupByMonth(rows: EventRow[]): [string, EventRow[]][] {
  const out = new Map<string, EventRow[]>();
  for (const r of rows) {
    const d = new Date(r.watched_on + "T00:00:00");
    const key = d.toLocaleString("en-US", { month: "long", year: "numeric" });
    const arr = out.get(key) ?? [];
    arr.push(r);
    out.set(key, arr);
  }
  return [...out.entries()];
}

function formatDate(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}
