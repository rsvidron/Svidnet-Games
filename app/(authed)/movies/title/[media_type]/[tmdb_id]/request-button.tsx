"use client";

import { useState, useTransition } from "react";
import { Download, Check } from "lucide-react";
import { requestOnPlex } from "./plex-actions";

export default function RequestButton({
  tmdbId,
  mediaType,
}: {
  tmdbId: number;
  mediaType: "movie" | "tv";
}) {
  const [pending, startTransition] = useTransition();
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleClick() {
    setError(null);
    startTransition(async () => {
      const r = await requestOnPlex({ tmdb_id: tmdbId, media_type: mediaType });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setSent(true);
    });
  }

  if (sent) {
    return (
      <button
        type="button"
        disabled
        className="btn-secondary w-full text-success"
      >
        <Check className="w-4 h-4" />
        Requested
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        disabled={pending}
        className="btn-primary w-full"
      >
        <Download className="w-4 h-4" />
        {pending ? "Sending…" : "Request on Plex"}
      </button>
      {error && (
        <p className="text-xs text-danger -mt-1">{error}</p>
      )}
    </>
  );
}
