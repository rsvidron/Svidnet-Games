import Link from "next/link";
import { Clapperboard, Trophy } from "lucide-react";

export default function HomePage() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-2xl">
        <header className="text-center mb-10">
          <h1 className="text-5xl font-bold tracking-tight">Svidnet</h1>
          <p className="text-fg-muted mt-3">
            Movie rankings and wrestling PPV predictions among friends.
          </p>
        </header>

        <div className="grid sm:grid-cols-2 gap-4">
          <FeatureCard
            href="/movies"
            icon={<Clapperboard className="w-6 h-6" />}
            title="Movie Rankings"
            blurb="Build and share ranked lists. See how they stack up."
            accent="movie"
          />
          <FeatureCard
            href="/wrestling"
            icon={<Trophy className="w-6 h-6" />}
            title="Wrestling Predictions"
            blurb="Pick winners for every PPV. Score and bragging rights."
            accent="wrestling"
          />
        </div>

        <footer className="text-center text-fg-muted text-sm mt-10">
          <Link href="/sign-in">Sign in</Link>
          <span className="mx-2">·</span>
          <Link href="/sign-up">Request access</Link>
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
    accent === "movie"
      ? "hover:ring-movie/50"
      : "hover:ring-wrestling/50";
  const chip =
    accent === "movie"
      ? "bg-movie/10 text-movie"
      : "bg-wrestling/10 text-wrestling";
  return (
    <Link
      href={href}
      className={`group block rounded-2xl bg-bg-raised p-6 ring-1 ring-white/5 ${ring} transition`}
    >
      <div className={`inline-flex p-2 rounded-lg ${chip} mb-4`}>{icon}</div>
      <div className="text-xl font-semibold">{title}</div>
      <p className="text-fg-muted text-sm mt-1">{blurb}</p>
    </Link>
  );
}
