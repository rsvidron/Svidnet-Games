"use client";

import { useState } from "react";
import {
  BookmarkPlus,
  ListPlus,
  CalendarCheck,
  ChevronDown,
} from "lucide-react";

type TabKey = "library" | "list" | "watched";

/**
 * Collapses the three title-page action cards (Your library,
 * Add to list, Log a watch) into a 3-button tab row on mobile.
 * Tapping a tab expands that card beneath; tapping an open tab
 * closes it again. Desktop ignores all this and just renders the
 * three cards stacked, so there is no layout change above sm.
 *
 * Every child is always mounted (just visibility-toggled on mobile)
 * so client state inside — like TitleReview's rating draft — is
 * preserved as the user flips between tabs.
 */
export default function ActionTabs({
  library,
  list,
  watched,
}: {
  library: React.ReactNode;
  list: React.ReactNode;
  watched: React.ReactNode;
}) {
  const [open, setOpen] = useState<TabKey | null>(null);

  const toggle = (k: TabKey) => setOpen((prev) => (prev === k ? null : k));

  return (
    <>
      {/* Mobile tab row — three equal tiles, no card body until a tap. */}
      <div className="grid grid-cols-3 gap-2 sm:hidden">
        <TabButton
          label="Watchlist"
          icon={<BookmarkPlus className="w-4 h-4" />}
          active={open === "library"}
          onClick={() => toggle("library")}
        />
        <TabButton
          label="Lists"
          icon={<ListPlus className="w-4 h-4" />}
          active={open === "list"}
          onClick={() => toggle("list")}
        />
        <TabButton
          label="Watched"
          icon={<CalendarCheck className="w-4 h-4" />}
          active={open === "watched"}
          onClick={() => toggle("watched")}
        />
      </div>

      {/* Panels. Each is unconditionally mounted so its children keep
          their state. Mobile shows only the open one; desktop shows
          them all stacked as before. */}
      <div
        className={
          open === "library"
            ? "block sm:block"
            : "hidden sm:block"
        }
      >
        {library}
      </div>
      <div
        className={
          open === "list"
            ? "block sm:block"
            : "hidden sm:block"
        }
      >
        {list}
      </div>
      <div
        className={
          open === "watched"
            ? "block sm:block"
            : "hidden sm:block"
        }
      >
        {watched}
      </div>
    </>
  );
}

function TabButton({
  label,
  icon,
  active,
  onClick,
}: {
  label: string;
  icon: React.ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`card p-2.5 flex flex-col items-center justify-center gap-1 transition-colors ${
        active
          ? "ring-accent/60 bg-accent/10"
          : "hover:bg-bg-hover"
      }`}
    >
      <span className={active ? "text-accent" : "text-fg-muted"}>{icon}</span>
      <span className="text-xs font-medium">{label}</span>
      <ChevronDown
        className={`w-3 h-3 text-fg-muted transition-transform ${
          active ? "rotate-180" : ""
        }`}
      />
    </button>
  );
}
