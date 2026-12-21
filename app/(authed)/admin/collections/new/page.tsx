import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import NewCollectionForm from "./form";

export default function NewCollectionPage() {
  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Link
        href="/admin/collections"
        className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg"
      >
        <ChevronLeft className="w-4 h-4" />
        Collections
      </Link>
      <header>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">
          New collection
        </h1>
        <p className="text-fg-muted mt-1 text-sm">
          Seed from a TMDB franchise (quickest) or start blank and add titles
          one at a time.
        </p>
      </header>
      <NewCollectionForm />
    </div>
  );
}
