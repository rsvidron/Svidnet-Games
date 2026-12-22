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
        <div className="w-20 h-20 rounded-full overflow-hidden bg-bg-muted ring-1 ring-border shrink-0">
          {shownAvatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={shownAvatar}
              alt=""
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-accent text-2xl font-semibold bg-accent/15">
              {currentDisplay.slice(0, 1).toUpperCase()}
            </div>
          )}
        </div>
        <div className="flex-1">
          <label className="block text-xs font-medium text-fg-muted mb-1.5">
            Avatar
          </label>
          <input
            ref={fileRef}
            type="file"
            name="avatar"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="block w-full text-sm text-fg-muted border-0 bg-transparent
              file:mr-3 file:rounded-md file:border-0 file:bg-accent/15
              file:px-3 file:py-1.5 file:text-accent-soft file:text-xs
              file:font-medium file:cursor-pointer
              hover:file:bg-accent/25"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              if (previewUrl) URL.revokeObjectURL(previewUrl);
              setPreviewUrl(f ? URL.createObjectURL(f) : null);
            }}
          />
          <p className="mt-1 text-xs text-fg-subtle">
            JPEG, PNG, WebP, or GIF · up to 5 MB
          </p>
        </div>
      </div>

      <div>
        <label
          htmlFor="display_name"
          className="block text-xs font-medium text-fg-muted mb-1.5"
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
          className="w-full rounded-lg px-3 py-2"
        />
        <p className="mt-1 text-xs text-fg-subtle">
          This is what others see on leaderboards, picks, and comments.
        </p>
      </div>

      <div>
        <label className="block text-xs font-medium text-fg-muted mb-1.5">
          Email
        </label>
        <div className="text-sm text-fg-muted">{email}</div>
      </div>

      {state.error && (
        <div className="rounded-lg bg-danger/10 ring-1 ring-danger/40 px-3 py-2 text-sm">
          {state.error}
        </div>
      )}
      {state.ok && (
        <div className="rounded-lg bg-success/10 ring-1 ring-success/40 px-3 py-2 text-sm">
          Saved.
        </div>
      )}

      <button
        type="submit"
        disabled={pending}
        className="btn-primary w-full sm:w-auto py-3 sm:py-2"
      >
        {pending ? "Saving..." : "Save profile"}
      </button>
    </form>
  );
}
