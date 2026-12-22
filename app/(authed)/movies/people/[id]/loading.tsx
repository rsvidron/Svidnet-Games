import Spinner from "@/components/spinner";

/**
 * Person detail fetches TMDB person + combined credits; 1–2s on a
 * cold cache. Match the page's hero shape (round headshot + name)
 * so the viewport doesn't reflow when the real data arrives.
 */
export default function Loading() {
  return (
    <div className="max-w-4xl mx-auto animate-pulse space-y-6">
      <div className="h-4 w-20 rounded bg-bg-raised" />
      <div className="flex gap-5 items-start">
        <div className="w-28 h-28 sm:w-40 sm:h-40 rounded-full bg-bg-raised shrink-0" />
        <div className="flex-1 min-w-0 space-y-3 pt-2">
          <div className="h-8 w-2/3 rounded bg-bg-raised" />
          <div className="h-4 w-1/3 rounded bg-bg-raised" />
          <div className="h-4 w-1/4 rounded bg-bg-raised" />
        </div>
      </div>
      <div className="flex items-center gap-3 py-2 text-fg-muted">
        <Spinner size="sm" />
        <span className="text-sm">Pulling filmography from TMDB…</span>
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-7 gap-3">
        {Array.from({ length: 14 }).map((_, i) => (
          <div
            key={i}
            className="aspect-[2/3] rounded-xl bg-bg-raised ring-1 ring-border"
          />
        ))}
      </div>
    </div>
  );
}
