"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { seedMcuPhases, type SeedResult } from "./actions";

export default function SeedMcuPhasesPage() {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<SeedResult | null>(null);

  function handleClick() {
    setResult(null);
    startTransition(async () => {
      const r = await seedMcuPhases();
      setResult(r);
    });
  }

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <Link
        href="/admin/collections"
        className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg"
      >
        <ChevronLeft className="w-4 h-4" />
        Collections
      </Link>

      <header>
        <h1 className="text-2xl font-semibold tracking-tight">
          Seed: MCU Phase collections
        </h1>
        <p className="text-fg-muted mt-1 text-sm">
          Creates six collections — Marvel Cinematic Universe Phase 1 through
          Phase 6 — each with that phase&apos;s theatrical releases in order.
          Safe to run once; running again will create duplicates.
        </p>
      </header>

      <button
        type="button"
        onClick={handleClick}
        disabled={pending || (result?.ok ?? false)}
        className="btn-primary"
      >
        {pending
          ? "Seeding…"
          : result?.ok
            ? "Done"
            : "Create phase collections"}
      </button>

      {result && !result.ok && (
        <div className="rounded-lg bg-danger/10 ring-1 ring-danger/30 px-3 py-2 text-sm text-danger">
          {result.error}
        </div>
      )}

      {result?.ok && (
        <ul className="card divide-y divide-border overflow-hidden">
          {result.created.map((c) => (
            <li key={c.id} className="px-4 py-3 text-sm flex items-center justify-between gap-3">
              <span className="font-medium truncate">{c.title}</span>
              <span className="text-xs text-fg-muted shrink-0">
                {c.count} titles ·{" "}
                <Link
                  href={`/admin/collections/${c.id}`}
                  className="text-accent hover:underline"
                >
                  open
                </Link>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
