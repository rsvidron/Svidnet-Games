"use client";

import { useActionState, useRef, useState } from "react";
import { updateProfile, type UpdateProfileState } from "./actions";

const initialState: UpdateProfileState = { ok: false };

export default function ProfileForm({
  initialDisplayName,
  initialAvatarUrl,
  email,
}: {
  initialDisplayName: string;
  initialAvatarUrl: string | null;
  email: string;
}) {
  const [state, action, pending] = useActionState(updateProfile, initialState);
  const fileRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const currentDisplay = state.ok
    ? (state.savedDisplayName ?? initialDisplayName)
    : initialDisplayName;
  const currentAvatar = state.ok
    ? (state.savedAvatarUrl ?? initialAvatarUrl)
    : initialAvatarUrl;

  const shownAvatar = previewUrl ?? currentAvatar;

  return (
    <form action={action} className="space-y-6">
      <div className="flex items-center gap-4">
        <div className="w-20 h-20 rounded-full overflow-hidden bg-bg ring-1 ring-white/10 shrink-0">
          {shownAvatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={shownAvatar}
              alt=""
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-fg-muted text-2xl">
              {currentDisplay.slice(0, 1).toUpperCase()}
            </div>
          )}
        </div>
        <div className="flex-1">
          <label className="block text-[10px] uppercase tracking-wider text-fg-muted mb-1">
            Avatar
          </label>
          <input
            ref={fileRef}
            type="file"
            name="avatar"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="block w-full text-sm text-fg-muted
              file:mr-3 file:rounded-md file:border-0 file:bg-wrestling/15
              file:px-3 file:py-1.5 file:text-fg file:text-xs
              file:uppercase file:tracking-wider file:cursor-pointer
              hover:file:bg-wrestling/25"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              if (previewUrl) URL.revokeObjectURL(previewUrl);
              setPreviewUrl(f ? URL.createObjectURL(f) : null);
            }}
          />
          <p className="mt-1 text-xs text-fg-muted">
            JPEG, PNG, WebP, or GIF · up to 5 MB
          </p>
        </div>
      </div>

      <div>
        <label
          htmlFor="display_name"
          className="block text-[10px] uppercase tracking-wider text-fg-muted mb-1"
        >
          Display name
        </label>
        <input
          id="display_name"
          name="display_name"
          type="text"
          required
          minLength={2}
          maxLength={40}
          defaultValue={currentDisplay}
          className="w-full rounded-md bg-bg-raised px-3 py-2 ring-1 ring-white/10 focus:ring-wrestling focus:outline-none"
        />
        <p className="mt-1 text-xs text-fg-muted">
          This is what others see on leaderboards, picks, and comments.
        </p>
      </div>

      <div>
        <label className="block text-[10px] uppercase tracking-wider text-fg-muted mb-1">
          Email
        </label>
        <div className="text-sm text-fg-muted">{email}</div>
      </div>

      {state.error && (
        <div className="rounded-md bg-wrestling/10 ring-1 ring-wrestling/40 px-3 py-2 text-sm text-fg">
          {state.error}
        </div>
      )}
      {state.ok && (
        <div className="rounded-md bg-gold/10 ring-1 ring-gold/40 px-3 py-2 text-sm text-fg">
          Saved.
        </div>
      )}

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-wrestling px-4 py-2 text-sm font-semibold uppercase tracking-wider text-white hover:bg-wrestling/80 disabled:opacity-50"
      >
        {pending ? "Saving..." : "Save profile"}
      </button>
    </form>
  );
}
