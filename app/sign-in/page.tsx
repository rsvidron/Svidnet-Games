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
        <div className="space-y-6 rounded-2xl border border-[#2E2820] bg-[#1A1612] p-7">
          <div>
            <div className="mb-3 flex items-center gap-3">
              <span className="font-serif text-xs tracking-[0.06em] text-[#807867]">
                No. 001
              </span>
              <span className="h-px w-10 bg-[#3A332A]" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#807867]">
                Members only
              </span>
            </div>
            <h1 className="font-serif text-3xl font-medium leading-[1.02] tracking-[-0.02em] text-[#F7F3EC]">
              Welcome{" "}
              <em className="not-italic font-serif italic text-[#F59E0B]">back.</em>
            </h1>
            <p className="mt-2 font-serif text-sm italic text-[#B8AFA0]">
              Sign in with your Google account to continue.
            </p>
          </div>
          <Suspense
            fallback={
              <div className="text-sm text-[#B8AFA0]">Loading…</div>
            }
          >
            <SignInForm />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
