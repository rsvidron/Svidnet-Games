import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import NewListForm from "./form";

export default function NewListPage() {
  return (
    <div className="max-w-xl mx-auto space-y-6">
      <Link
        href="/movies"
        className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg"
      >
        <ChevronLeft className="w-4 h-4" />
        All lists
      </Link>
      <header>
        <div className="chip bg-accent/15 text-accent-soft ring-accent/30 mb-3">
          New list
        </div>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">
          Start a ranking
        </h1>
        <p className="text-fg-muted mt-1 text-sm">
          A title and a short pitch. You&apos;ll add picks on the next page.
        </p>
      </header>
      <NewListForm />
    </div>
  );
}
