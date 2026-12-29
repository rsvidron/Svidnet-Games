"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { updateDashboardLink } from "./actions";

type Link = {
  id: string;
  title: string;
  url: string;
  description: string | null;
  is_shared: boolean;
};

export default function EditLink({
  link,
  onClose,
}: {
  link: Link;
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [title, setTitle] = useState(link.title);
  const [url, setUrl] = useState(link.url);
  const [description, setDescription] = useState(link.description ?? "");
  const [isShared, setIsShared] = useState(link.is_shared);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const r = await updateDashboardLink({
        id: link.id,
        title: title.trim(),
        url: url.trim(),
        description: description.trim() || null,
        is_shared: isShared,
      });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      onClose();
      router.refresh();
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm p-4 flex items-center justify-center"
      onClick={() => !pending && onClose()}
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl bg-bg-raised ring-1 ring-border shadow-pop p-5"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold tracking-tight">Edit link</h2>
          <button
            type="button"
            onClick={() => !pending && onClose()}
            className="btn-ghost p-1.5 rounded-full"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <label className="block text-xs font-medium text-fg-muted mb-1">
          Title
        </label>
        <input
          type="text"
          required
          maxLength={60}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="input w-full mb-3"
          autoFocus
        />

        <label className="block text-xs font-medium text-fg-muted mb-1">
          URL
        </label>
        <input
          type="text"
          required
          maxLength={500}
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          className="input w-full mb-3"
          inputMode="url"
        />

        <label className="block text-xs font-medium text-fg-muted mb-1">
          Description <span className="text-fg-subtle">(optional)</span>
        </label>
        <input
          type="text"
          maxLength={160}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="input w-full mb-4"
        />

        <label className="flex items-start gap-3 mb-4 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={isShared}
            onChange={(e) => setIsShared(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-accent cursor-pointer"
          />
          <span className="text-sm">
            <span className="font-medium">Share with everyone</span>
            <span className="block text-xs text-fg-muted mt-0.5">
              {isShared
                ? "Everyone signed in will see this tile."
                : "Only you will see this tile."}
            </span>
          </span>
        </label>

        {error && <div className="text-xs text-danger mb-3">{error}</div>}

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => !pending && onClose()}
            className="btn-ghost text-sm px-3 py-1.5"
            disabled={pending}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn-primary text-sm px-4 py-1.5"
            disabled={pending || !title.trim() || !url.trim()}
          >
            {pending ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}
