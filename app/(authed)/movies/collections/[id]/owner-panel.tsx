"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Globe, Lock, Link2, Pencil, Trash2, Check, X } from "lucide-react";
import {
  updateList,
  deleteList,
} from "@/app/(authed)/movies/collections/actions";

export default function OwnerPanel({
  collectionId,
  initialTitle,
  initialDescription,
  initialIsPublic,
  isDefaultWatchlist,
}: {
  collectionId: string;
  initialTitle: string;
  initialDescription: string | null;
  initialIsPublic: boolean;
  isDefaultWatchlist: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription ?? "");
  const [isPublic, setIsPublic] = useState(initialIsPublic);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/movies/collections/${collectionId}`
      : "";

  function save() {
    setError(null);
    const fd = new FormData();
    fd.set("id", collectionId);
    fd.set("title", title);
    fd.set("description", description);
    if (isPublic) fd.set("is_public", "on");
    startTransition(async () => {
      try {
        await updateList(fd);
        setEditing(false);
        router.refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Save failed.");
      }
    });
  }

  function remove() {
    if (
      !confirm(
        "Delete this list? Titles in it won't be deleted — just the list itself."
      )
    )
      return;
    startTransition(async () => {
      const r = await deleteList(collectionId);
      if (!r.ok) {
        setError(r.error);
        return;
      }
      router.push("/movies");
      router.refresh();
    });
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  }

  return (
    <section className="card p-4">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="text-xs font-medium uppercase tracking-wider text-fg-muted">
          Owner controls
        </div>
        {!editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="inline-flex items-center gap-1 text-xs text-fg-muted hover:text-fg"
          >
            <Pencil className="w-3 h-3" /> Edit
          </button>
        )}
      </div>

      {editing ? (
        <div className="space-y-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={80}
            className="w-full rounded-lg px-3 py-2 text-sm"
            placeholder="List title"
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={500}
            rows={2}
            className="w-full rounded-lg px-3 py-2 text-sm resize-none"
            placeholder="Description (optional)"
          />
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="w-4 h-4 accent-accent"
            />
            <span className="text-fg-muted">
              Public <span className="opacity-60">(anyone with the link can view)</span>
            </span>
          </label>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={save}
              disabled={pending}
              className="btn-primary text-xs px-3 py-1.5"
            >
              <Check className="w-3 h-3" /> Save
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setTitle(initialTitle);
                setDescription(initialDescription ?? "");
                setIsPublic(initialIsPublic);
                setError(null);
              }}
              className="btn-ghost text-xs px-2 py-1.5"
            >
              <X className="w-3 h-3" /> Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="chip">
            {initialIsPublic ? (
              <><Globe className="w-3 h-3" /> Public</>
            ) : (
              <><Lock className="w-3 h-3" /> Private</>
            )}
          </span>
          {initialIsPublic && (
            <button
              type="button"
              onClick={copyLink}
              className="btn-secondary text-xs px-2.5 py-1"
            >
              <Link2 className="w-3 h-3" />
              {copied ? "Copied!" : "Copy share link"}
            </button>
          )}
          {!isDefaultWatchlist && (
            <button
              type="button"
              onClick={remove}
              disabled={pending}
              className="inline-flex items-center gap-1 text-xs text-danger hover:bg-danger/10 px-2 py-1 rounded transition-colors ml-auto"
            >
              <Trash2 className="w-3 h-3" /> Delete list
            </button>
          )}
        </div>
      )}

      {error && (
        <p className="mt-2 text-xs text-danger">{error}</p>
      )}
    </section>
  );
}
