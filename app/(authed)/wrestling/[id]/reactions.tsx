"use client";

import { useOptimistic, useTransition } from "react";
import { toggleReaction } from "./actions";
import { REACTION_EMOJIS, type ReactionEmoji } from "./constants";

type State = {
  counts: Record<string, number>;
  mine: Set<string>;
};

export default function ReactionBar({
  eventId,
  initialCounts,
  initialMine,
}: {
  eventId: string;
  initialCounts: Record<string, number>;
  initialMine: string[];
}) {
  const [, startTransition] = useTransition();
  const [state, applyOptimistic] = useOptimistic<State, ReactionEmoji>(
    { counts: initialCounts, mine: new Set(initialMine) },
    (current, emoji) => {
      const nextMine = new Set(current.mine);
      const nextCounts = { ...current.counts };
      if (nextMine.has(emoji)) {
        nextMine.delete(emoji);
        nextCounts[emoji] = Math.max(0, (nextCounts[emoji] ?? 0) - 1);
      } else {
        nextMine.add(emoji);
        nextCounts[emoji] = (nextCounts[emoji] ?? 0) + 1;
      }
      return { counts: nextCounts, mine: nextMine };
    }
  );

  function handleClick(emoji: ReactionEmoji) {
    startTransition(async () => {
      applyOptimistic(emoji);
      await toggleReaction({ event_id: eventId, emoji });
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {REACTION_EMOJIS.map((emoji) => {
        const count = state.counts[emoji] ?? 0;
        const active = state.mine.has(emoji);
        return (
          <button
            key={emoji}
            type="button"
            onClick={() => handleClick(emoji)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 ring-1 transition-colors ${
              active
                ? "bg-wrestling/20 ring-wrestling/60 text-fg"
                : "bg-bg-raised ring-border hover:ring-border-strong text-fg-muted hover:text-fg"
            }`}
            aria-pressed={active}
          >
            <span className="text-base leading-none">{emoji}</span>
            {count > 0 && <span className="text-xs font-semibold">{count}</span>}
          </button>
        );
      })}
    </div>
  );
}
