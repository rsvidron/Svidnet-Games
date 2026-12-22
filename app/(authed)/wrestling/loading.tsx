import Spinner from "@/components/spinner";

/**
 * /wrestling runs a few Supabase queries (events + profile) before
 * rendering anything. Without this, nav from /movies → /wrestling
 * sits on the previous screen for ~1–2s with no feedback. This
 * skeleton mirrors the real page's shape (header + two poster
 * grids) so the layout doesn't jump when the real data lands.
 */
export default function Loading() {
  return (
    <div className="space-y-12 animate-pulse">
      <header className="flex items-end justify-between gap-4 flex-wrap pt-2">
        <div className="space-y-2">
          <div className="h-9 sm:h-10 w-44 rounded bg-bg-raised" />
          <div className="h-4 w-72 max-w-full rounded bg-bg-raised" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-9 w-28 rounded-lg bg-bg-raised" />
        </div>
      </header>

      <PosterGrid label="Upcoming" />
      <PosterGrid label="Past" withSpinner />
    </div>
  );
}

function PosterGrid({ label, withSpinner }: { label: string; withSpinner?: boolean }) {
  return (
    <section>
      <div className="mb-4 flex items-center gap-2">
        <div className="h-5 w-24 rounded bg-bg-raised" />
        {withSpinner && <Spinner size="xs" className="text-fg-muted" aria-label={`Loading ${label}`} />}
      </div>
      <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="relative aspect-[2/3] rounded-xl bg-bg-raised ring-1 ring-border overflow-hidden"
          >
            <div className="absolute inset-x-0 bottom-0 p-3 space-y-2">
              <div className="h-4 w-4/5 rounded bg-bg/50" />
              <div className="h-3 w-1/2 rounded bg-bg/40" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
