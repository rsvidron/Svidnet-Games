"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { removeItemFromList } from "@/app/(authed)/movies/collections/actions";

export default function RemoveItemButton({
  itemId,
  title,
}: {
  itemId: string;
  title: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      aria-label={`Remove ${title}`}
      disabled={pending}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!confirm(`Remove "${title}" from this list?`)) return;
        startTransition(async () => {
          await removeItemFromList(itemId);
          router.refresh();
        });
      }}
      className="w-6 h-6 inline-flex items-center justify-center rounded-full bg-bg/90 ring-1 ring-border text-fg-muted hover:text-danger hover:ring-danger/50 backdrop-blur transition-colors disabled:opacity-50"
    >
      <X className="w-3.5 h-3.5" />
    </button>
  );
}
