import Spinner from "@/components/spinner";

/**
 * Title detail page fetches TMDB (title + credits + external ids),
 * Plex availability, and sometimes Overseerr request state before
 * rendering — 1–3s on a cold cache. Without this, Next renders nothing
 * until it's done. The skeleton mirrors the page's own shape (hero +
 * backdrop) so the layout doesn't jump when the real content lands.
 */
export default function Loading() {
  return (
    <div className="animate-pulse">
      <div className="relative h-48 sm:h-[26rem] rounded-2xl bg-bg-raised overflow-hidden">
        <div className="absolute inset-0 flex items-center justify-center">
          <Spinner size="lg" className="text-fg-muted" />
        </div>
      </div>
      <div className="mt-4 sm:mt-6 -mt-28 sm:-mt-64 relative z-10 flex gap-4 sm:gap-6 items-end px-4 sm:px-8">
        <div className="w-24 sm:w-48 aspect-[2/3] rounded-xl bg-bg-raised ring-1 ring-border shadow-card" />
        <div className="flex-1 min-w-0 space-y-3 pb-2">
          <div className="h-8 sm:h-12 w-3/4 rounded bg-bg-raised" />
          <div className="h-4 w-1/3 rounded bg-bg-raised" />
        </div>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4 order-2 lg:order-1">
          <div className="h-5 w-24 rounded bg-bg-raised" />
          <div className="h-4 w-full rounded bg-bg-raised" />
          <div className="h-4 w-11/12 rounded bg-bg-raised" />
          <div className="h-4 w-4/5 rounded bg-bg-raised" />
        </div>
        <aside className="space-y-3 order-1 lg:order-2">
          <div className="h-24 rounded-2xl bg-bg-raised" />
          <div className="h-48 rounded-2xl bg-bg-raised" />
        </aside>
      </div>
    </div>
  );
}
