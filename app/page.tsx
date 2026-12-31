import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { tmdbGetTitleLite } from "@/lib/tmdb";
import { getRecentlyAddedMedia } from "@/lib/overseerr";

// Pinned titles for the hero collage — the editorial shelf the landing
// page carries. First two are fixed picks; the third is the newest item
// available on Plex (via Overseerr). TMDB poster_paths pinned here are
// used as fallbacks when the live TMDB lookup fails (local dev without
// a TMDB_API_KEY, or TMDB outage); the live lookup still wins when it
// returns a poster so cover-art rotations are picked up automatically.
const AVENGERS_DOOMSDAY = {
  tmdbId: 1003596,
  mediaType: "movie" as const,
  fallbackPosterPath: "/hMotqODyfCeyKCgZSrjAskZ10zt.jpg",
};
const WRESTLEMANIA_42 = {
  tmdbId: 1674749,
  mediaType: "movie" as const,
  fallbackPosterPath: "/3ZqaqAmOusw3f2bN164niCFWqgx.jpg",
};
// When Overseerr can't tell us the latest Plex addition (no env config,
// unreachable, empty library) we fall back to a representative title so
// the collage stays complete. Prod with Overseerr wired will always show
// the real newest item instead.
const PLEX_LATEST_FALLBACK = {
  tmdbId: 97175,
  mediaType: "tv" as const,
  fallbackPosterPath: "/oHj6guMrLfQcBzo3uxwBJc8Y736.jpg",
};

type CollagePoster = {
  src: string;
  mediaType: "movie" | "tv";
  tmdbId: number;
};

const TMDB_IMG = (path: string) => `https://image.tmdb.org/t/p/w500${path}`;

async function resolvePoster(
  mediaType: "movie" | "tv",
  tmdbId: number,
  fallbackPosterPath: string
): Promise<CollagePoster> {
  const tmdb = await tmdbGetTitleLite(mediaType, tmdbId);
  const path = tmdb?.poster_path ?? fallbackPosterPath;
  return { src: TMDB_IMG(path), mediaType, tmdbId };
}

async function getLatestPlexPoster(): Promise<CollagePoster> {
  const rows = await getRecentlyAddedMedia(1);
  const first = rows[0];
  if (!first) {
    return resolvePoster(
      PLEX_LATEST_FALLBACK.mediaType,
      PLEX_LATEST_FALLBACK.tmdbId,
      PLEX_LATEST_FALLBACK.fallbackPosterPath
    );
  }
  return resolvePoster(
    first.mediaType,
    first.tmdbId,
    PLEX_LATEST_FALLBACK.fallbackPosterPath
  );
}

async function getLandingPosters() {
  const [avengers, wrestlemania, plexLatest] = await Promise.all([
    resolvePoster(
      AVENGERS_DOOMSDAY.mediaType,
      AVENGERS_DOOMSDAY.tmdbId,
      AVENGERS_DOOMSDAY.fallbackPosterPath
    ),
    resolvePoster(
      WRESTLEMANIA_42.mediaType,
      WRESTLEMANIA_42.tmdbId,
      WRESTLEMANIA_42.fallbackPosterPath
    ),
    getLatestPlexPoster(),
  ]);
  return { avengers, wrestlemania, plexLatest };
}

export default async function HomePage() {
  const user = await getUser();

  // Signed-in visitors go straight to the dashboard — the new home base.
  // The hero landing below stays for the signed-out public URL so the
  // brand still has a first page people can share.
  if (user) redirect("/dashboard");

  const posters = await getLandingPosters();

  return (
    <main className="relative min-h-screen bg-[#0F0D0A] text-[#F2EDE3] overflow-x-hidden">
      {/* Top nav */}
      <nav className="relative mx-auto flex max-w-[1240px] items-center justify-between px-5 py-4 sm:px-10 sm:py-5">
        <div className="flex items-center gap-3 sm:gap-5">
          {/* Brand logo. Source has a white plate behind black type;
              invert + hue-rotate flips black→white while keeping the
              brand orange, and screen blend-mode drops the plate out
              against the warm-dark page. */}
          <span className="inline-flex items-center" aria-label="Svidnet">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/svidnet-logo.webp"
              alt=""
              aria-hidden
              className="h-8 w-auto select-none sm:h-11 lg:h-12"
              style={{
                filter: "invert(1) hue-rotate(180deg)",
                mixBlendMode: "screen",
              }}
              draggable={false}
            />
          </span>
          <span className="hidden text-[10px] font-semibold uppercase tracking-[0.16em] text-[#F59E0B] sm:inline">
            Est. 2026
          </span>
        </div>
        <Link
          href="/sign-in"
          className="inline-flex items-center gap-2 rounded-full bg-[#F2EDE3] px-4 py-2 text-xs font-semibold text-[#0F0D0A] transition-colors hover:bg-white sm:px-5 sm:text-sm"
        >
          Sign in
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M5 12h14" />
            <path d="m12 5 7 7-7 7" />
          </svg>
        </Link>
      </nav>

      {/* Hero */}
      <section className="relative mx-auto grid max-w-[1240px] gap-10 px-5 pb-6 pt-6 sm:px-10 sm:pb-8 sm:pt-8 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-16 lg:pb-10 lg:pt-10">
        {/* Text column */}
        <div>
          {/* Section marker */}
          <div className="mb-5 flex items-center gap-3">
            <span className="font-serif text-xs tracking-[0.06em] text-[#807867]">No. 001</span>
            <span className="h-px w-10 bg-[#3A332A]" />
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#807867]">
              The great debates
            </span>
          </div>

          {/* Headline */}
          <h1 className="font-serif text-[52px] font-medium leading-[0.95] tracking-[-0.035em] text-[#F7F3EC] sm:text-[72px] lg:text-[96px]">
            Rank the <em className="not-italic font-serif italic text-[#F59E0B]">films.</em>
            <br />
            Call the <em className="not-italic font-serif italic text-[#EF4444]">PPV.</em>
          </h1>

          <p className="mt-5 max-w-md text-sm leading-relaxed text-[#B8AFA0] sm:text-base">
            A small, serious place to settle the questions your group chat can&apos;t.
          </p>

          {/* CTAs */}
          <div className="mt-7 flex flex-wrap items-center gap-4">
            <Link
              href="/sign-in"
              className="inline-flex items-center gap-2 rounded-full bg-[#F59E0B] px-6 py-3 text-sm font-bold text-[#0F0D0A] shadow-[0_10px_32px_-10px_rgba(245,158,11,0.5)] transition-colors hover:bg-[#FBB338]"
            >
              Sign in
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M5 12h14" />
                <path d="m12 5 7 7-7 7" />
              </svg>
            </Link>
            <a
              href="#how-it-works"
              className="border-b border-[#3A332A] pb-0.5 text-xs text-[#B8AFA0] transition-colors hover:text-[#F2EDE3] sm:text-sm"
            >
              How it works ↓
            </a>
          </div>
        </div>

        {/* Poster collage */}
        <div className="relative mx-auto h-[320px] w-full max-w-[480px] sm:h-[420px] lg:h-[460px]">
          {/* Back left — Wrestling (WrestleMania 42) */}
          <CollageSlot
            poster={posters.wrestlemania}
            tintGradient="linear-gradient(140deg, #B91C1C 0%, #450A0A 100%)"
            chipText="LIVE · APR"
            chipColor="#FCA5A5"
            chipPosition="top-left"
            style={{
              left: "4%",
              top: "12%",
              width: "42%",
              height: "62%",
              transform: "rotate(-9deg)",
            }}
          />

          {/* Back right — Latest on Plex (TV series or movie, dynamic) */}
          <CollageSlot
            poster={posters.plexLatest}
            tintGradient="linear-gradient(140deg, #D4A017 0%, #3A1A00 100%)"
            chipText="NEW ON PLEX"
            chipColor="#5EEAD4"
            chipPosition="top-right"
            style={{
              right: "4%",
              top: "14%",
              width: "42%",
              height: "60%",
              transform: "rotate(7deg)",
            }}
          />

          {/* Front center — Avengers: Doomsday (the anchor) */}
          <CollageSlot
            poster={posters.avengers}
            tintGradient="linear-gradient(140deg, #4371ff 0%, #1a2238 100%)"
            chipText="COMING SOON"
            chipColor="#FCD34D"
            chipPosition="top-left"
            style={{
              left: "50%",
              top: "0",
              width: "48%",
              height: "72%",
              transform: "translateX(-50%) rotate(-2deg)",
              zIndex: 10,
            }}
            front
          />
        </div>
      </section>

      {/* Hairline + pillars */}
      <div
        id="how-it-works"
        className="mx-auto max-w-[1240px] border-t border-[#2E2820] px-5 pb-16 pt-6 sm:px-10 sm:pb-20 sm:pt-8"
      >
        <div className="mb-8 flex items-center gap-3">
          <span className="font-serif text-xs tracking-[0.06em] text-[#807867]">No. 002</span>
          <span className="h-px w-10 bg-[#3A332A]" />
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#807867]">
            How it works
          </span>
        </div>
        <div className="grid gap-10 sm:grid-cols-3 sm:gap-8">
          <Pillar
            color="#F59E0B"
            title="Rank your canon"
            body="Order every film in a collection — DC, Marvel, Bond, Star Wars. Your list is yours."
          />
          <Pillar
            color="#EF4444"
            title="Call every match"
            body="Pick every bout on a wrestling PPV, before the bell. Settle it after the show."
          />
          <Pillar
            color="#5EEAD4"
            title="Settle it with friends"
            body="Compare lists. See who was closest. Keep a running tally."
          />
        </div>
      </div>

      {/* Minimal footer */}
      <footer className="mx-auto max-w-[1240px] border-t border-[#2E2820] px-5 py-6 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#807867] sm:px-10">
        Svidnet · No. 001 · 2026
      </footer>
    </main>
  );
}

function CollageSlot({
  poster,
  tintGradient,
  chipText,
  chipColor,
  chipPosition,
  style,
  front,
}: {
  poster: CollagePoster;
  // Rendered behind the poster — adds a brand-coloured wash in case the
  // image hasn't painted yet, and keeps the tilted card from reading as
  // a hard black rectangle on paint-in.
  tintGradient: string;
  chipText: string;
  chipColor: string;
  chipPosition: "top-left" | "top-right";
  style: React.CSSProperties;
  front?: boolean;
}) {
  const shadow = front
    ? "0 40px 80px -14px rgba(0,0,0,0.85)"
    : "0 32px 60px -18px rgba(0,0,0,0.75)";
  const ring = front ? "1px solid rgba(255,255,255,0.1)" : "1px solid rgba(255,255,255,0.05)";

  return (
    <div
      aria-hidden
      className="absolute overflow-hidden rounded-md"
      style={{
        ...style,
        background: tintGradient,
        boxShadow: shadow,
        border: ring,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={poster.src}
        alt=""
        className="absolute inset-0 h-full w-full object-cover"
        draggable={false}
        loading="eager"
        fetchPriority={front ? "high" : "low"}
      />
      <div
        className={
          "absolute z-10 rounded-sm bg-black/55 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] backdrop-blur-sm " +
          (chipPosition === "top-left" ? "left-2 top-2" : "right-2 top-2")
        }
        style={{ color: chipColor }}
      >
        {chipText}
      </div>
    </div>
  );
}

function Pillar({
  color,
  title,
  body,
}: {
  color: string;
  title: string;
  body: string;
}) {
  // Short coloured hairline above each title acts as the visual
  // anchor in place of the old roman numeral — same brand colour, no
  // competing glyph.
  return (
    <div>
      <div
        className="mb-4 h-0.5 w-10 rounded-full"
        style={{ backgroundColor: color }}
      />
      <h3 className="mb-2 font-serif text-lg font-semibold leading-tight text-[#F7F3EC] sm:text-xl">
        {title}
      </h3>
      <p className="text-xs leading-relaxed text-[#807867] sm:text-sm">
        {body}
      </p>
    </div>
  );
}
