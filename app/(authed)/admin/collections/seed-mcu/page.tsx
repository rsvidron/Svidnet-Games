"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { seedMcuCollection } from "./actions";

export default function SeedMcuPage() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleClick() {
    setError(null);
    startTransition(async () => {
      const r = await seedMcuCollection();
      if (!r.ok) setError(r.error);
      // Success: the action redirects to /admin/collections/<id>.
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
          Seed: Marvel Cinematic Universe
        </h1>
        <p className="text-fg-muted mt-1 text-sm">
          Creates the MCU collection with all 39 theatrical releases in order,
          from Iron Man (2008) through Avengers: Doomsday (2026). Safe to run
          once; running again will create a duplicate collection.
        </p>
      </header>

      <button
        type="button"
        onClick={handleClick}
        disabled={pending}
        className="btn-primary"
      >
        {pending ? "Seeding…" : "Create MCU collection"}
      </button>

      {error && (
        <div className="rounded-lg bg-danger/10 ring-1 ring-danger/30 px-3 py-2 text-sm text-danger">
          {error}
        </div>
      )}
    </div>
  );
}
