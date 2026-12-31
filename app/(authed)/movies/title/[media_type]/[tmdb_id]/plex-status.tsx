import { Check, Download, Clock, Film } from "lucide-react";
import { getMediaStatus, overseerrConfigured } from "@/lib/overseerr";
import { getPlexWatchUrl } from "@/lib/plex-discover";
import RequestButton from "./request-button";
import PickRelease from "./pick-release";
import OpenInPlex from "./open-in-plex";

export default async function PlexStatus({
  tmdbId,
  mediaType,
  title,
  releaseYear,
  canRequest,
  canManualSearch,
}: {
  tmdbId: number;
  mediaType: "movie" | "tv";
  title: string;
  releaseYear: number | null;
  canRequest: boolean;
  canManualSearch: boolean;
}) {
  if (!overseerrConfigured()) return null;

  const info = await getMediaStatus(tmdbId, mediaType);
  if (!info) return null;

  const status = info.status;

  // Big-chip summary
  const chip = (() => {
    switch (status) {
      case "AVAILABLE":
        return {
          icon: <Check className="w-3.5 h-3.5" />,
          text: "On Plex",
          className: "bg-success/15 text-success ring-success/40",
        };
      case "PARTIALLY_AVAILABLE":
        return {
          icon: <Check className="w-3.5 h-3.5" />,
          text: "Partially on Plex",
          className: "bg-warning/15 text-warning ring-warning/40",
        };
      case "PROCESSING":
        return {
          icon: <Download className="w-3.5 h-3.5 animate-pulse" />,
          text: "Downloading",
          className: "bg-accent/15 text-accent-soft ring-accent/40",
        };
      case "PENDING":
        return {
          icon: <Clock className="w-3.5 h-3.5" />,
          text: "Awaiting approval",
          className: "bg-accent/15 text-accent-soft ring-accent/40",
        };
      default:
        return {
          icon: <Film className="w-3.5 h-3.5" />,
          text: "Not on Plex yet",
          className: "bg-bg-muted text-fg-muted ring-border",
        };
    }
  })();

  const canOpenInPlex =
    (status === "AVAILABLE" || status === "PARTIALLY_AVAILABLE") && info.plexUrl;
  // Mobile prefers watch.plex.tv — Plex iOS has a Universal Link handler
  // for that domain, so tapping opens the native app straight on the title.
  // Desktop keeps using Overseerr's app.plex.tv URL (routes to the user's
  // own server), so we only fetch this when there's something to open.
  const watchUrl = canOpenInPlex
    ? await getPlexWatchUrl(title, releaseYear, mediaType)
    : null;
  const showRequest = canRequest && status === "UNKNOWN";
  const showRequestedCount =
    info.requestsCount > 0 && status !== "AVAILABLE" && status !== "PARTIALLY_AVAILABLE";

  return (
    <div className="card p-3 sm:p-4 space-y-2 sm:space-y-3">
      <div className="text-xs font-medium uppercase tracking-wider text-fg-muted">
        Plex
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${chip.className}`}
        >
          {chip.icon}
          {chip.text}
        </span>
        {showRequestedCount && (
          <span className="text-[10px] text-fg-subtle">
            {info.requestsCount} request{info.requestsCount === 1 ? "" : "s"}
          </span>
        )}
      </div>

      {canOpenInPlex && info.plexUrl && (
        <>
          <OpenInPlex
            plexUrl={info.plexUrl}
            watchUrl={watchUrl}
            mediaType={mediaType}
          />
          {watchUrl && (
            <p className="text-[11px] text-fg-subtle leading-relaxed">
              In the Plex app, select{" "}
              <span className="font-medium text-fg-muted">
                Plex.svidnet.com
              </span>{" "}
              under Watch From These Locations.
            </p>
          )}
        </>
      )}

      {showRequest && (
        <RequestButton tmdbId={tmdbId} mediaType={mediaType} />
      )}

      {canManualSearch && status !== "AVAILABLE" && (
        <PickRelease tmdbId={tmdbId} mediaType={mediaType} />
      )}

      {!canRequest && status === "UNKNOWN" && (
        <p className="text-[11px] text-fg-subtle leading-relaxed">
          You don&apos;t have request access. Ask an admin.
        </p>
      )}
    </div>
  );
}
