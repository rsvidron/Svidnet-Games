"use client";

import { useState, useTransition } from "react";
import { Shield, Film, SlidersHorizontal } from "lucide-react";
import { updateUserPermissions } from "./actions";

export type UserRowData = {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  role: "admin" | "member";
  can_request_plex: boolean;
  can_manual_search: boolean;
  email: string;
  last_sign_in_at: string | null;
};

export default function UserRow({
  row,
  isMe,
  isLastAdmin,
}: {
  row: UserRowData;
  isMe: boolean;
  isLastAdmin: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState(row);
  const [error, setError] = useState<string | null>(null);

  function apply(patch: Partial<Omit<UserRowData, "id" | "email" | "last_sign_in_at" | "avatar_url" | "display_name">>) {
    setError(null);
    const next = { ...state, ...patch };
    const prev = state;
    setState(next); // optimistic
    startTransition(async () => {
      const r = await updateUserPermissions({ user_id: row.id, ...patch });
      if (!r.ok) {
        setState(prev);
        setError(r.error);
      }
    });
  }

  const name = state.display_name || row.email || "Someone";

  return (
    <div className="card p-4 flex flex-wrap items-center gap-4">
      {state.avatar_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={state.avatar_url}
          alt=""
          className="w-10 h-10 rounded-full object-cover ring-1 ring-border shrink-0"
        />
      ) : (
        <div className="w-10 h-10 rounded-full bg-accent/15 ring-1 ring-border shrink-0 flex items-center justify-center text-accent text-sm font-semibold">
          {name.slice(0, 1).toUpperCase()}
        </div>
      )}

      <div className="min-w-0 flex-1">
        <div className="font-semibold truncate flex items-center gap-2">
          {name}
          {isMe && (
            <span className="text-[9px] uppercase tracking-wider text-accent-soft font-semibold">
              You
            </span>
          )}
        </div>
        {row.email && (
          <div className="text-xs text-fg-muted truncate">{row.email}</div>
        )}
        {row.last_sign_in_at && (
          <div className="text-[10px] text-fg-subtle mt-0.5">
            Last sign-in {new Date(row.last_sign_in_at).toLocaleDateString()}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <Toggle
          label="Admin"
          icon={<Shield className="w-3.5 h-3.5" />}
          value={state.role === "admin"}
          disabled={pending || (isMe && isLastAdmin && state.role === "admin")}
          title={
            isMe && isLastAdmin && state.role === "admin"
              ? "You're the last admin."
              : undefined
          }
          onChange={(v) => apply({ role: v ? "admin" : "member" })}
          activeClass="bg-wrestling/20 ring-wrestling/60 text-fg"
        />
        <Toggle
          label="Request"
          icon={<Film className="w-3.5 h-3.5" />}
          value={state.can_request_plex}
          disabled={pending}
          onChange={(v) => apply({ can_request_plex: v })}
          activeClass="bg-accent/15 ring-accent/60 text-accent-soft"
        />
        <Toggle
          label="Pick release"
          icon={<SlidersHorizontal className="w-3.5 h-3.5" />}
          value={state.can_manual_search}
          disabled={pending}
          onChange={(v) => apply({ can_manual_search: v })}
          activeClass="bg-gold/20 ring-gold/50 text-gold"
        />
      </div>

      {error && (
        <div className="basis-full text-xs text-danger">{error}</div>
      )}
    </div>
  );
}

function Toggle({
  label,
  icon,
  value,
  disabled,
  title,
  onChange,
  activeClass,
}: {
  label: string;
  icon: React.ReactNode;
  value: boolean;
  disabled?: boolean;
  title?: string;
  onChange: (v: boolean) => void;
  activeClass: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!value)}
      disabled={disabled}
      title={title}
      aria-pressed={value}
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs ring-1 font-medium transition-colors disabled:opacity-50 ${
        value
          ? activeClass
          : "bg-bg-muted ring-border text-fg-muted hover:ring-border-strong hover:text-fg"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}
