import Link from "next/link";
import { Clapperboard, Trophy, ArrowRight, LogOut } from "lucide-react";
import { createClient, getUser } from "@/lib/supabase/server";

export default async function HomePage() {
  const user = await getUser();

  let displayName: string | null = null;
  let avatarUrl: string | null = null;
  if (user) {
    const supabase = await createClient();
    const { data: profile } = await supabase
      .from("profiles")
      .select("display_name, avatar_url")
      .eq("id", user.id)
      .single();
    displayName = profile?.display_name ?? user.email ?? "You";
    avatarUrl = profile?.avatar_url ?? null;
  }

  return (
    <main className="relative min-h-screen overflow-hidden flex items-center justify-center p-4 sm:p-6">
      {/* Backdrop — a warm brand-orange wash up top (tying to the logo
          star / play triangle) and a cooler indigo pool lower-left for
          movies. Red for wrestling sits inside the card instead. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(55% 45% at 50% 15%, rgba(242,139,43,0.20) 0%, rgba(242,139,43,0) 70%), radial-gradient(55% 50% at 15% 85%, rgba(99,102,241,0.18) 0%, rgba(99,102,241,0) 70%), radial-gradient(45% 45% at 90% 85%, rgba(239,43,43,0.14) 0%, rgba(239,43,43,0) 70%)",
        }}
      />

      {user && (
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6 flex items-center gap-2 text-sm">
          <Link
            href="/profile"
            className="flex items-center gap-2 rounded-full bg-bg-raised/80 backdrop-blur ring-1 ring-border hover:ring-border-strong hover:bg-bg-hover transition-colors px-1 py-1 sm:px-2 sm:py-1"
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
                {(displayName ?? "Y").slice(0, 1).toUpperCase()}
              </span>
            )}
            <span className="hidden sm:inline text-fg-muted pr-1">
              {displayName}
            </span>
          </Link>
          <form action="/auth/sign-out" method="post">
            <button
              type="submit"
              className="btn-ghost p-1.5 sm:p-2 rounded-full bg-bg-raised/80 backdrop-blur ring-1 ring-border hover:ring-border-strong"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      <div className="w-full max-w-3xl">
        <header className="text-center mb-10 sm:mb-14">
          <h1 className="flex justify-center">
            <span className="sr-only">Svidnet</span>
            {/* Brand logo. The source has a white plate behind black type;
                invert + hue-rotate flips black→white while keeping the
                brand orange, and screen blend-mode lets the plate drop
                out against the dark page background. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/svidnet-logo.webp"
              alt=""
              aria-hidden
              className="h-16 sm:h-24 w-auto select-none"
              style={{
                filter: "invert(1) hue-rotate(180deg)",
                mixBlendMode: "screen",
              }}
              draggable={false}
            />
          </h1>
          <p className="text-fg-muted mt-5 max-w-md mx-auto text-base sm:text-lg">
            Rank the films. Call the PPV. Settle it with friends.
          </p>
          {user && (
            <p className="mt-3 text-sm text-fg-subtle">
              Welcome back
              {displayName ? (
                <>, <span className="text-fg-muted">{displayName}</span></>
              ) : null}
              .
            </p>
          )}
        </header>

        <div className="grid sm:grid-cols-2 gap-4">
          <FeatureCard
            href="/wrestling"
            icon={<Trophy className="w-5 h-5" />}
            title="Wrestling PPV"
            blurb="Pick every match before the bell. Bragging rights on the line."
            cta={user ? "Continue" : "Open"}
            accent="wrestling"
          />
          <FeatureCard
            href="/movies"
            icon={<Clapperboard className="w-5 h-5" />}
            title="Movies"
            blurb="Track what you're watching, build lists, share them."
            cta={user ? "Continue" : "Open"}
            accent="accent"
          />
        </div>

        {!user && (
          <footer className="text-center text-sm mt-10">
            <Link
              href="/sign-in"
              className="inline-flex items-center gap-1 text-fg-muted hover:text-accent transition-colors"
            >
              Sign in <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </footer>
        )}
      </div>
    </main>
  );
}

function FeatureCard({
  href,
  icon,
  title,
  blurb,
  cta,
  accent,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  blurb: string;
  cta: string;
  accent: "accent" | "wrestling";
}) {
  // Keep every utility as a full literal so Tailwind's content scanner can
  // see it — dynamic string concatenation of class fragments gets dropped.
  const variant =
    accent === "wrestling"
      ? "hover:ring-wrestling/60 hover:shadow-[0_10px_32px_-8px_rgba(239,43,43,0.35)]"
      : "hover:ring-accent/60 hover:shadow-pop";
  const chip =
    accent === "wrestling"
      ? "bg-wrestling/15 text-wrestling"
      : "bg-accent/15 text-accent-soft";
  return (
    <Link
      href={href}
      className={`group relative block rounded-2xl bg-bg-raised/90 backdrop-blur p-6 ring-1 ring-border shadow-card ${variant} transition-all hover:-translate-y-0.5`}
    >
      <div className={`inline-flex p-2.5 rounded-xl ${chip} mb-4`}>{icon}</div>
      <div className="text-xl font-semibold tracking-tight text-fg">
        {title}
      </div>
      <p className="text-fg-muted text-sm mt-1.5 leading-relaxed">{blurb}</p>
      <div className="mt-4 inline-flex items-center gap-1 text-xs text-fg-muted group-hover:text-fg transition-colors">
        {cta} <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
      </div>
    </Link>
  );
}
