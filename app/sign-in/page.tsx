import { Suspense } from "react";
import SignInForm from "./form";

export default function SignInPage() {
  return (
    <main className="min-h-screen flex items-start sm:items-center justify-center p-4 pt-10 sm:p-6">
      <div className="w-full max-w-sm">
        <div className="flex justify-center mb-6">
          <span className="sr-only">Svidnet</span>
          {/* Brand logo. Invert + hue-rotate + screen flips the black
              type to white and drops the white plate against the dark
              page while keeping the orange accents. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/svidnet-logo.webp"
            alt=""
            aria-hidden
            className="h-10 w-auto select-none"
            style={{
              filter: "invert(1) hue-rotate(180deg)",
              mixBlendMode: "screen",
            }}
            draggable={false}
          />
        </div>
        <div className="card p-6 space-y-6">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">
              Welcome back
            </h1>
            <p className="text-fg-muted text-sm mt-1">
              Sign in with your Google account.
            </p>
          </div>
          <Suspense
            fallback={<div className="text-fg-muted text-sm">Loading…</div>}
          >
            <SignInForm />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
