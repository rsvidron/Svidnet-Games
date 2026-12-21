import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ExternalLink, Cake, MapPin } from "lucide-react";
import { tmdbGetPerson, type TmdbPersonCredit } from "@/lib/tmdb";

export const dynamic = "force-dynamic";

type Params = Promise<{ id: string }>;

export default async function PersonPage({ params }: { params: Params }) {
  const { id } = await params;

  let person;
  try {
    person = await tmdbGetPerson(id);
  } catch {
    notFound();
  }

  const profile = person.profile_path
    ? `https://image.tmdb.org/t/p/w342${person.profile_path}`
    : null;

  // Pick which credit groups to show (skip the empty ones).
  const sections: Array<{ label: string; items: TmdbPersonCredit[] }> = [
    { label: "Acting", items: person.acting },
    { label: "Directing", items: person.directing },
    { label: "Writing", items: person.writing },
    { label: "Producing", items: person.producing },
  ].filter((s) => s.items.length > 0);

  // Show the "primary" department first in the grid order.
  if (person.known_for_department) {
    const idx = sections.findIndex(
      (s) => s.label === person.known_for_department
    );
    if (idx > 0) {
      const [primary] = sections.splice(idx, 1);
      sections.unshift(primary);
    }
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <Link
        href="/movies/people"
        className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg"
      >
        <ChevronLeft className="w-4 h-4" />
        People
      </Link>

      <header className="flex flex-col sm:flex-row gap-5 items-start">
        {profile ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={profile}
            alt=""
            className="w-32 sm:w-44 rounded-lg ring-1 ring-white/10 shrink-0"
          />
        ) : (
          <div className="w-32 sm:w-44 aspect-[2/3] rounded-lg bg-bg-raised ring-1 ring-white/10 shrink-0" />
        )}
        <div className="min-w-0 flex-1 space-y-2">
          <div className="inline-block px-2 py-0.5 text-[10px] tracking-widest uppercase text-movie ring-1 ring-movie/40 rounded-sm">
            {person.known_for_department ?? "Person"}
          </div>
          <h1 className="text-display text-3xl sm:text-5xl leading-none">
            {person.name}
          </h1>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-muted pt-1">
            {person.birthday && (
              <span className="inline-flex items-center gap-1">
                <Cake className="w-3 h-3" />
                {person.deathday
                  ? `${person.birthday} — ${person.deathday}`
                  : `Born ${person.birthday}`}
              </span>
            )}
            {person.place_of_birth && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3 h-3" />
                {person.place_of_birth}
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-fg-muted pt-1">
            <a
              href={`https://www.themoviedb.org/person/${person.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-fg"
            >
              TMDB <ExternalLink className="w-3 h-3" />
            </a>
            {person.imdb_id && (
              <a
                href={`https://www.imdb.com/name/${person.imdb_id}/`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-fg"
              >
                IMDB <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {person.homepage && (
              <a
                href={person.homepage}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-fg"
              >
                Official <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>
      </header>

      {person.biography && (
        <section>
          <h2 className="text-display text-xs tracking-poster text-fg-muted mb-2">
            Biography
          </h2>
          <p className="text-sm leading-relaxed whitespace-pre-line">
            {person.biography}
          </p>
        </section>
      )}

      {sections.map((s) => (
        <section key={s.label}>
          <h2 className="text-display text-xs tracking-poster text-fg-muted mb-3">
            {s.label} <span className="opacity-60">· {s.items.length}</span>
          </h2>
          <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {s.items.slice(0, 30).map((c) => (
              <li key={`${c.media_type}:${c.tmdb_id}`}>
                <Link
                  href={`/movies/title/${c.media_type}/${c.tmdb_id}`}
                  className="block group"
                >
                  {c.poster_path ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`https://image.tmdb.org/t/p/w185${c.poster_path}`}
                      alt=""
                      className="w-full rounded-lg ring-1 ring-white/10 object-cover aspect-[2/3] group-hover:ring-movie/50 transition"
                    />
                  ) : (
                    <div className="w-full aspect-[2/3] rounded-lg bg-bg-raised ring-1 ring-white/10" />
                  )}
                  <div className="mt-1.5">
                    <div className="text-xs font-semibold line-clamp-2 group-hover:text-movie">
                      {c.title}
                    </div>
                    <div className="text-[10px] text-fg-muted mt-0.5">
                      {c.release_year ?? "—"}
                      {c.job_or_character
                        ? ` · ${truncate(c.job_or_character, 28)}`
                        : ""}
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          {s.items.length > 30 && (
            <p className="mt-2 text-xs text-fg-muted">
              Showing 30 of {s.items.length}.
            </p>
          )}
        </section>
      ))}
    </div>
  );
}

function truncate(s: string, n: number) {
  return s.length <= n ? s : s.slice(0, n - 1) + "…";
}
