import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import NewEventForm from "./form";

export default function NewEventPage() {
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <Link
          href="/admin"
          className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg"
        >
          <ChevronLeft className="w-4 h-4" />
          Back to admin
        </Link>
      </div>
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">
          New wrestling event
        </h1>
        <p className="text-fg-muted mt-1 text-sm">
          Add the event, then the questions people will vote on.
        </p>
      </header>
      <NewEventForm />
    </div>
  );
}
