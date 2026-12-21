"use client";

import { useState, useTransition, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GripVertical, Trash2 } from "lucide-react";
import { reorderListItems, removeItem } from "./actions";

export type DraggableItem = {
  id: string;
  tmdb_id: string;
  media_type: "movie" | "tv";
  title: string;
  poster_path: string | null;
  release_year: string | null;
  note: string | null;
};

export default function DraggableItems({
  listId,
  initialItems,
}: {
  listId: string;
  initialItems: DraggableItem[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [items, setItems] = useState<DraggableItem[]>(initialItems);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Keep a snapshot so we can roll back if the server rejects a reorder.
  const lastSavedRef = useRef<DraggableItem[]>(initialItems);

  function handleDragStart(i: number, e: React.DragEvent) {
    setDragIndex(i);
    e.dataTransfer.effectAllowed = "move";
    // Firefox needs any dataTransfer data to fire the drop event.
    e.dataTransfer.setData("text/plain", items[i].id);
  }

  function handleDragOver(i: number, e: React.DragEvent) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragIndex !== null && i !== overIndex) setOverIndex(i);
  }

  function handleDragLeave() {
    setOverIndex(null);
  }

  function handleDrop(target: number, e: React.DragEvent) {
    e.preventDefault();
    const from = dragIndex;
    setDragIndex(null);
    setOverIndex(null);
    if (from === null || from === target) return;

    const next = items.slice();
    const [moved] = next.splice(from, 1);
    next.splice(target, 0, moved);
    setItems(next);
    commitReorder(next);
  }

  function handleDragEnd() {
    setDragIndex(null);
    setOverIndex(null);
  }

  function commitReorder(nextItems: DraggableItem[]) {
    setError(null);
    startTransition(async () => {
      const r = await reorderListItems({
        list_id: listId,
        item_ids: nextItems.map((i) => i.id),
      });
      if (!r.ok) {
        setItems(lastSavedRef.current);
        setError(r.error);
        return;
      }
      lastSavedRef.current = nextItems;
      router.refresh();
    });
  }

  function handleRemove(itemId: string, title: string) {
    if (!confirm(`Remove "${title}" from the list?`)) return;
    const next = items.filter((i) => i.id !== itemId);
    setItems(next);
    setError(null);
    startTransition(async () => {
      const r = await removeItem(itemId);
      if (!r.ok) {
        setItems(lastSavedRef.current);
        setError(r.error);
        return;
      }
      lastSavedRef.current = next;
      router.refresh();
    });
  }

  if (items.length === 0) {
    return (
      <div className="rounded-xl bg-bg-raised p-8 ring-1 ring-white/5 text-center text-fg-muted text-sm">
        No picks yet. Search and add your first one below.
      </div>
    );
  }

  return (
    <>
      {error && (
        <p className="mb-2 text-sm text-wrestling">{error}</p>
      )}
      <ol className="space-y-2">
        {items.map((item, i) => {
          const isDragging = dragIndex === i;
          const isOver = overIndex === i && dragIndex !== null && dragIndex !== i;
          return (
            <li
              key={item.id}
              draggable
              onDragStart={(e) => handleDragStart(i, e)}
              onDragOver={(e) => handleDragOver(i, e)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(i, e)}
              onDragEnd={handleDragEnd}
              className={`rounded-xl bg-bg-raised ring-1 p-3 flex gap-3 items-start transition
                ${isDragging ? "opacity-40 ring-movie/50" : "ring-white/5"}
                ${isOver ? "ring-2 ring-movie bg-movie/5" : ""}
                ${pending ? "cursor-wait" : "cursor-grab active:cursor-grabbing"}
              `}
            >
              <div
                className="shrink-0 self-center text-fg-muted/50 hover:text-fg-muted"
                aria-hidden="true"
              >
                <GripVertical className="w-4 h-4" />
              </div>
              <div className="text-display text-3xl text-movie w-8 shrink-0 text-center self-center tabular-nums">
                {i + 1}
              </div>
              <Link
                href={`/movies/title/${item.media_type}/${item.tmdb_id}`}
                aria-label={`Open ${item.title}`}
                className="shrink-0 self-start"
                // Don't trigger navigation while dragging.
                draggable={false}
                onDragStart={(e) => e.preventDefault()}
              >
                {item.poster_path ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`https://image.tmdb.org/t/p/w154${item.poster_path}`}
                    alt=""
                    draggable={false}
                    className="w-16 rounded-md ring-1 ring-white/10 object-cover hover:ring-movie/50 transition"
                  />
                ) : (
                  <div className="w-16 aspect-[2/3] rounded-md bg-bg ring-1 ring-white/10" />
                )}
              </Link>
              <div className="min-w-0 flex-1">
                <Link
                  href={`/movies/title/${item.media_type}/${item.tmdb_id}`}
                  className="font-semibold hover:text-movie"
                  draggable={false}
                >
                  {item.title}
                </Link>
                <div className="text-xs text-fg-muted mt-0.5">
                  {item.release_year ?? ""}
                  {item.release_year ? " · " : ""}
                  {item.media_type === "tv" ? "TV" : "Movie"}
                </div>
                {item.note && (
                  <p className="mt-1 text-sm text-fg-muted/80">{item.note}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => handleRemove(item.id, item.title)}
                disabled={pending}
                aria-label={`Remove ${item.title}`}
                className="shrink-0 self-start p-1 rounded text-fg-muted/50 hover:text-wrestling hover:bg-wrestling/10 disabled:opacity-30"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </li>
          );
        })}
      </ol>
      <p className="mt-2 text-[11px] text-fg-muted/70">
        Drag a card to reorder. Trash icon removes.
      </p>
    </>
  );
}
