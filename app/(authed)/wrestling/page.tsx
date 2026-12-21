import Link from "next/link";
import Image from "next/image";
import { CalendarDays, Lock, Trophy } from "lucide-react";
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
      <header className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <div className="inline-block mb-3 px-2 py-0.5 text-[10px] tracking-widest uppercase text-gold ring-1 ring-gold/40 rounded-sm">
            PPV
          </div>
          <h1 className="text-display text-5xl sm:text-6xl leading-none">
            Wrestling <span className="text-wrestling">Predictions</span>
          </h1>
          <p className="text-fg-muted mt-2">
            Pick every match before the bell. Score at the end of the night.
          </p>
        </div>
        {isAdmin && (
          <Link
            href="/admin/wrestling/new"
            className="rounded-sm bg-wrestling px-5 py-2.5 text-display tracking-poster text-sm text-white hover:bg-wrestling-ink transition-colors"
          >
            New event
          </Link>
        )}
      </header>

      <section>
        <SectionLabel>Upcoming</SectionLabel>
        {upcoming.length === 0 ? (
          <EmptyState message="No upcoming events yet." />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2">
            {upcoming.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        )}
      </section>

      {past.length > 0 && (
        <section>
          <SectionLabel>Past</SectionLabel>
          <div className="grid gap-5 sm:grid-cols-2">
            {past.map((event) => (
              <EventCard key={event.id} event={event} variant="past" />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-display text-xs tracking-poster text-fg-muted mb-4 before:content-[''] before:inline-block before:w-6 before:h-[2px] before:bg-wrestling before:mr-3 before:align-middle">
      {children}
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
      className={`group relative block rounded-xl overflow-hidden ring-1 ring-white/5 hover:ring-wrestling/60 transition ${
        dimmed ? "opacity-75 hover:opacity-100" : ""
      }`}
    >
      {/* Poster */}
      <div className="relative aspect-[21/9] bg-poster-fallback overflow-hidden">
        {event.image_url && (
          <Image
            src={event.image_url}
            alt=""
            fill
            sizes="(min-width: 640px) 50vw, 100vw"
            className="object-cover"
            unoptimized
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
        <div className="absolute inset-0 flex flex-col justify-end p-5">
          <div className="text-display text-2xl sm:text-3xl text-white leading-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
            {event.title}
          </div>
        </div>
        {event.is_graded && (
          <div className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-sm bg-gold/90 text-black px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
            <Trophy className="w-3 h-3" />
            Graded
          </div>
        )}
      </div>

      {/* Meta */}
      <div className="p-4 bg-bg-raised">
        <div className="flex items-center gap-4 text-xs text-fg-muted">
          {event.event_date && (
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="w-4 h-4" />
              <FormattedDateTime iso={event.event_date} dateStyle="medium" />
            </span>
          )}
          {locked && (
            <span className="inline-flex items-center gap-1 text-wrestling">
              <Lock className="w-4 h-4" />
              Locked
            </span>
          )}
        </div>
        {event.description && (
          <p className="text-fg-muted text-sm mt-2 line-clamp-2">
            {event.description}
          </p>
        )}
      </div>
    </Link>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-xl bg-bg-raised/50 p-10 text-center ring-1 ring-white/5">
      <p className="text-fg-muted">{message}</p>
    </div>
  );
}
