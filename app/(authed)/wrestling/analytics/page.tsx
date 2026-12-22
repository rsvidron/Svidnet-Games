import Link from "next/link";
import { ChevronLeft, Trophy, Target, CalendarDays, Flame } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type SubmissionRow = {
  user_id: string | null;
  guest_name: string | null;
  score: number | null;
  max_score: number | null;
  event_id: string;
};

type ProfileRow = {
  id: string;
  display_name: string;
  avatar_url: string | null;
};

type EventRow = {
  id: string;
  title: string;
  slug: string;
  event_date: string | null;
};

// "all" means every graded event; a number is a single calendar year.
// Year comes from event_date, not the title, so a 2027 event titled
// "Royal Rumble 2026" would still slot under 2027.
type YearFilter = "all" | number;

const ALL_TIME = "all" as const;

// Aggregated row keyed by either the real user id (prefixed "u:") or the
// lowercased guest name (prefixed "g:"). Keeping the two spaces distinct
// means a guest named "bobby" never collides with the real Bobby's uuid.
type AggregatedRow = {
  key: string;
  user_id: string | null;
  display_name: string;
  avatar_url: string | null;
  is_guest: boolean;
  events: number;
  total_score: number;
  total_max: number;
  best_single_score: number;
  best_single_max: number;
  best_single_event: string;
};

export default async function WrestlingAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  const supabase = await createClient();

  // Pull every graded submission + the events table once. Analytics
  // doesn't need per-answer detail, so we stay off wrestling_answers.
  const [{ data: events }, { data: submissions }] = await Promise.all([
    supabase
      .from("wrestling_events")
      .select("id, title, slug, event_date")
      .eq("is_graded", true),
    supabase
      .from("wrestling_submissions")
      .select("user_id, guest_name, score, max_score, event_id")
      .not("score", "is", null),
  ]);
  const eventList: EventRow[] = events ?? [];
  const subs: SubmissionRow[] = submissions ?? [];
  const eventById = new Map(eventList.map((e) => [e.id, e]));

  // Discover which years actually have graded events so the tabs only
  // show years with data. An event with a null event_date drops to a
  // separate "Undated" bucket — ok because the import always sets one,
  // but the UI handles the missing case rather than crashing.
  const yearSet = new Set<number>();
  for (const e of eventList) {
    if (e.event_date) yearSet.add(new Date(e.event_date).getFullYear());
  }
  const years = Array.from(yearSet).sort((a, b) => b - a);

  // Default: the most recent year with data. "all" explicitly chosen
  // via ?year=all. A bad value falls back to the default.
  const sp = await searchParams;
  const rawYear = sp.year;
  let activeYear: YearFilter;
  if (rawYear === ALL_TIME) {
    activeYear = ALL_TIME;
  } else if (rawYear && /^\d{4}$/.test(rawYear) && yearSet.has(Number(rawYear))) {
    activeYear = Number(rawYear);
  } else {
    activeYear = years[0] ?? ALL_TIME;
  }

  // Only keep submissions that belong to a graded event AND match the
  // selected year (RLS already filters visibility; this is scoping).
  const gradedSubs = subs.filter((s) => {
    const event = eventById.get(s.event_id);
    if (!event) return false;
    if (activeYear === ALL_TIME) return true;
    if (!event.event_date) return false;
    return new Date(event.event_date).getFullYear() === activeYear;
  });

  // Resolve display names for the real users mixed into the set.
  const userIds = Array.from(
    new Set(gradedSubs.map((s) => s.user_id).filter((v): v is string => !!v))
  );
  let profileMap = new Map<string, ProfileRow>();
  if (userIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, display_name, avatar_url")
      .in("id", userIds);
    profileMap = new Map(
      (profiles ?? []).map((p) => [
        p.id,
        { id: p.id, display_name: p.display_name, avatar_url: p.avatar_url },
      ])
    );
  }

  // Aggregate per-submitter.
  const agg = new Map<string, AggregatedRow>();
  for (const s of gradedSubs) {
    const score = s.score ?? 0;
    const max = s.max_score ?? 0;
    const event = eventById.get(s.event_id);
    const eventTitle = event?.title ?? "Event";

    const key = s.user_id
      ? `u:${s.user_id}`
      : `g:${(s.guest_name ?? "").trim().toLowerCase()}`;
    const profile = s.user_id ? profileMap.get(s.user_id) : null;
    const displayName =
      profile?.display_name ?? s.guest_name ?? "Someone";

    const existing = agg.get(key);
    if (!existing) {
      agg.set(key, {
        key,
        user_id: s.user_id,
        display_name: displayName,
        avatar_url: profile?.avatar_url ?? null,
        is_guest: !s.user_id,
        events: 1,
        total_score: score,
        total_max: max,
        best_single_score: score,
        best_single_max: max,
        best_single_event: eventTitle,
      });
    } else {
      existing.events += 1;
      existing.total_score += score;
      existing.total_max += max;
      // "Best single event" uses raw points, not percentage — a 5/5
      // beats 4/5 but also loses to 8/12. That's the spirit of the
      // card: the loudest night.
      if (score > existing.best_single_score) {
        existing.best_single_score = score;
        existing.best_single_max = max;
        existing.best_single_event = eventTitle;
      }
    }
  }

  const rows = Array.from(agg.values()).sort((a, b) => {
    if (b.total_score !== a.total_score) return b.total_score - a.total_score;
    // Tiebreakers: higher accuracy, then more events, then name.
    const accA = a.total_max > 0 ? a.total_score / a.total_max : 0;
    const accB = b.total_max > 0 ? b.total_score / b.total_max : 0;
    if (accB !== accA) return accB - accA;
    if (b.events !== a.events) return b.events - a.events;
    return a.display_name.localeCompare(b.display_name);
  });

  // Highlight cards.
  const mvp = rows[0];
  const sharpshooter = [...rows]
    .filter((r) => r.events >= 2 && r.total_max > 0)
    .sort((a, b) => b.total_score / b.total_max - a.total_score / a.total_max)[0];
  const regular = [...rows].sort(
    (a, b) => b.events - a.events || b.total_score - a.total_score
  )[0];
  const perfect = [...rows]
    .filter((r) => r.best_single_max > 0)
    .sort(
      (a, b) =>
        b.best_single_score / b.best_single_max -
          a.best_single_score / a.best_single_max ||
        b.best_single_score - a.best_single_score
    )[0];

  return (
    <div className="space-y-8">
      <Link
        href="/wrestling"
        className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg"
      >
        <ChevronLeft className="w-4 h-4" />
        All events
      </Link>

      <header className="pt-2 space-y-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">
            Analytics
          </h1>
          <p className="text-fg-muted mt-1 text-sm">
            {activeYear === ALL_TIME
              ? "Every graded event stacked up. "
              : `Graded events from ${activeYear}. `}
            Guests count — they&apos;ll merge onto a real account once an
            admin remaps them.
          </p>
        </div>

        {/* Year tabs — only shown when there's more than one year of
            data, otherwise the tab row is noise. */}
        {years.length > 1 && (
          <div
            className="inline-flex rounded-lg bg-bg-raised ring-1 ring-border p-1 text-sm flex-wrap"
            role="tablist"
          >
            {years.map((y) => (
              <YearTab
                key={y}
                href={`/wrestling/analytics?year=${y}`}
                active={activeYear === y}
              >
                {y}
              </YearTab>
            ))}
            <YearTab
              href="/wrestling/analytics?year=all"
              active={activeYear === ALL_TIME}
            >
              All-time
            </YearTab>
          </div>
        )}
      </header>

      {rows.length === 0 ? (
        <EmptyState />
      ) : (
        <>
          {/* Highlight cards — four quick angles on the dataset */}
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <HighlightCard
              label={
                activeYear === ALL_TIME
                  ? "All-time picker"
                  : `Picker of ${activeYear}`
              }
              icon={<Trophy className="w-4 h-4" />}
              primary={mvp.display_name}
              secondary={`${mvp.total_score} / ${mvp.total_max} across ${mvp.events} event${mvp.events === 1 ? "" : "s"}`}
              accent="gold"
              isGuest={mvp.is_guest}
            />
            {sharpshooter && (
              <HighlightCard
                label="Sharpest shooter"
                icon={<Target className="w-4 h-4" />}
                primary={sharpshooter.display_name}
                secondary={`${pct(sharpshooter.total_score, sharpshooter.total_max)} accuracy · ${sharpshooter.events} events`}
                accent="green"
                isGuest={sharpshooter.is_guest}
              />
            )}
            {regular && (
              <HighlightCard
                label="Most events"
                icon={<CalendarDays className="w-4 h-4" />}
                primary={regular.display_name}
                secondary={`${regular.events} event${regular.events === 1 ? "" : "s"} entered`}
                accent="blue"
                isGuest={regular.is_guest}
              />
            )}
            {perfect && (
              <HighlightCard
                label="Loudest night"
                icon={<Flame className="w-4 h-4" />}
                primary={perfect.display_name}
                secondary={`${perfect.best_single_score} / ${perfect.best_single_max} at ${perfect.best_single_event}`}
                accent="orange"
                isGuest={perfect.is_guest}
              />
            )}
          </section>

          {/* Full leaderboard */}
          <section>
            <h2 className="text-lg font-semibold tracking-tight mb-4 flex items-center gap-2">
              <span className="inline-block w-1 h-5 bg-wrestling rounded-full" />
              {activeYear === ALL_TIME
                ? "All-time leaderboard"
                : `${activeYear} leaderboard`}
              <span className="text-fg-muted font-normal ml-2 text-sm">
                {rows.length}
              </span>
            </h2>
            <div className="card overflow-hidden">
              {/* Desktop table — compact, numeric columns right-aligned */}
              <table className="hidden sm:table w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wider text-fg-muted border-b border-border">
                    <th className="px-4 py-3 w-10">#</th>
                    <th className="px-4 py-3">Picker</th>
                    <th className="px-4 py-3 text-right">Points</th>
                    <th className="px-4 py-3 text-right">Accuracy</th>
                    <th className="px-4 py-3 text-right">Events</th>
                    <th className="px-4 py-3 text-right">Best night</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, i) => {
                    const rank = i + 1;
                    return (
                      <tr
                        key={row.key}
                        className="border-b border-border last:border-0"
                      >
                        <td className="px-4 py-3 tabular-nums font-semibold">
                          <span
                            className={
                              rank === 1
                                ? "text-gold"
                                : rank <= 3
                                  ? "text-fg"
                                  : "text-fg-muted"
                            }
                          >
                            {rank}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <Avatar row={row} />
                            <span className="font-medium">
                              {row.display_name}
                            </span>
                            {row.is_guest && (
                              <span
                                className="text-[10px] uppercase tracking-wider text-fg-muted font-semibold"
                                title="Imported Google-Form submission — not yet linked to a Svidnet account"
                              >
                                Guest
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums font-semibold">
                          {row.total_score}
                          <span className="text-fg-muted font-normal">
                            {" "}
                            / {row.total_max}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-fg-muted">
                          {pct(row.total_score, row.total_max)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-fg-muted">
                          {row.events}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-fg-muted">
                          {row.best_single_score} / {row.best_single_max}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {/* Mobile list — same data without horizontal squeeze */}
              <ul className="sm:hidden divide-y divide-border">
                {rows.map((row, i) => (
                  <li key={row.key} className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`text-lg font-bold w-6 shrink-0 text-center tabular-nums ${
                          i === 0
                            ? "text-gold"
                            : i <= 2
                              ? "text-fg"
                              : "text-fg-muted"
                        }`}
                      >
                        {i + 1}
                      </div>
                      <Avatar row={row} />
                      <div className="flex-1 min-w-0">
                        <div className="truncate font-medium text-sm">
                          {row.display_name}
                          {row.is_guest && (
                            <span
                              className="ml-1.5 text-[10px] uppercase tracking-wider text-fg-muted font-semibold"
                              title="Guest"
                            >
                              Guest
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-fg-muted mt-0.5">
                          {pct(row.total_score, row.total_max)} ·{" "}
                          {row.events} event{row.events === 1 ? "" : "s"}
                        </div>
                      </div>
                      <div className="text-right tabular-nums shrink-0">
                        <div className="font-semibold text-sm">
                          {row.total_score}
                        </div>
                        <div className="text-xs text-fg-muted">
                          / {row.total_max}
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function pct(score: number, max: number): string {
  if (max <= 0) return "—";
  return `${Math.round((100 * score) / max)}%`;
}

function Avatar({ row }: { row: AggregatedRow }) {
  if (row.avatar_url) {
    // eslint-disable-next-line @next/next/no-img-element
    return (
      <img
        src={row.avatar_url}
        alt=""
        className="w-7 h-7 rounded-full ring-1 ring-border object-cover shrink-0"
      />
    );
  }
  return (
    <div className="w-7 h-7 rounded-full bg-accent/15 ring-1 ring-border flex items-center justify-center text-accent text-xs font-semibold shrink-0">
      {row.display_name.slice(0, 1).toUpperCase()}
    </div>
  );
}

function HighlightCard({
  label,
  icon,
  primary,
  secondary,
  accent,
  isGuest,
}: {
  label: string;
  icon: React.ReactNode;
  primary: string;
  secondary: string;
  accent: "gold" | "green" | "blue" | "orange";
  isGuest: boolean;
}) {
  // Tailwind can't resolve dynamic class names from a variable — map
  // explicit strings per accent so JIT picks them up.
  const accentRing = {
    gold: "ring-gold/50",
    green: "ring-emerald-500/50",
    blue: "ring-sky-500/50",
    orange: "ring-wrestling/50",
  }[accent];
  const accentIcon = {
    gold: "text-gold",
    green: "text-emerald-400",
    blue: "text-sky-400",
    orange: "text-wrestling",
  }[accent];
  return (
    <div className={`card p-4 ring-1 ${accentRing}`}>
      <div className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-fg-muted">
        <span className={accentIcon}>{icon}</span>
        {label}
      </div>
      <div className="mt-2 font-semibold text-base leading-tight">
        {primary}
        {isGuest && (
          <span className="ml-1.5 text-[10px] uppercase tracking-wider text-fg-muted font-semibold align-middle">
            Guest
          </span>
        )}
      </div>
      <div className="text-xs text-fg-muted mt-1">{secondary}</div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="card p-10 text-center">
      <p className="text-fg-muted">
        Nothing to crunch yet — no graded events in this view.
      </p>
    </div>
  );
}

function YearTab({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
        active
          ? "bg-wrestling text-white shadow-sm"
          : "text-fg-muted hover:text-fg"
      }`}
      aria-current={active ? "page" : undefined}
    >
      {children}
    </Link>
  );
}
