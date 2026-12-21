"use client";

import { useState, useTransition } from "react";
import { Send, Trash2 } from "lucide-react";
import { postComment, deleteComment } from "./actions";

export type Comment = {
  id: string;
  user_id: string;
  body: string;
  created_at: string;
  display_name: string;
  avatar_url: string | null;
};

export default function Comments({
  eventId,
  comments,
  currentUserId,
  canModerate,
}: {
  eventId: string;
  comments: Comment[];
  currentUserId: string | null;
  canModerate: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const value = body.trim();
    if (!value) return;

    startTransition(async () => {
      const r = await postComment({ event_id: eventId, body: value });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setBody("");
    });
  }

  function handleDelete(commentId: string) {
    if (!confirm("Delete this comment?")) return;
    startTransition(async () => {
      await deleteComment(commentId);
    });
  }

  return (
    <section>
      <h2 className="text-display text-xs tracking-poster text-fg-muted mb-4 before:content-[''] before:inline-block before:w-6 before:h-[2px] before:bg-wrestling before:mr-3 before:align-middle">
        Talk
      </h2>

      {currentUserId && (
        <form onSubmit={handleSubmit} className="mb-5">
          <div className="rounded-xl bg-bg-raised ring-1 ring-white/5 focus-within:ring-wrestling/60 transition">
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="What's your take?"
              rows={2}
              maxLength={1000}
              className="w-full bg-transparent px-4 py-3 focus:outline-none resize-none placeholder:text-fg-muted/50"
            />
            <div className="flex items-center justify-between gap-3 px-4 py-2 border-t border-white/5">
              <span className="text-xs text-fg-muted">
                {error ? (
                  <span className="text-wrestling">{error}</span>
                ) : (
                  `${body.length} / 1000`
                )}
              </span>
              <button
                type="submit"
                disabled={pending || body.trim().length === 0}
                className="inline-flex items-center gap-1 rounded-sm bg-wrestling px-3 py-1.5 text-xs text-display tracking-poster text-white hover:bg-wrestling-ink disabled:opacity-50 transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                Post
              </button>
            </div>
          </div>
        </form>
      )}

      {comments.length === 0 ? (
        <p className="text-fg-muted text-sm">
          No comments yet. Be first with a take.
        </p>
      ) : (
        <ul className="space-y-3">
          {comments.map((c) => {
            const mine = currentUserId === c.user_id;
            return (
              <li
                key={c.id}
                className="rounded-xl bg-bg-raised p-4 ring-1 ring-white/5"
              >
                <div className="flex items-start gap-3">
                  {c.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={c.avatar_url}
                      alt=""
                      className="w-8 h-8 rounded-full ring-1 ring-white/10 object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-bg ring-1 ring-white/10 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-fg-muted">
                      <span className="font-semibold text-fg">
                        {c.display_name}
                      </span>
                      <span>·</span>
                      <time dateTime={c.created_at}>
                        {formatTime(c.created_at)}
                      </time>
                      {(mine || canModerate) && (
                        <button
                          type="button"
                          onClick={() => handleDelete(c.id)}
                          className="ml-auto text-fg-muted hover:text-wrestling"
                          aria-label="Delete comment"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="mt-1 whitespace-pre-wrap break-words">
                      {c.body}
                    </p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  const diffMs = Date.now() - d.getTime();
  const diffMin = Math.round(diffMs / 60000);
  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffH = Math.round(diffMin / 60);
  if (diffH < 24) return `${diffH}h ago`;
  const diffD = Math.round(diffH / 24);
  if (diffD < 7) return `${diffD}d ago`;
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}
