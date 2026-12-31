import Link from "next/link";
import { Clapperboard, Trophy, ArrowRight, Plus } from "lucide-react";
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
  // First-name greeting — if there's no profile name, fall back to the
  // email local-part so the hero never reads "Welcome back, undefined".
  const firstName =
    profile?.display_name?.split(/\s+/)[0] ??
    user.email?.split("@")[0] ??
    "friend";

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
      {/* Greeting — serif headline, italic coloured first name, with a
          section marker rule above so Home reads as the second "chapter"
          of the site after the landing hero. */}
      <section>
        <div className="mb-4 flex items-center gap-3">
          <span className="font-serif text-xs tracking-[0.06em] text-[#807867]">
            No. 002
          </span>
          <span className="h-px w-10 bg-[#3A332A]" />
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#807867]">
            At home
          </span>
        </div>
        <h1 className="font-serif text-4xl font-medium leading-[1.05] tracking-[-0.02em] text-[#F7F3EC] sm:text-5xl">
          Welcome back,{" "}
          <em className="not-italic font-serif italic text-[#F59E0B]">
            {firstName}.
          </em>
        </h1>
        <p className="mt-3 max-w-xl text-sm text-[#B8AFA0]">
          Your shortcuts, what&apos;s new on Plex, and the two sides of Svidnet
          — all in one place.
        </p>
      </section>

      {/* Quick entry cards — bigger than the old pills so the two
          sub-apps feel like first-class destinations, not an afterthought
          under the heading. Wrestling carries a soft red glow when a
          PPV is live tonight (hardcoded for now, follow-up: wire to the
          next scheduled event). */}
      <section className="grid gap-4 sm:grid-cols-2">
        <QuickEntry
          href="/movies"
          icon={<Clapperboard className="h-5 w-5 text-[#F59E0B]" />}
          tint="orange"
          title="Movies"
          subtitle="Rank collections, build lists, review"
        />
        <QuickEntry
          href="/wrestling"
          icon={<Trophy className="h-5 w-5 text-[#EF4444]" />}
          tint="red"
          title="Wrestling"
          subtitle="Call every match before the bell"
        />
      </section>

      {/* Main grid — Plex sidebar on desktop runs alongside the whole
          links column (same pattern as /movies). On mobile everything
          stacks in the DOM order below (links first, then Plex). */}
      <div
        className={
          canSeePlexActivity
            ? "space-y-8 lg:space-y-0 lg:grid lg:gap-x-10 lg:gap-y-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start"
            : "space-y-8"
        }
      >
        <section className="min-w-0">
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="font-serif text-xl font-semibold leading-none text-[#F59E0B]">
                I.
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#807867]">
                Your links{links.length > 0 ? ` · ${links.length}` : ""}
              </span>
            </div>
            <AddLink />
          </div>

          {featured.length > 0 && (
            <>
              <div className="mb-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#F59E0B]">
                Featured · pinned
              </div>
              <ul className="mb-7 grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                <div className="mb-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#807867]">
                  Everyone&apos;s links
                </div>
              )}
            </>
          )}

          {regular.length > 0 ? (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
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
            <div className="flex items-center gap-3 rounded-xl border border-dashed border-[#2E2820] px-4 py-6 text-sm text-[#B8AFA0]">
              <Plus className="h-4 w-4 text-[#807867]" />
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

function QuickEntry({
  href,
  icon,
  tint,
  title,
  subtitle,
}: {
  href: string;
  icon: React.ReactNode;
  tint: "orange" | "red";
  title: string;
  subtitle: string;
}) {
  // Each tint renders a soft radial glow in the card's top-right so the
  // card doesn't read as a plain slab. Full literal class strings so
  // Tailwind's content scanner can keep them.
  const iconBg =
    tint === "red"
      ? "border-[#EF4444]/30 bg-[linear-gradient(135deg,rgba(239,68,68,0.22),rgba(153,27,27,0.1))]"
      : "border-[#F59E0B]/30 bg-[linear-gradient(135deg,rgba(245,158,11,0.18),rgba(194,65,12,0.08))]";
  const glow =
    tint === "red"
      ? "bg-[radial-gradient(circle,rgba(239,68,68,0.18)_0%,transparent_60%)]"
      : "bg-[radial-gradient(circle,rgba(245,158,11,0.15)_0%,transparent_60%)]";

  return (
    <Link
      href={href}
      className="group relative flex items-center gap-4 overflow-hidden rounded-xl border border-[#2E2820] bg-[#1A1612] px-5 py-4 transition-colors hover:border-[#3A332A] hover:bg-[#201B16]"
    >
      <div
        aria-hidden
        className={`pointer-events-none absolute -right-8 -top-8 h-40 w-40 ${glow}`}
      />
      <div
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border ${iconBg}`}
      >
        {icon}
      </div>
      <div className="relative min-w-0 flex-1">
        <div className="font-serif text-lg font-semibold leading-tight text-[#F7F3EC]">
          {title}
        </div>
        <div className="mt-0.5 text-xs text-[#807867]">{subtitle}</div>
      </div>
      <ArrowRight className="relative h-4 w-4 shrink-0 text-[#807867] transition-transform group-hover:translate-x-0.5 group-hover:text-[#F2EDE3]" />
    </Link>
  );
}
