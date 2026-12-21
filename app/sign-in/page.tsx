import { Suspense } from "react";
import SignInForm from "./form";

export default function SignInPage() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="text-2xl font-semibold tracking-tight">
            Svid<span className="text-accent">net</span>
          </div>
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
