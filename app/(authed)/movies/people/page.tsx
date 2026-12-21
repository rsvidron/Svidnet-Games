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
        <h1 className="text-display text-4xl sm:text-5xl leading-none">
          <Users className="w-8 h-8 inline -mt-2 mr-2 text-movie" />
          People
        </h1>
        <p className="text-fg-muted mt-2 text-sm">
          Search actors, directors, writers. Powered by TMDB.
        </p>
      </header>

      <PeopleSearchForm />
    </div>
  );
}
