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
      <header className="pt-2">
        <div className="mb-4 flex items-center gap-3">
          <span className="font-serif text-xs tracking-[0.06em] text-[#807867]">
            No. 004
          </span>
          <span className="h-px w-10 bg-[#3A332A]" />
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#807867]">
            Predictions
          </span>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="font-serif text-[2.5rem] font-medium leading-[1.02] tracking-[-0.02em] text-[#F7F3EC] sm:text-[3.75rem] lg:text-[4.5rem]">
            Call the{" "}
            <em className="not-italic font-serif italic text-[#EF4444]">PPV.</em>
          </h1>
          <div className="flex items-center gap-2">
            <Link
              href="/wrestling/analytics"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#3A332A] px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-[#F2EDE3] transition-colors hover:border-[#4A4238] hover:bg-[#1A1612]"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Analytics
            </Link>
            {isAdmin && (
              <Link
                href="/admin/wrestling/new"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#EF4444]/50 bg-[#EF4444]/15 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-[#F7F3EC] transition-colors hover:border-[#EF4444] hover:bg-[#EF4444]/25"
              >
                <Plus className="h-3.5 w-3.5" />
                New event
              </Link>
            )}
          </div>
        </div>
        <p className="mt-3 max-w-xl font-serif text-base italic text-[#B8AFA0] sm:text-lg">
          Every match on the card, every pick made before the bell, scored
          after the show.
        </p>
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
  // Roman numeral + serif heading, matching the Home / Movies rhythm.
  // The numeral is derived from children: "Upcoming" → I., "Past" → II.
  const label = typeof children === "string" ? children : "";
  const numeral = label === "Upcoming" ? "I." : label === "Past" ? "II." : "";
  const numeralColor = label === "Upcoming" ? "#EF4444" : "#807867";
  return (
    <div className="mb-5 flex items-baseline gap-3">
      {numeral && (
        <span
          className="font-serif text-2xl font-semibold leading-none"
          style={{ color: numeralColor }}
        >
          {numeral}
        </span>
      )}
      <h2 className="font-serif text-xl font-semibold leading-none text-[#F7F3EC] sm:text-2xl">
        {children}
      </h2>
      {typeof count === "number" && count > 0 && (
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#807867]">
          {count} {count === 1 ? "event" : "events"}
        </span>
      )}
    </div>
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
