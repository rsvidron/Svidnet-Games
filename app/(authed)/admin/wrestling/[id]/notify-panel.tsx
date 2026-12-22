"use client";

import { useState, useTransition } from "react";
import { Mail, Check, AlertCircle } from "lucide-react";
import { notifyEventReady, type NotifyResult } from "./actions";

export default function NotifyPanel({
  eventId,
  notifiedAtIso,
}: {
  eventId: string;
  notifiedAtIso: string | null;
}) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<NotifyResult | null>(null);
  // Resend path is opt-in behind a second click so a stray click can't
  // double-send the whole group.
  const [resendConfirm, setResendConfirm] = useState(false);
  const sent = !!notifiedAtIso;

  function handleClick() {
    if (sent && !resendConfirm) {
      setResendConfirm(true);
      return;
    }
    startTransition(async () => {
      const r = await notifyEventReady(eventId, { resend: sent });
      setResult(r);
      setResendConfirm(false);
    });
  }

  const label = sent
    ? resendConfirm
      ? "Confirm resend"
      : "Resend email"
    : "Email subscribers";

  return (
    <div className="card p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">Email subscribers</h2>
          <p className="text-fg-muted text-sm mt-0.5">
            {sent
              ? `Sent ${formatDate(notifiedAtIso)}. Resending skips anyone who already got a successful delivery.`
              : "Email everyone with wrestling notifications on. The address they signed in with."}
          </p>
        </div>
        <button
          type="button"
          onClick={handleClick}
          disabled={pending}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors shrink-0 ${
            sent && !resendConfirm
              ? "bg-bg-raised ring-1 ring-border text-fg-muted hover:text-fg"
              : "bg-wrestling text-white hover:bg-wrestling-ink"
          } disabled:opacity-60`}
        >
          <Mail className="w-4 h-4" />
          {pending ? "Sending…" : label}
        </button>
      </div>
      {result && !result.ok && (
        <div className="flex items-start gap-2 text-sm text-red-400">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{result.error}</span>
        </div>
      )}
      {result && result.ok && (
        <div className="flex items-start gap-2 text-sm text-emerald-400">
          <Check className="w-4 h-4 mt-0.5 shrink-0" />
          <span>
            {result.sent} sent
            {result.failed > 0 ? ` · ${result.failed} failed` : ""}
            {result.skipped > 0 ? ` · ${result.skipped} skipped` : ""}
          </span>
        </div>
      )}
    </div>
  );
}

function formatDate(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
