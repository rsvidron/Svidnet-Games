import { Suspense } from "react";
import SignInForm from "./form";

export default function SignInPage() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        <h1 className="text-3xl font-bold mb-2">Sign in</h1>
        <p className="text-fg-muted mb-8">
          We&apos;ll email you a sign-in link. No password.
        </p>
        <Suspense fallback={<div className="text-fg-muted">Loading…</div>}>
          <SignInForm />
        </Suspense>
      </div>
    </main>
  );
}
