"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function SignInForm() {
  const params = useSearchParams();
  const next = params.get("next") ?? "/wrestling";
  const errorFromQuery = params.get("error");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(errorFromQuery);

  async function signInWithGoogle() {
    setLoading(true);
    setError(null);
    const supabase = createClient();
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });
    if (error) {
      setError(error.message);
      setLoading(false);
    }
    // On success the browser navigates to Google; nothing else to do here.
  }

  return (
    <div className="space-y-3">
      <button
        onClick={signInWithGoogle}
        disabled={loading}
        className="w-full inline-flex items-center justify-center gap-3 rounded-xl bg-white py-4 text-base font-medium text-gray-900 hover:bg-gray-100 disabled:opacity-50 transition-colors touch-manipulation select-none"
      >
        <GoogleIcon className="w-6 h-6" />
        {loading ? "Redirecting…" : "Continue with Google"}
      </button>
      {error && (
        <p className="text-danger text-sm rounded-lg bg-danger/10 ring-1 ring-danger/30 px-3 py-2">
          {friendly(error)}
        </p>
      )}
      <p className="text-xs text-fg-subtle pt-1 leading-relaxed">
        Only invited Google accounts can sign in. If you weren&apos;t invited,
        reach out and we&apos;ll add you.
      </p>
    </div>
  );
}

function friendly(msg: string): string {
  if (msg === "signup_not_allowed" || msg.includes("not invited")) {
    return "That Google account isn't on the invite list yet.";
  }
  if (msg === "missing_code") return "Sign-in didn't complete. Please try again.";
  if (msg === "invalid") return "That sign-in attempt expired. Please try again.";
  return msg;
}

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      className={className}
      aria-hidden="true"
    >
      <path
        fill="#FFC107"
        d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"
      />
      <path
        fill="#FF3D00"
        d="m6.306 14.691 6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.611 20.083 43.595 20H24v8h11.303a12.04 12.04 0 0 1-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"
      />
    </svg>
  );
}
