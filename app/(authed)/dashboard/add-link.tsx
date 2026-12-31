"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { createDashboardLink } from "./actions";

export default function AddLink() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [isShared, setIsShared] = useState(true);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const r = await createDashboardLink({
        title: title.trim(),
        url: url.trim(),
        description: description.trim() || null,
        is_shared: isShared,
      });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setTitle("");
      setUrl("");
      setDescription("");
      setIsShared(true);
      setOpen(false);
      // revalidatePath invalidates the server cache, but the client
      // navigation tree still shows the stale render — refresh so the
      // new tile appears in place.
      router.refresh();
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-full border border-[#3A332A] bg-transparent px-3.5 py-1.5 text-xs font-medium text-[#F2EDE3] transition-colors hover:border-[#4A4238] hover:bg-[#1A1612]"
      >
        <Plus className="w-3.5 h-3.5" /> Add link
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm p-4 flex items-center justify-center"
          onClick={() => !pending && setOpen(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSubmit}
            className="w-full max-w-md rounded-2xl bg-bg-raised ring-1 ring-border shadow-pop p-5"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold tracking-tight">
                Add a link
              </h2>
              <button
                type="button"
                onClick={() => !pending && setOpen(false)}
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
              placeholder="Overseerr"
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
              placeholder="overseerr.example.com"
              className="input w-full mb-3"
              inputMode="url"
              autoComplete="url"
            />

            <label className="block text-xs font-medium text-fg-muted mb-1">
              Description <span className="text-fg-subtle">(optional)</span>
            </label>
            <input
              type="text"
              maxLength={160}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Request movies & TV"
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

            {error && (
              <div className="text-xs text-danger mb-3">{error}</div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => !pending && setOpen(false)}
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
                {pending ? "Adding…" : "Add"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
