"use client";

import { useState, useTransition, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  GripVertical,
  Trash2,
  ChevronsUp,
  ChevronsDown,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  TouchSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCenter,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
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
  const [error, setError] = useState<string | null>(null);

  // Snapshot for rollback if the server rejects a reorder.
  const lastSavedRef = useRef<DraggableItem[]>(initialItems);

  // Debounce the server save so rapid taps (▼ ▼ ▼ ▼) coalesce into
  // one round-trip, not one per tap. Local state updates immediately
  // so the UI stays responsive. flushSave() is called synchronously
  // from any operation that needs the server state up-to-date
  // (remove, unmount) and whenever a drag ends, so the save isn't
  // left hanging if the user navigates away mid-debounce.
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSaveRef = useRef<DraggableItem[] | null>(null);

  function scheduleSave(nextItems: DraggableItem[], delayMs: number) {
    pendingSaveRef.current = nextItems;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      saveTimerRef.current = null;
      const toSave = pendingSaveRef.current;
      pendingSaveRef.current = null;
      if (!toSave) return;
      runSave(toSave);
    }, delayMs);
  }

  function flushSave() {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const toSave = pendingSaveRef.current;
    pendingSaveRef.current = null;
    if (toSave) runSave(toSave);
  }

  function runSave(nextItems: DraggableItem[]) {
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
      // Deliberately no router.refresh() here: the client state is
      // already authoritative for an in-progress edit, and a refresh
      // would re-fetch the whole page and briefly lock the UI.
    });
  }

  useEffect(() => {
    return () => {
      // Flush any pending save when leaving the page so edits aren't
      // dropped on navigation.
      const toSave = pendingSaveRef.current;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      if (toSave) {
        void reorderListItems({
          list_id: listId,
          item_ids: toSave.map((i) => i.id),
        });
      }
    };
    // Only on unmount — listId is stable for the life of the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // TouchSensor with a short press delay — avoids hijacking a tap on
  // the title link while still being quick to start a drag.
  // PointerSensor covers mouse + trackpad; activation distance stops
  // accidental drags when the user meant to click.
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 150, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = items.findIndex((i) => i.id === active.id);
    const to = items.findIndex((i) => i.id === over.id);
    if (from === -1 || to === -1) return;
    const next = arrayMove(items, from, to);
    setItems(next);
    // A drag is a deliberate, settled action — save immediately
    // instead of debouncing.
    scheduleSave(next, 0);
  }

  function handleJump(itemId: string, where: "top" | "bottom") {
    const from = items.findIndex((i) => i.id === itemId);
    if (from === -1) return;
    const to = where === "top" ? 0 : items.length - 1;
    if (from === to) return;
    const next = arrayMove(items, from, to);
    setItems(next);
    scheduleSave(next, 500);
  }

  function handleShift(itemId: string, direction: "up" | "down") {
    const from = items.findIndex((i) => i.id === itemId);
    if (from === -1) return;
    const to = direction === "up" ? from - 1 : from + 1;
    if (to < 0 || to >= items.length) return;
    const next = arrayMove(items, from, to);
    setItems(next);
    scheduleSave(next, 500);
  }

  function handleRemove(itemId: string, title: string) {
    if (!confirm(`Remove "${title}" from the list?`)) return;
    // Any pending reorder must land before the remove, so the two
    // don't race against each other on the server.
    flushSave();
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
      <div className="card p-8 text-center text-fg-muted text-sm">
        No picks yet. Search and add your first one below.
      </div>
    );
  }

  return (
    <>
      {error && <p className="mb-2 text-sm text-danger">{error}</p>}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={items.map((i) => i.id)}
          strategy={verticalListSortingStrategy}
        >
          <ol className="space-y-1.5 sm:space-y-2">
            {items.map((item, i) => (
              <SortableRow
                key={item.id}
                item={item}
                index={i}
                isFirst={i === 0}
                isLast={i === items.length - 1}
                removePending={pending}
                onRemove={() => handleRemove(item.id, item.title)}
                onJumpToTop={() => handleJump(item.id, "top")}
                onJumpToBottom={() => handleJump(item.id, "bottom")}
                onShiftUp={() => handleShift(item.id, "up")}
                onShiftDown={() => handleShift(item.id, "down")}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
      <p className="mt-2 text-[11px] text-fg-subtle">
        Drag a card to reorder, use the single chevrons to nudge up or down one spot, or the double chevrons to jump to the top or bottom. Trash icon removes. On mobile, the thin bar on the right side of each row is a safe place to swipe up/down to scroll.
      </p>
    </>
  );
}

function SortableRow({
  item,
  index,
  isFirst,
  isLast,
  removePending,
  onRemove,
  onJumpToTop,
  onJumpToBottom,
  onShiftUp,
  onShiftDown,
}: {
  item: DraggableItem;
  index: number;
  isFirst: boolean;
  isLast: boolean;
  removePending: boolean;
  onRemove: () => void;
  onJumpToTop: () => void;
  onJumpToBottom: () => void;
  onShiftUp: () => void;
  onShiftDown: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
    // touch-action stays on the grip button only — not the whole row —
    // so touching the row body (title, poster, trash) still lets iOS
    // scroll the page. Only the grip hijacks the touch into a drag.
  };

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={`rounded-xl sm:rounded-2xl bg-bg-raised ring-1 shadow-card p-2 sm:p-3 flex gap-2 sm:gap-3 items-center sm:items-start transition-colors
        ${isDragging ? "ring-accent/50 z-10" : "ring-border"}
      `}
    >
      {/* Grip handle is the drag target. Bigger tap area on mobile. */}
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Reorder ${item.title}`}
        className="shrink-0 self-center text-fg-subtle hover:text-fg-muted transition-colors p-2 -m-2 touch-none cursor-grab active:cursor-grabbing"
      >
        <GripVertical className="w-5 h-5" />
      </button>
      <div className="text-lg sm:text-2xl font-bold text-accent w-6 sm:w-8 shrink-0 text-center self-center tabular-nums">
        {index + 1}
      </div>
      {/* Poster — hidden on mobile editing so more rows fit on screen;
          the viewer (non-owner) still sees them. */}
      <Link
        href={`/movies/title/${item.media_type}/${item.tmdb_id}`}
        aria-label={`Open ${item.title}`}
        className="hidden sm:block shrink-0 self-start"
      >
        {item.poster_path ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`https://image.tmdb.org/t/p/w154${item.poster_path}`}
            alt=""
            className="w-16 rounded-lg ring-1 ring-border object-cover hover:ring-accent/50 transition-colors"
          />
        ) : (
          <div className="w-16 aspect-[2/3] rounded-lg bg-poster-fallback ring-1 ring-border" />
        )}
      </Link>
      <div className="min-w-0 flex-1">
        <Link
          href={`/movies/title/${item.media_type}/${item.tmdb_id}`}
          className="font-semibold hover:text-accent transition-colors text-sm sm:text-base line-clamp-1 sm:line-clamp-none"
        >
          {item.title}
        </Link>
        {/* Metadata + note hidden on mobile editing to keep rows short. */}
        <div className="hidden sm:block text-xs text-fg-muted mt-0.5">
          {item.release_year ?? ""}
          {item.release_year ? " · " : ""}
          {item.media_type === "tv" ? "TV" : "Movie"}
        </div>
        {item.note && (
          <p className="hidden sm:block mt-1 text-sm text-fg-subtle">
            {item.note}
          </p>
        )}
      </div>
      {/* Reorder controls — a 2x2 grid on the right so neither row
          gets too wide on mobile. Left column is the jump pair
          (▲▲ to top, ▼▼ to bottom); right column is nudge-by-one
          (▲ up one, ▼ down one). Nudge is the common case when the
          user is comparing adjacent picks; jump saves them from
          dragging a 39th-ranked movie all the way up to 1. Trash
          sits on the outside. Each button stays at 32×32 tap area
          via p-1.5 + negative margins. */}
      <div className="shrink-0 self-center flex items-center gap-1">
        <div className="grid grid-cols-2 grid-rows-2 gap-0.5">
          <button
            type="button"
            onClick={onJumpToTop}
            disabled={isFirst}
            aria-label={`Move ${item.title} to top`}
            title="Move to top"
            className="p-1.5 rounded text-fg-subtle hover:text-accent hover:bg-accent/10 transition-colors disabled:opacity-20 disabled:hover:text-fg-subtle disabled:hover:bg-transparent"
          >
            <ChevronsUp className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onShiftUp}
            disabled={isFirst}
            aria-label={`Move ${item.title} up one`}
            title="Move up one"
            className="p-1.5 rounded text-fg-subtle hover:text-accent hover:bg-accent/10 transition-colors disabled:opacity-20 disabled:hover:text-fg-subtle disabled:hover:bg-transparent"
          >
            <ChevronUp className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onJumpToBottom}
            disabled={isLast}
            aria-label={`Move ${item.title} to bottom`}
            title="Move to bottom"
            className="p-1.5 rounded text-fg-subtle hover:text-accent hover:bg-accent/10 transition-colors disabled:opacity-20 disabled:hover:text-fg-subtle disabled:hover:bg-transparent"
          >
            <ChevronsDown className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onShiftDown}
            disabled={isLast}
            aria-label={`Move ${item.title} down one`}
            title="Move down one"
            className="p-1.5 rounded text-fg-subtle hover:text-accent hover:bg-accent/10 transition-colors disabled:opacity-20 disabled:hover:text-fg-subtle disabled:hover:bg-transparent"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
        <button
          type="button"
          onClick={onRemove}
          disabled={removePending}
          aria-label={`Remove ${item.title}`}
          className="p-2 -m-1 rounded text-fg-subtle hover:text-danger hover:bg-danger/10 transition-colors disabled:opacity-30"
        >
          <Trash2 className="w-4 h-4" />
        </button>
        {/* Scroll handle — a visible "grab here to scroll" column
            on the far right, mobile only. The row's otherwise all
            interactive (grip left, title link middle, chevrons +
            trash right) so there's no obvious pure-scroll zone,
            and a stationary tap during a swipe has lots of ways
            to misfire. The column is non-interactive by design
            (aria-hidden, no handler) and reads as a visual
            "the whole of this strip is safe to swipe up/down on."
            min-w carves out a real touch target, and the taller
            bar gives it enough presence not to disappear against
            the card background. */}
        <div
          className="sm:hidden shrink-0 self-stretch flex items-center justify-center min-w-[24px] -mr-1 pl-1"
          aria-hidden
          title="Swipe here to scroll"
        >
          <div className="w-1.5 h-14 rounded-full bg-fg-muted/60 ring-1 ring-fg-subtle/30" />
        </div>
      </div>
    </li>
  );
}
