import Link from "next/link";
import { Clapperboard, Trophy } from "lucide-react";

export default function HomePage() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-3xl">
        <header className="text-center mb-14">
          <div className="inline-block mb-4 px-3 py-1 text-xs tracking-widest uppercase text-gold ring-1 ring-gold/40 rounded-sm">
            Svidnet Presents
          </div>
          <h1 className="text-display text-6xl sm:text-8xl text-fg leading-none">
            Movies <span className="text-wrestling">&</span> Mayhem
          </h1>
          <p className="text-fg-muted mt-5 max-w-xl mx-auto">
            Rank the films. Call the PPV. Settle it with friends.
          </p>
        </header>

        <div className="grid sm:grid-cols-2 gap-4">
          <FeatureCard
            href="/wrestling"
            icon={<Trophy className="w-6 h-6" />}
            title="Wrestling PPV"
            blurb="Pick every match before the bell. Bragging rights on the line."
            accent="wrestling"
          />
          <FeatureCard
            href="/movies"
            icon={<Clapperboard className="w-6 h-6" />}
            title="Movie Rankings"
            blurb="Build ranked lists. See whose takes hold up."
            accent="movie"
          />
        </div>

        <footer className="text-center text-fg-muted text-sm mt-10">
          <Link href="/sign-in" className="text-fg-muted hover:text-fg">
            Sign in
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
  accent: "movie" | "wrestling";
}) {
  const ring =
    accent === "wrestling"
      ? "hover:ring-wrestling/60"
      : "hover:ring-movie/60";
  const chip =
    accent === "wrestling"
      ? "bg-wrestling/15 text-wrestling"
      : "bg-movie/15 text-movie";
  return (
    <Link
      href={href}
      className={`group block rounded-2xl bg-bg-raised p-6 ring-1 ring-white/5 ${ring} transition`}
    >
      <div className={`inline-flex p-2 rounded-lg ${chip} mb-4`}>{icon}</div>
      <div className="text-display text-2xl text-fg">{title}</div>
      <p className="text-fg-muted text-sm mt-1">{blurb}</p>
    </Link>
  );
}
