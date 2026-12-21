"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function SignInForm() {
  const params = useSearchParams();
  const next = params.get("next") ?? "/wrestling";
  const errorFromQuery = params.get("error");

  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(errorFromQuery);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setError(null);

    const supabase = createClient();
    const redirectTo = `${window.location.origin}/auth/confirm?next=${encodeURIComponent(next)}`;
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: redirectTo },
    });

    setSending(false);
    if (error) {
      setError(error.message);
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <div className="rounded-xl bg-bg-raised p-6 ring-1 ring-white/5">
        <p className="font-semibold">Check your email.</p>
        <p className="text-fg-muted text-sm mt-1">
          We sent a sign-in link to <strong>{email}</strong>. Click it to come back.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <label className="block">
        <span className="text-sm text-fg-muted">Email</span>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoFocus
          className="mt-1 w-full rounded-lg bg-bg-raised px-3 py-2 ring-1 ring-white/10 focus:outline-none focus:ring-2 focus:ring-brand"
          placeholder="you@example.com"
        />
      </label>
      <button
        type="submit"
        disabled={sending}
        className="w-full rounded-lg bg-brand py-2 font-semibold text-white hover:bg-brand-strong disabled:opacity-50 transition-colors"
      >
        {sending ? "Sending…" : "Send sign-in link"}
      </button>
      {error && (
        <p className="text-wrestling text-sm">
          {error === "invalid"
            ? "That link expired or was already used."
            : error}
        </p>
      )}
      <p className="text-xs text-fg-muted pt-2">
        Only invited emails can sign in. If you weren&apos;t invited, reach out and we&apos;ll add you.
      </p>
    </form>
  );
}
