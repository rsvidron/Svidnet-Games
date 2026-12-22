"use client";

import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { setWrestlingEmailOptIn } from "./actions";

export default function EmailPrefs({
  initialOptIn,
}: {
  initialOptIn: boolean;
}) {
  const [optIn, setOptIn] = useState(initialOptIn);
  const [pending, startTransition] = useTransition();
  const [savedFlash, setSavedFlash] = useState(false);

  function toggle() {
    const next = !optIn;
    setOptIn(next);
    startTransition(async () => {
      const r = await setWrestlingEmailOptIn(next);
      if (r.ok) {
        setSavedFlash(true);
        setTimeout(() => setSavedFlash(false), 1500);
      } else {
        // Revert UI on failure.
        setOptIn(!next);
      }
    });
  }

  return (
    <div className="card p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">Email notifications</h2>
          <p className="text-fg-muted text-sm mt-0.5">
            Get an email when a wrestling event opens for picks.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={optIn}
          onClick={toggle}
          disabled={pending}
          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors ${
            optIn ? "bg-wrestling" : "bg-bg-raised ring-1 ring-border"
          } disabled:opacity-60`}
        >
          <span
            className={`inline-block h-5 w-5 rounded-full bg-white shadow transform transition-transform ${
              optIn ? "translate-x-5" : "translate-x-0.5"
            } mt-0.5`}
          />
        </button>
      </div>
      {savedFlash && (
        <div className="flex items-center gap-1.5 text-xs text-emerald-400">
          <Check className="w-3.5 h-3.5" />
          Saved
        </div>
      )}
    </div>
  );
}
