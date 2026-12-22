"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, Check, Plus, ListPlus } from "lucide-react";
import {
  addItemToList,
  removeItemFromList,
} from "@/app/(authed)/movies/collections/actions";

type MyList = {
  id: string;
  title: string;
  is_default_watchlist: boolean;
  is_public: boolean;
  item_id_for_this_title: string | null;
};

type TitleMeta = {
  tmdb_id: string;
  media_type: "movie" | "tv";
  title: string;
  poster_path: string | null;
  release_year: string | null;
  overview: string | null;
};

export default function AddToListPicker({
  initialLists,
  titleMeta,
}: {
  initialLists: MyList[];
  titleMeta: TitleMeta;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [lists, setLists] = useState<MyList[]>(initialLists);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const detailsRef = useRef<HTMLDetailsElement>(null);

  const inCount = lists.filter((l) => l.item_id_for_this_title).length;

  function toggle(list: MyList) {
    setError(null);
    setBusyId(list.id);
    startTransition(async () => {
      try {
        if (list.item_id_for_this_title) {
          const r = await removeItemFromList(list.item_id_for_this_title);
          if (!r.ok) {
            setError(r.error);
            return;
          }
          setLists((prev) =>
            prev.map((l) =>
              l.id === list.id ? { ...l, item_id_for_this_title: null } : l
            )
          );
        } else {
          const r = await addItemToList({
            collection_id: list.id,
            ...titleMeta,
          });
          if (!r.ok) {
            setError(r.error);
            return;
          }
          // Mark as added; exact item_id will update on next router refresh.
          setLists((prev) =>
            prev.map((l) =>
              l.id === list.id
                ? { ...l, item_id_for_this_title: "optimistic" }
                : l
            )
          );
          router.refresh();
        }
      } finally {
        setBusyId(null);
      }
    });
  }

  const summary =
    inCount === 0
      ? "Add to list"
      : inCount === 1
        ? "In 1 list"
        : `In ${inCount} lists`;

  return (
    <div className="card p-3 sm:p-4 space-y-2 sm:space-y-3">
      <div className="text-xs font-medium uppercase tracking-wider text-fg-muted">
        Lists
      </div>
      <details
        ref={detailsRef}
        open={open}
        onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}
      >
        <summary className="list-none">
          <span
            className="btn-primary w-full py-1.5 sm:py-2 text-xs sm:text-sm cursor-pointer"
            aria-expanded={open}
          >
            <ListPlus className="w-4 h-4" />
            {summary}
            <ChevronDown
              className={`w-4 h-4 ml-auto transition-transform ${
                open ? "rotate-180" : ""
              }`}
            />
          </span>
        </summary>

        <div className="mt-3 space-y-1">
          {lists.length === 0 && (
            <p className="text-xs text-fg-muted py-2">
              You don&apos;t have any lists yet.
            </p>
          )}
          {lists.map((l) => {
            const isIn = !!l.item_id_for_this_title;
            const isBusy = busyId === l.id;
            return (
              <button
                key={l.id}
                type="button"
                disabled={isBusy}
                onClick={() => toggle(l)}
                className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm ring-1 transition-colors disabled:opacity-50 ${
                  isIn
                    ? "bg-accent/15 ring-accent/40 text-fg"
                    : "bg-bg ring-border text-fg-muted hover:ring-border-strong hover:text-fg"
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-4 h-4 inline-flex items-center justify-center rounded ring-1 shrink-0 ${
                      isIn
                        ? "bg-accent ring-accent text-white"
                        : "ring-border-strong"
                    }`}
                  >
                    {isIn && <Check className="w-3 h-3" />}
                  </span>
                  <span className="truncate">{l.title}</span>
                </span>
                {l.is_public && (
                  <span className="text-[9px] uppercase tracking-wider text-fg-muted shrink-0">
                    Public
                  </span>
                )}
              </button>
            );
          })}

          <Link
            href="/movies/collections/new"
            className="mt-2 w-full inline-flex items-center justify-center gap-1 rounded-lg bg-bg px-2 py-1.5 text-xs text-fg-muted ring-1 ring-border hover:text-fg hover:ring-border-strong transition-colors"
          >
            <Plus className="w-3 h-3" /> New list
          </Link>

          {error && <p className="text-xs text-danger">{error}</p>}
        </div>
      </details>
    </div>
  );
}
