import Link from "next/link";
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

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold">Admin</h1>
        <p className="text-fg-muted mt-1">
          Create events, manage questions, grade results.
        </p>
      </header>

      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-fg-muted">
            Wrestling events
          </h2>
          <Link
            href="/admin/wrestling/new"
            className="rounded-lg bg-wrestling px-3 py-1.5 text-sm font-semibold text-white hover:opacity-90 transition-opacity"
          >
            New event
          </Link>
        </div>
        {events && events.length > 0 ? (
          <ul className="divide-y divide-white/5 rounded-xl bg-bg-raised ring-1 ring-white/5">
            {events.map((event) => (
              <li key={event.id} className="flex items-center justify-between p-4">
                <div>
                  <div className="font-medium">{event.title}</div>
                  <div className="text-xs text-fg-muted">
                    {event.event_date ? (
                      <FormattedDateTime
                        iso={event.event_date}
                        dateStyle="medium"
                      />
                    ) : (
                      "No date set"
                    )}
                    {event.is_graded ? " · Graded" : ""}
                  </div>
                </div>
                <Link
                  href={`/admin/wrestling/${event.id}`}
                  className="text-sm text-fg-muted hover:text-fg"
                >
                  Edit →
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-xl bg-bg-raised/50 p-8 text-center ring-1 ring-white/5">
            <p className="text-fg-muted">
              No events yet. Click <strong>New event</strong> to create one.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
