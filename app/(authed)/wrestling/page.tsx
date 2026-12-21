import Link from "next/link";
import { CalendarDays, Lock, Trophy } from "lucide-react";
import { createClient, getUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type EventRow = {
  id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  event_date: string | null;
  lock_at: string | null;
  is_graded: boolean;
};

export default async function WrestlingPage() {
  const supabase = await createClient();
  const { data: events } = await supabase
    .from("wrestling_events")
    .select("id, title, description, image_url, event_date, lock_at, is_graded")
    .order("event_date", { ascending: true, nullsFirst: false });

  const user = await getUser();
  const { data: profile } = user
    ? await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single()
    : { data: null };
  const isAdmin = profile?.role === "admin";

  const list: EventRow[] = events ?? [];
  const now = new Date();
  const upcoming = list.filter(
    (e) => !e.is_graded && (!e.event_date || new Date(e.event_date) >= now)
  );
  const past = list.filter(
    (e) => e.is_graded || (e.event_date && new Date(e.event_date) < now)
  );

  return (
    <div className="space-y-10">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Wrestling PPV Predictions</h1>
          <p className="text-fg-muted mt-1">
            Pick every match before the bell. Score at the end of the night.
          </p>
        </div>
        {isAdmin && (
          <Link
            href="/admin/wrestling/new"
            className="rounded-lg bg-wrestling px-4 py-2 font-semibold text-white hover:opacity-90 transition-opacity"
          >
            New event
          </Link>
        )}
      </header>

      <section>
        <h2 className="text-sm font-semibold uppercase tracking-wider text-fg-muted mb-3">
          Upcoming
        </h2>
        {upcoming.length === 0 ? (
          <EmptyState message="No upcoming events yet." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {upcoming.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        )}
      </section>

      {past.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-fg-muted mb-3">
            Past
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {past.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function EventCard({ event }: { event: EventRow }) {
  const locked = event.lock_at && new Date(event.lock_at) <= new Date();
  return (
    <Link
      href={`/wrestling/${event.id}`}
      className="group block rounded-xl bg-bg-raised p-5 ring-1 ring-white/5 hover:ring-wrestling/40 transition"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-lg font-semibold">{event.title}</div>
          {event.description && (
            <p className="text-fg-muted text-sm mt-1 line-clamp-2">
              {event.description}
            </p>
          )}
        </div>
        {event.is_graded && (
          <Trophy className="w-5 h-5 text-wrestling" aria-label="Graded" />
        )}
      </div>
      <div className="mt-3 flex items-center gap-4 text-xs text-fg-muted">
        {event.event_date && (
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="w-4 h-4" />
            {new Date(event.event_date).toLocaleString(undefined, {
              dateStyle: "medium",
            })}
          </span>
        )}
        {locked && (
          <span className="inline-flex items-center gap-1 text-wrestling">
            <Lock className="w-4 h-4" />
            Locked
          </span>
        )}
      </div>
    </Link>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-xl bg-bg-raised/50 p-8 text-center ring-1 ring-white/5">
      <p className="text-fg-muted">{message}</p>
    </div>
  );
}
