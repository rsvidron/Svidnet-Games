import Spinner from "@/components/spinner";

/**
 * /movies does several Supabase round-trips (collections, user
 * lists, library counts, watchlist posters, Plex activity) before
 * first paint. On /wrestling → /movies nav the old screen just
 * sat there. This skeleton shows the Discover header, a search-bar
 * placeholder, and a couple of poster-row cards so the page's
 * silhouette appears immediately.
 */
export default function Loading() {
  return (
    <div className="space-y-8 animate-pulse">
      <header className="pt-2 space-y-2">
        <div className="h-9 sm:h-10 w-40 rounded bg-bg-raised" />
        <div className="h-4 w-80 max-w-full rounded bg-bg-raised" />
      </header>

      {/* Search bar placeholder */}
      <div className="h-12 w-full rounded-xl bg-bg-raised ring-1 ring-border" />

      <PosterRowCard title="Your watchlist" withSpinner />
      <PosterRowCard title="Collections" />
    </div>
  );
}

function PosterRowCard({ title, withSpinner }: { title: string; withSpinner?: boolean }) {
  return (
    <section className="card p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="h-5 w-32 rounded bg-bg-raised" />
          {withSpinner && <Spinner size="xs" className="text-fg-muted" aria-label={`Loading ${title}`} />}
        </div>
        <div className="h-4 w-20 rounded bg-bg-raised" />
      </div>
      <div className="flex gap-3 overflow-hidden">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="shrink-0 w-28 sm:w-32 space-y-2">
            <div className="aspect-[2/3] rounded-lg bg-bg-raised ring-1 ring-border" />
            <div className="h-3 w-4/5 rounded bg-bg-raised" />
            <div className="h-3 w-1/2 rounded bg-bg-raised" />
          </div>
        ))}
      </div>
    </section>
  );
}
