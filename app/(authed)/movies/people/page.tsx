import Link from "next/link";
import { ChevronLeft, Users } from "lucide-react";
import PeopleSearchForm from "./search-form";

export const dynamic = "force-dynamic";

export default function PeoplePage() {
  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <Link
        href="/movies"
        className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg"
      >
        <ChevronLeft className="w-4 h-4" />
        Movies
      </Link>

      <header>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight flex items-center gap-3">
          <Users className="w-7 h-7 text-accent" />
          People
        </h1>
        <p className="text-fg-muted mt-1 text-sm">
          Search actors, directors, writers. Powered by TMDB.
        </p>
      </header>

      <PeopleSearchForm />
    </div>
  );
}
