"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  MoreVertical,
  Pencil,
  Trash2,
  Pin,
  PinOff,
  Loader2,
  Lock,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import {
  deleteDashboardLink,
  toggleFeatured,
  reorderFeatured,
} from "./actions";
import EditLink from "./edit-link";

type Link = {
  id: string;
  title: string;
  url: string;
  description: string | null;
  icon_url: string | null;
  is_featured: boolean;
  is_shared: boolean;
  created_by: string;
};

export default function LinkTile({
  link,
  currentUserId,
  isAdmin,
  featuredOrder,
}: {
  link: Link;
  currentUserId: string;
  isAdmin: boolean;
  /**
   * When present and the tile is featured, it enables admin reorder
   * arrows. Shape: the ordered list of featured ids as rendered on
   * the page right now, so each tile knows its own index and the id
   * on either side of it without the parent having to pass per-tile
   * neighbours.
   */
  featuredOrder?: string[];
}) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [pending, startTransition] = useTransition();
  const canEdit = link.created_by === currentUserId || isAdmin;

  const canReorder =
    isAdmin && link.is_featured && featuredOrder && featuredOrder.length > 1;
  const myIndex = featuredOrder?.indexOf(link.id) ?? -1;
  const canMoveUp = canReorder && myIndex > 0;
  const canMoveDown = canReorder && myIndex >= 0 && myIndex < (featuredOrder!.length - 1);

  function moveBy(delta: -1 | 1) {
    if (!featuredOrder) return;
    const next = featuredOrder.slice();
    const to = myIndex + delta;
    if (to < 0 || to >= next.length) return;
    [next[myIndex], next[to]] = [next[to], next[myIndex]];
    startTransition(async () => {
      await reorderFeatured(next);
      router.refresh();
    });
  }

  // Favicon fetched from DuckDuckGo — reliable, no API key, 64px square.
  // Falls back to a monogram if the icon fails to load.
  const host = safeHost(link.url);
  const iconSrc =
    link.icon_url ||
    (host ? `https://icons.duckduckgo.com/ip3/${host}.ico` : null);

  function handleDelete() {
    if (!confirm(`Remove "${link.title}" from the dashboard?`)) return;
    startTransition(async () => {
      await deleteDashboardLink(link.id);
      router.refresh();
    });
    setMenuOpen(false);
  }

  function handleToggleFeatured() {
    startTransition(async () => {
      await toggleFeatured(link.id, !link.is_featured);
      router.refresh();
    });
    setMenuOpen(false);
  }

  return (
    <>
      <div className="relative group">
        <a
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          className={`block rounded-xl bg-[#1A1612] p-3 sm:p-4 ring-1 transition-colors hover:bg-[#201B16] ${
            link.is_featured
              ? "ring-[#F59E0B]/35 shadow-[0_8px_20px_-8px_rgba(245,158,11,0.18),0_0_0_1px_rgba(245,158,11,0.08)_inset]"
              : "ring-[#2E2820] hover:ring-[#3A332A]"
          }`}
          title={link.url}
        >
          <div className="flex items-start gap-3">
            {/* iOS-app-style rounded icon. Light background behind the
                favicon so dark logos (GitHub, DuckDuckGo, etc.) stay
                visible on the dark card. Small inset padding keeps the
                icon from running edge-to-edge of the rounded square. */}
            <div className="shrink-0 w-12 h-12 sm:w-14 sm:h-14 rounded-2xl overflow-hidden bg-white/95 ring-1 ring-border flex items-center justify-center p-1.5">
              {iconSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={iconSrc}
                  alt=""
                  className="w-full h-full object-contain"
                  loading="lazy"
                />
              ) : (
                <span className="text-sm font-semibold text-fg-muted">
                  {link.title.slice(0, 1).toUpperCase()}
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-serif text-[15px] font-semibold tracking-[-0.01em] truncate text-[#F7F3EC]">
                  {link.title}
                </span>
                {!link.is_shared && (
                  <span
                    className="inline-flex items-center gap-0.5 shrink-0 rounded-md bg-bg px-1.5 py-0.5 text-[10px] text-fg-muted ring-1 ring-border"
                    title="Only you can see this link"
                  >
                    <Lock className="w-2.5 h-2.5" /> Private
                  </span>
                )}
              </div>
              {link.description ? (
                <div className="text-xs text-fg-muted line-clamp-2 mt-0.5">
                  {link.description}
                </div>
              ) : host ? (
                <div className="text-xs text-fg-subtle truncate mt-0.5">
                  {host}
                </div>
              ) : null}
            </div>
          </div>
        </a>

        {canReorder && (
          <div className="absolute top-2 left-2 flex flex-col gap-1">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                moveBy(-1);
              }}
              disabled={!canMoveUp || pending}
              className="p-1 rounded-md bg-bg-raised/90 ring-1 ring-border text-fg-muted hover:text-fg hover:ring-border-strong disabled:opacity-40 disabled:cursor-not-allowed transition"
              aria-label="Move up in featured order"
              title="Move up"
            >
              <ChevronUp className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                moveBy(1);
              }}
              disabled={!canMoveDown || pending}
              className="p-1 rounded-md bg-bg-raised/90 ring-1 ring-border text-fg-muted hover:text-fg hover:ring-border-strong disabled:opacity-40 disabled:cursor-not-allowed transition"
              aria-label="Move down in featured order"
              title="Move down"
            >
              <ChevronDown className="w-3 h-3" />
            </button>
          </div>
        )}

        {canEdit && (
          <div className="absolute top-2 right-2">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setMenuOpen((v) => !v);
              }}
              className="p-1.5 rounded-full bg-bg-raised/90 ring-1 ring-border text-fg-muted hover:text-fg hover:ring-border-strong opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
              aria-label="Link options"
              aria-expanded={menuOpen}
              disabled={pending}
            >
              {pending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <MoreVertical className="w-3.5 h-3.5" />
              )}
            </button>
            {menuOpen && (
              <>
                {/* Click-away shield; mousedown so it fires before any
                    second click on the trigger. */}
                <div
                  className="fixed inset-0 z-10"
                  onMouseDown={() => setMenuOpen(false)}
                  aria-hidden
                />
                <div className="absolute right-0 mt-1 z-20 min-w-[11rem] rounded-lg bg-bg-raised ring-1 ring-border shadow-pop py-1 text-sm">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(true);
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-bg-hover text-left"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={handleToggleFeatured}
                      className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-bg-hover text-left"
                    >
                      {link.is_featured ? (
                        <>
                          <PinOff className="w-3.5 h-3.5" /> Unfeature
                        </>
                      ) : (
                        <>
                          <Pin className="w-3.5 h-3.5" /> Mark featured
                        </>
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleDelete}
                    className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-bg-hover text-left text-danger"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {editing && (
        <EditLink
          link={link}
          onClose={() => setEditing(false)}
        />
      )}
    </>
  );
}

function safeHost(url: string): string | null {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return null;
  }
}
