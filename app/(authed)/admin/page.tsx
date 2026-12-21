import Link from "next/link";
import { Plus, ArrowRight, Film, Trophy, Star, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import FormattedDateTime from "@/app/_components/FormattedDateTime";

export const dynamic = "force-dynamic";

export default async function AdminHomePage() {
  const supabase = await createClient();
  const { data: events } = await supabase
    .from("wrestling_events")
    .select("id, title, event_date, is_graded")
    .order("event_date", { ascending: false, nullsFirst: false })
    .limit(20);
  const { data: collections } = await supabase
    .from("collections")
    .select("id, title, is_active")
    .order("updated_at", { ascending: false })
    .limit(20);

  return (
    <div className="space-y-10">
      <header className="pt-2">
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">
          Admin
        </h1>
        <p className="text-fg-muted mt-1 text-sm">
          Create events, manage questions, grade results.
        </p>
      </header>

      <section>
        <SectionHead
          title="Wrestling events"
          icon={<Trophy className="w-4 h-4 text-wrestling" />}
          action={
            <Link
              href="/admin/wrestling/new"
              className="inline-flex items-center gap-1.5 rounded-lg bg-wrestling px-3 py-1.5 text-sm font-medium text-white hover:bg-wrestling-ink transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              New event
            </Link>
          }
        />
        {events && events.length > 0 ? (
          <ul className="card divide-y divide-border overflow-hidden">
            {events.map((event) => (
              <li
                key={event.id}
                className="flex items-center justify-between p-4 hover:bg-bg-hover transition-colors"
              >
                <div className="min-w-0">
                  <div className="font-medium truncate">{event.title}</div>
                  <div className="text-xs text-fg-muted mt-0.5 flex items-center gap-2">
                    {event.event_date ? (
                      <FormattedDateTime
                        iso={event.event_date}
                        dateStyle="medium"
                      />
                    ) : (
                      "No date set"
                    )}
                    {event.is_graded && (
                      <span className="chip bg-gold/15 text-gold ring-gold/40 text-[9px] py-0.5 px-2">
                        Graded
                      </span>
                    )}
                  </div>
                </div>
                <Link
                  href={`/admin/wrestling/${event.id}`}
                  className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-accent transition-colors shrink-0 ml-3"
                >
                  Edit <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState message="No events yet. Click New event to create one." />
        )}
      </section>

      <section>
        <SectionHead
          title="Movie collections"
          icon={<Film className="w-4 h-4 text-accent" />}
          action={
            <div className="flex items-center gap-2">
              <Link
                href="/admin/collections"
                className="text-sm text-fg-muted hover:text-fg transition-colors"
              >
                All →
              </Link>
              <Link
                href="/admin/collections/new"
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-white hover:bg-accent-strong transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                New collection
              </Link>
            </div>
          }
        />
        {collections && collections.length > 0 ? (
          <ul className="card divide-y divide-border overflow-hidden">
            {collections.slice(0, 5).map((c) => (
              <li
                key={c.id}
                className="flex items-center justify-between p-4 hover:bg-bg-hover transition-colors"
              >
                <div className="min-w-0">
                  <div className="font-medium truncate">{c.title}</div>
                  <div className="text-xs text-fg-muted mt-0.5">
                    {c.is_active ? "Active" : "Inactive"}
                  </div>
                </div>
                <Link
                  href={`/admin/collections/${c.id}`}
                  className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-accent transition-colors shrink-0 ml-3"
                >
                  Edit <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState message="No collections yet. Seed one from a TMDB franchise." />
        )}
      </section>

      <section>
        <SectionHead
          title="Movie rating categories"
          icon={<Star className="w-4 h-4 text-gold" />}
          action={
            <Link
              href="/admin/rating-categories"
              className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-accent transition-colors"
            >
              Manage <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          }
        />
        <div className="card p-4">
          <p className="text-sm text-fg-muted">
            Dimensions users score a movie on (Story, Acting, Visuals…). 1–5
            stars each, under the overall rating.
          </p>
        </div>
      </section>

      <section>
        <SectionHead
          title="Users"
          icon={<Users className="w-4 h-4 text-accent" />}
          action={
            <Link
              href="/admin/users"
              className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-accent transition-colors"
            >
              Manage <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          }
        />
        <div className="card p-4">
          <p className="text-sm text-fg-muted">
            Promote admins, grant Plex request access, and the manual release
            picker for power users.
          </p>
        </div>
      </section>
    </div>
  );
}

function SectionHead({
  title,
  icon,
  action,
}: {
  title: string;
  icon?: React.ReactNode;
  action: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
      <h2 className="text-lg font-semibold tracking-tight flex items-center gap-2 min-w-0">
        {icon}
        <span className="truncate">{title}</span>
      </h2>
      <div className="shrink-0">{action}</div>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="card p-8 text-center">
      <p className="text-fg-muted text-sm">{message}</p>
    </div>
  );
}
