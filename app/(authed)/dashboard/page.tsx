import Link from "next/link";
import { Clapperboard, Trophy, LayoutDashboard, LinkIcon } from "lucide-react";
import { createClient, getUser } from "@/lib/supabase/server";
import PlexActivity from "../movies/plex-activity";
import LinkTile from "./link-tile";
import AddLink from "./add-link";

export const dynamic = "force-dynamic";

type DashboardLinkRow = {
  id: string;
  title: string;
  url: string;
  description: string | null;
  icon_url: string | null;
  is_featured: boolean;
  is_shared: boolean;
  created_by: string;
};

export default async function DashboardPage() {
  const supabase = await createClient();
  const user = await getUser();
  // The (authed) layout already redirects when there's no user, but
  // TypeScript doesn't know that — assert here so link-tile props stay
  // non-nullable without an "!" on every usage.
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, can_request_plex, can_manual_search, display_name")
    .eq("id", user.id)
    .single();
  const isAdmin = profile?.role === "admin";
  const canSeePlexActivity = !!(
    profile?.can_request_plex || profile?.can_manual_search
  );

  const { data: linkRows } = await supabase
    .from("dashboard_links")
    .select(
      "id, title, url, description, icon_url, is_featured, is_shared, created_by"
    )
    .order("is_featured", { ascending: false })
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });
  const links: DashboardLinkRow[] = linkRows ?? [];
  const featured = links.filter((l) => l.is_featured);
  const regular = links.filter((l) => !l.is_featured);
  // Pass the current featured id order down so each featured tile
  // knows its index and can render admin reorder arrows without the
  // parent threading per-tile neighbours in.
  const featuredOrder = featured.map((l) => l.id);

  return (
    <div className="space-y-8">
      {/* Header — mirrors /movies' "Discover" so the two feel like one
          app. Primary CTAs under the heading give new visitors an
          obvious next step without hunting the top nav. */}
      <section>
        <div className="flex items-center gap-3">
          <LayoutDashboard className="w-6 h-6 text-accent" />
          <h1 className="text-2xl font-semibold tracking-tight">Home</h1>
        </div>
        <p className="text-sm text-fg-muted mt-1 max-w-xl">
          Your shortcuts, what's new on Plex, and the two sides of Svidnet —
          all in one place.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href="/movies"
            className="inline-flex items-center gap-2 rounded-xl bg-accent/10 text-accent-soft ring-1 ring-accent/30 px-3 py-1.5 text-sm hover:bg-accent/15 transition-colors"
          >
            <Clapperboard className="w-4 h-4" /> Movies
          </Link>
          <Link
            href="/wrestling"
            className="inline-flex items-center gap-2 rounded-xl bg-wrestling/10 text-wrestling ring-1 ring-wrestling/30 px-3 py-1.5 text-sm hover:bg-wrestling/15 transition-colors"
          >
            <Trophy className="w-4 h-4" /> Wrestling
          </Link>
        </div>
      </section>

      {/* Unified grid — Plex sidebar on desktop runs alongside the whole
          links column (same pattern as /movies). On mobile everything
          stacks in the DOM order below (links first, then Plex). */}
      <div
        className={
          canSeePlexActivity
            ? "space-y-8 lg:space-y-0 lg:grid lg:gap-x-10 lg:gap-y-8 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start"
            : "space-y-8"
        }
      >
        <section className="card p-4 min-w-0">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold tracking-tight flex items-center gap-2">
              <LinkIcon className="w-4 h-4 text-accent" />
              Links
              {links.length > 0 && (
                <span className="text-fg-muted font-normal ml-1 text-xs">
                  {links.length}
                </span>
              )}
            </h2>
            <AddLink />
          </div>

          {featured.length > 0 && (
            <>
              <div className="text-[11px] uppercase tracking-wider text-fg-subtle mb-2">
                Featured
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
                {featured.map((l) => (
                  <li key={l.id}>
                    <LinkTile
                      link={l}
                      currentUserId={user.id}
                      isAdmin={isAdmin}
                      featuredOrder={featuredOrder}
                    />
                  </li>
                ))}
              </ul>
              {regular.length > 0 && (
                <div className="text-[11px] uppercase tracking-wider text-fg-subtle mb-2">
                  Everyone's links
                </div>
              )}
            </>
          )}

          {regular.length > 0 ? (
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {regular.map((l) => (
                <li key={l.id}>
                  <LinkTile
                    link={l}
                    currentUserId={user.id}
                    isAdmin={isAdmin}
                  />
                </li>
              ))}
            </ul>
          ) : featured.length === 0 ? (
            <div className="text-sm text-fg-muted">
              No links yet. Add one — anyone signed in can share.
            </div>
          ) : null}
        </section>

        {canSeePlexActivity && (
          <aside className="min-w-0 lg:col-start-2 lg:[grid-row:1/span_99]">
            <PlexActivity />
          </aside>
        )}
      </div>
    </div>
  );
}
