import Link from "next/link";
import { redirect } from "next/navigation";
import { Clapperboard, Trophy, ArrowRight } from "lucide-react";
import { getUser } from "@/lib/supabase/server";

export default async function HomePage() {
  const user = await getUser();

  // Signed-in visitors go straight to the dashboard — the new home base.
  // The hero landing below stays for the signed-out public URL so the
  // brand still has a first page people can share.
  if (user) redirect("/dashboard");

  return (
    <main className="relative min-h-screen overflow-hidden flex items-center justify-center p-4 sm:p-6">
      {/* Backdrop — two brand glows: orange up top (the logo accent,
          now also the Movies UI accent) and red lower-right for
          Wrestling. Keeps the page black-orange-white end to end. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(60% 50% at 30% 15%, rgba(240,138,26,0.22) 0%, rgba(240,138,26,0) 70%), radial-gradient(55% 50% at 85% 85%, rgba(239,43,43,0.18) 0%, rgba(239,43,43,0) 70%)",
        }}
      />

      <div className="w-full max-w-3xl">
        <header className="text-center mb-6 sm:mb-10">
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
              className="h-20 sm:h-32 w-auto select-none"
              style={{
                filter: "invert(1) hue-rotate(180deg)",
                mixBlendMode: "screen",
              }}
              draggable={false}
            />
          </h1>
          <p className="text-fg-muted mt-4 max-w-md mx-auto text-base sm:text-lg">
            Rank the films. Call the PPV. Settle it with friends.
          </p>
          <div className="mt-6 flex justify-center">
            <Link
              href="/sign-in"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-6 py-3.5 text-base font-semibold text-white shadow-pop hover:bg-accent-strong transition-colors touch-manipulation select-none"
            >
              Sign in <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </header>

        <div className="grid sm:grid-cols-2 gap-4">
          <FeatureCard
            href="/wrestling"
            icon={<Trophy className="w-5 h-5" />}
            title="Wrestling PPV"
            blurb="Pick every match before the bell. Bragging rights on the line."
            cta="Open"
            accent="wrestling"
          />
          <FeatureCard
            href="/movies"
            icon={<Clapperboard className="w-5 h-5" />}
            title="Movies"
            blurb="Track what you're watching, build lists, share them."
            cta="Open"
            accent="accent"
          />
        </div>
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
