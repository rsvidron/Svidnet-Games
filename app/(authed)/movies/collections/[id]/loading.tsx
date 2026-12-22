import Spinner from "@/components/spinner";

/**
 * Collection detail pulls the collection row, every item, Plex
 * availability for all items in one batch, and the consensus
 * rankings — can be 1–2s for a big franchise like the MCU. The
 * skeleton mirrors the hero + list layout so nothing jumps when
 * the real page paints.
 */
export default function Loading() {
  return (
    <div className="max-w-3xl mx-auto animate-pulse space-y-8">
      <div className="h-4 w-20 rounded bg-bg-raised" />
      <section className="flex items-start gap-5">
        <div className="w-28 sm:w-40 aspect-[2/3] rounded-xl bg-bg-raised ring-1 ring-border shrink-0" />
        <div className="flex-1 min-w-0 space-y-3 pt-1">
          <div className="h-5 w-24 rounded bg-bg-raised" />
          <div className="h-8 sm:h-12 w-3/4 rounded bg-bg-raised" />
          <div className="h-4 w-full rounded bg-bg-raised" />
          <div className="h-4 w-1/3 rounded bg-bg-raised" />
        </div>
      </section>
      <div className="flex items-center gap-3 text-fg-muted">
        <Spinner size="sm" />
        <span className="text-sm">
          Loading titles and Plex availability…
        </span>
      </div>
      <ol className="space-y-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <li
            key={i}
            className="rounded-xl bg-bg-raised ring-1 ring-white/5 p-3 flex gap-3 items-center"
          >
            <div className="w-10 h-6 rounded bg-bg" />
            <div className="w-12 aspect-[2/3] rounded bg-bg" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-2/3 rounded bg-bg" />
              <div className="h-3 w-1/3 rounded bg-bg" />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
