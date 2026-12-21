"use client";

import { useState, useTransition } from "react";
import { ListOrdered } from "lucide-react";
import { startRanking } from "./actions";

export default function RankButton({
  collectionId,
  alreadyRankingId,
}: {
  collectionId: string;
  alreadyRankingId: string | null;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleClick() {
    startTransition(async () => {
      const r = await startRanking(collectionId);
      if (r && !r.ok) setError(r.error);
      // Success redirects server-side to /movies/[list_id].
    });
  }

  if (alreadyRankingId) {
    return (
      <a
        href={`/movies/${alreadyRankingId}`}
        className="inline-flex items-center gap-2 rounded-sm bg-movie px-5 py-2.5 text-display tracking-poster text-sm text-black hover:opacity-90 transition-opacity"
      >
        <ListOrdered className="w-4 h-4" />
        Continue your ranking
      </a>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleClick}
        disabled={pending}
        className="inline-flex items-center gap-2 rounded-sm bg-movie px-5 py-2.5 text-display tracking-poster text-sm text-black hover:opacity-90 disabled:opacity-50 transition-opacity"
      >
        <ListOrdered className="w-4 h-4" />
        {pending ? "Setting up…" : "Rank these"}
      </button>
      {error && <p className="mt-2 text-sm text-wrestling">{error}</p>}
    </div>
  );
}
