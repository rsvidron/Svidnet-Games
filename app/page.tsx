import Link from "next/link";
import { Clapperboard, Trophy, ArrowRight } from "lucide-react";

export default function HomePage() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-3xl">
        <header className="text-center mb-12">
          <h1 className="text-5xl sm:text-7xl font-semibold tracking-tight text-fg leading-[1.05]">
            Svid<span className="text-accent">net</span>
          </h1>
          <p className="text-fg-muted mt-4 max-w-md mx-auto text-base sm:text-lg">
            Rank the films. Call the PPV. Settle it with friends.
          </p>
        </header>

        <div className="grid sm:grid-cols-2 gap-4">
          <FeatureCard
            href="/wrestling"
            icon={<Trophy className="w-5 h-5" />}
            title="Wrestling PPV"
            blurb="Pick every match before the bell. Bragging rights on the line."
            accent="wrestling"
          />
          <FeatureCard
            href="/movies"
            icon={<Clapperboard className="w-5 h-5" />}
            title="Movies"
            blurb="Track what you're watching, build lists, share them."
            accent="accent"
          />
        </div>

        <footer className="text-center text-sm mt-10">
          <Link
            href="/sign-in"
            className="inline-flex items-center gap-1 text-fg-muted hover:text-accent transition-colors"
          >
            Sign in <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </footer>
      </div>
    </main>
  );
}

function FeatureCard({
  href,
  icon,
  title,
  blurb,
  accent,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  blurb: string;
  accent: "accent" | "wrestling";
}) {
  const ring =
    accent === "wrestling"
      ? "hover:ring-wrestling/60"
      : "hover:ring-accent/60";
  const chip =
    accent === "wrestling"
      ? "bg-wrestling/15 text-wrestling"
      : "bg-accent/15 text-accent-soft";
  return (
    <Link
      href={href}
      className={`group block rounded-2xl bg-bg-raised p-6 ring-1 ring-border ${ring} shadow-card transition-all hover:-translate-y-0.5`}
    >
      <div className={`inline-flex p-2.5 rounded-xl ${chip} mb-4`}>{icon}</div>
      <div className="text-xl font-semibold tracking-tight text-fg">
        {title}
      </div>
      <p className="text-fg-muted text-sm mt-1.5 leading-relaxed">{blurb}</p>
      <div className="mt-4 inline-flex items-center gap-1 text-xs text-fg-muted group-hover:text-fg transition-colors">
        Open <ArrowRight className="w-3.5 h-3.5" />
      </div>
    </Link>
  );
}
