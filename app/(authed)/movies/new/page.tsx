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
        <div className="inline-block mb-2 px-2 py-0.5 text-[10px] tracking-widest uppercase text-movie ring-1 ring-movie/40 rounded-sm">
          New list
        </div>
        <h1 className="text-display text-4xl leading-none">Start a ranking</h1>
        <p className="text-fg-muted mt-2 text-sm">
          A title and a short pitch. You&apos;ll add picks on the next page.
        </p>
      </header>
      <NewListForm />
    </div>
  );
}
