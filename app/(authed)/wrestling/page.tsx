import Link from "next/link";
import Image from "next/image";
import { CalendarDays, Lock, Trophy, Plus, BarChart3 } from "lucide-react";
import { createClient, getUser } from "@/lib/supabase/server";
import FormattedDateTime from "@/app/_components/FormattedDateTime";

export const dynamic = "force-dynamic";

type EventRow = {
  id: string;
  slug: string;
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
    .select("id, slug, title, description, image_url, event_date, lock_at, is_graded")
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
    <div className="space-y-12">
      <header className="flex items-end justify-between gap-4 flex-wrap pt-2">
        <div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">
            Predictions
          </h1>
          <p className="text-fg-muted mt-1 text-sm">
            Pick every match before the bell. Score at the end of the night.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/wrestling/analytics"
            className="inline-flex items-center gap-2 rounded-lg bg-bg-raised ring-1 ring-border hover:ring-border-strong px-3 py-2 text-sm font-medium text-fg-muted hover:text-fg transition-colors"
          >
            <BarChart3 className="w-4 h-4" />
            Analytics
          </Link>
          {isAdmin && (
            <Link
              href="/admin/wrestling/new"
              className="inline-flex items-center gap-2 rounded-lg bg-wrestling px-4 py-2 text-sm font-medium text-white hover:bg-wrestling-ink transition-colors shadow-pop"
            >
              <Plus className="w-4 h-4" />
              New event
            </Link>
          )}
        </div>
      </header>

      <section>
        <SectionHeading count={upcoming.length}>Upcoming</SectionHeading>
        {upcoming.length === 0 ? (
          <EmptyState message="No upcoming events yet." />
        ) : (
          <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
            {upcoming.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        )}
      </section>

      {past.length > 0 && (
        <section>
          <SectionHeading count={past.length}>Past</SectionHeading>
          <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
            {past.map((event) => (
              <EventCard key={event.id} event={event} variant="past" />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function SectionHeading({
  children,
  count,
}: {
  children: React.ReactNode;
  count?: number;
}) {
  return (
    <h2 className="text-lg font-semibold tracking-tight mb-4">
      {children}
      {typeof count === "number" && count > 0 && (
        <span className="text-fg-muted font-normal ml-2 text-sm">{count}</span>
      )}
    </h2>
  );
}

function EventCard({
  event,
  variant = "upcoming",
}: {
  event: EventRow;
  variant?: "upcoming" | "past";
}) {
  const locked = event.lock_at && new Date(event.lock_at) <= new Date();
  const dimmed = variant === "past";
  return (
    <Link
      href={`/wrestling/${event.slug}`}
      className={`group relative block rounded-xl overflow-hidden ring-1 ring-border bg-bg-raised hover:ring-border-strong shadow-card transition-all hover:-translate-y-0.5 ${
        dimmed ? "opacity-90 hover:opacity-100" : ""
      }`}
    >
      {/* Portrait poster — fills the whole tile. Everything else floats
          on top of it so the key art stays the hero. */}
      <div className="relative aspect-[2/3] bg-poster-fallback overflow-hidden">
        {event.image_url && (
          <Image
            src={event.image_url}
            alt={event.title}
            fill
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            className="object-cover"
            unoptimized
          />
        )}
        {/* Gradient footer so the title reads on any poster art. */}
        <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black via-black/60 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-3">
          <div className="text-sm sm:text-base font-semibold text-white leading-tight line-clamp-2 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
            {event.title}
          </div>
          {event.event_date && (
            <div className="text-[11px] text-white/70 mt-0.5 flex items-center gap-1 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
              <CalendarDays className="w-3 h-3" />
              <FormattedDateTime iso={event.event_date} dateStyle="medium" />
            </div>
          )}
        </div>
        {event.is_graded && (
          <div className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-gold/95 text-black px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
            <Trophy className="w-3 h-3" />
            Graded
          </div>
        )}
        {locked && !event.is_graded && (
          <div className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-bg/80 text-white ring-1 ring-white/20 backdrop-blur px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
            <Lock className="w-3 h-3" />
            Locked
          </div>
        )}
      </div>
    </Link>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="card p-10 text-center">
      <p className="text-fg-muted">{message}</p>
    </div>
  );
}
