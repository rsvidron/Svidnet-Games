import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";

export default async function HomePage() {
  const user = await getUser();

  // Signed-in visitors go straight to the dashboard — the new home base.
  // The hero landing below stays for the signed-out public URL so the
  // brand still has a first page people can share.
  if (user) redirect("/dashboard");

  return (
    <main className="relative min-h-screen bg-[#0F0D0A] text-[#F2EDE3] overflow-x-hidden">
      {/* Top nav */}
      <nav className="relative mx-auto flex max-w-[1240px] items-center justify-between px-5 py-4 sm:px-10 sm:py-5">
        <div className="flex items-center gap-3 sm:gap-5">
          <span className="font-serif text-xl font-semibold tracking-[-0.02em] sm:text-2xl">
            Svidnet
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
      <section className="relative mx-auto grid max-w-[1240px] gap-10 px-5 pb-12 pt-6 sm:px-10 sm:pb-16 sm:pt-8 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-16 lg:pb-20 lg:pt-10">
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
        <div className="relative mx-auto h-[300px] w-full max-w-[460px] sm:h-[420px] lg:h-[500px]">
          {/* Back left: wrestling red — Backlash '26 */}
          <div
            aria-hidden
            className="absolute left-[4%] top-[8%] h-[62%] w-[42%] rounded-md shadow-[0_32px_60px_-18px_rgba(0,0,0,0.75)] ring-1 ring-white/5"
            style={{
              background:
                "linear-gradient(140deg, #B91C1C 0%, #450A0A 100%)",
              transform: "rotate(-9deg)",
            }}
          >
            <div
              className="absolute inset-0 rounded-md"
              style={{
                background:
                  "radial-gradient(circle at 50% 30%, rgba(255,255,255,0.24) 0%, transparent 60%)",
              }}
            />
            <div className="absolute left-3 top-3 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#FCA5A5]">
              Live tonight
            </div>
            <div className="absolute inset-x-3 bottom-3 font-serif text-xl font-semibold leading-[0.95] tracking-[-0.015em] text-white sm:text-2xl">
              Backlash
              <br />
              &apos;26
            </div>
          </div>

          {/* Back right: star wars gold — A New Hope */}
          <div
            aria-hidden
            className="absolute right-[4%] top-[10%] h-[60%] w-[42%] rounded-md shadow-[0_32px_60px_-18px_rgba(0,0,0,0.75)] ring-1 ring-white/5"
            style={{
              background:
                "linear-gradient(140deg, #D4A017 0%, #3A1A00 100%)",
              transform: "rotate(7deg)",
            }}
          >
            <div
              className="absolute inset-0 rounded-md"
              style={{
                background:
                  "radial-gradient(circle at 50% 30%, rgba(255,255,255,0.3) 0%, transparent 60%)",
              }}
            />
            <div className="absolute inset-x-3 bottom-3 font-serif text-lg font-bold leading-[0.95] text-white sm:text-xl">
              A New
              <br />
              Hope
            </div>
          </div>

          {/* Front center: DC blue — Man of Steel */}
          <div
            aria-hidden
            className="absolute left-1/2 top-0 h-[70%] w-[46%] -translate-x-1/2 rounded-md shadow-[0_40px_80px_-14px_rgba(0,0,0,0.85)] ring-1 ring-white/10"
            style={{
              background:
                "linear-gradient(140deg, #4371ff 0%, #1a2238 100%)",
              transform: "translateX(-50%) rotate(-2deg)",
            }}
          >
            <div
              className="absolute inset-0 rounded-md"
              style={{
                background:
                  "radial-gradient(circle at 50% 30%, rgba(255,255,255,0.22) 0%, transparent 60%)",
              }}
            />
            <div className="absolute left-3 top-3 rounded-sm bg-black/50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-white backdrop-blur-sm">
              #4
            </div>
            <div className="absolute inset-x-3 bottom-3 font-serif text-xl font-semibold leading-[0.95] tracking-[-0.015em] text-white sm:text-2xl lg:text-[28px]">
              Man of
              <br />
              Steel
            </div>
          </div>
        </div>
      </section>

      {/* Hairline + pillars */}
      <div
        id="how-it-works"
        className="mx-auto max-w-[1240px] border-t border-[#2E2820] px-5 pb-16 pt-10 sm:px-10 sm:pb-20 sm:pt-14"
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
            numeral="I."
            color="#F59E0B"
            title="Rank your canon"
            body="Order every film in a collection — DC, Marvel, Bond, Star Wars. Your list is yours."
          />
          <Pillar
            numeral="II."
            color="#EF4444"
            title="Call every match"
            body="Pick every bout on a wrestling PPV, before the bell. Settle it after the show."
          />
          <Pillar
            numeral="III."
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

function Pillar({
  numeral,
  color,
  title,
  body,
}: {
  numeral: string;
  color: string;
  title: string;
  body: string;
}) {
  return (
    <div>
      <div
        className="mb-3 font-serif text-3xl font-semibold leading-none"
        style={{ color }}
      >
        {numeral}
      </div>
      <h3 className="mb-2 font-serif text-lg font-semibold leading-tight text-[#F7F3EC] sm:text-xl">
        {title}
      </h3>
      <p className="text-xs leading-relaxed text-[#807867] sm:text-sm">
        {body}
      </p>
    </div>
  );
}
