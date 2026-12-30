import Link from "next/link";
import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { createClient, getUser } from "@/lib/supabase/server";
import BottomNavLink from "./bottom-nav-link";

export default async function AuthedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getUser();
  if (!user) redirect("/sign-in");

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, avatar_url, role")
    .eq("id", user.id)
    .single();

  const isAdmin = profile?.role === "admin";
  const displayName = profile?.display_name ?? user.email ?? "You";
  const avatarUrl = profile?.avatar_url ?? null;

  return (
    <div className="min-h-screen pb-28 sm:pb-0">
      {/* Top header — on mobile, compact: wordmark + profile only (no main
          nav here; that's at the bottom for thumb reach). Desktop keeps the
          full nav on top because there's room and clicks are precise. */}
      <header className="sticky top-0 z-30 border-b border-border/70 bg-bg/85 backdrop-blur">
        <nav className="mx-auto max-w-6xl px-3 sm:px-4 h-14 flex items-center gap-0.5 sm:gap-2">
          <Link
            href="/"
            className="mr-1 sm:mr-4 flex items-center shrink-0"
            aria-label="Svidnet home"
          >
            {/* Brand logo. Source is black type on white plate — the
                invert + hue-rotate + screen trick flips black→white,
                keeps the orange, and drops the white plate against the
                dark header background. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/svidnet-logo.webp"
              alt=""
              aria-hidden
              className="h-9 sm:h-10 w-auto select-none"
              style={{
                filter: "invert(1) hue-rotate(180deg)",
                mixBlendMode: "screen",
              }}
              draggable={false}
            />
          </Link>

          {/* Main nav — hidden on mobile where the bottom bar takes over */}
          <div className="hidden sm:flex items-center gap-2">
            <NavLink href="/dashboard" label="Home" />
            <NavLink href="/movies" label="Movies" />
            <NavLink href="/wrestling" label="Wrestling" />
            {isAdmin && <NavLink href="/admin" label="Admin" />}
          </div>

          <div className="ml-auto flex items-center gap-1 sm:gap-2 text-sm">
            <Link
              href="/profile"
              className="flex items-center gap-2 rounded-full bg-bg-raised ring-1 ring-border hover:ring-border-strong hover:bg-bg-hover transition-colors p-0.5 sm:px-2 sm:py-1"
              aria-label="Edit your profile"
            >
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt=""
                  className="w-7 h-7 sm:w-6 sm:h-6 rounded-full object-cover"
                />
              ) : (
                <span className="w-7 h-7 sm:w-6 sm:h-6 rounded-full bg-accent/20 text-accent inline-flex items-center justify-center text-xs font-semibold">
                  {displayName.slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="hidden sm:inline text-fg-muted">
                {displayName}
              </span>
            </Link>
            <form action="/auth/sign-out" method="post">
              <button
                type="submit"
                className="btn-ghost p-1.5 sm:p-2"
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </form>
          </div>
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">{children}</main>

      {/* Fixed bottom nav — mobile only. Thumb reach beats the top of the
          screen on a phone. iOS safe-area padding keeps icons above the
          home indicator. Routes highlighted by their /segment prefix. */}
      <nav
        className="fixed bottom-0 inset-x-0 z-40 border-t border-border/70 bg-bg/95 backdrop-blur sm:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
        aria-label="Primary"
      >
        <div className="grid grid-cols-4 h-16">
          <BottomNavLink href="/dashboard" label="Home" icon="home" />
          <BottomNavLink href="/movies" label="Movies" icon="movies" />
          <BottomNavLink href="/wrestling" label="Wrestling" icon="wrestling" />
          {isAdmin ? (
            <BottomNavLink href="/admin" label="Admin" icon="admin" />
          ) : (
            <BottomNavLink href="/profile" label="Profile" icon="profile" />
          )}
        </div>
      </nav>
    </div>
  );
}

function NavLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="rounded-md px-2 sm:px-3 py-1.5 text-sm text-fg-muted hover:text-fg hover:bg-bg-raised transition-colors"
    >
      {label}
    </Link>
  );
}
