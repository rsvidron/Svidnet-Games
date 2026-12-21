import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { getUser } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { createList } from "../actions";

export const dynamic = "force-dynamic";

export default async function NewListPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await getUser();
  if (!user) notFound();

  const { error } = await searchParams;
  const errorMessage =
    error === "title"
      ? "A title is required (max 80 characters)."
      : error === "description"
        ? "Description is too long (max 500 characters)."
        : null;

  return (
    <div className="max-w-xl">
      <Link
        href="/movies"
        className="inline-flex items-center text-sm text-fg-muted hover:text-fg mb-4"
      >
        <ChevronLeft className="w-4 h-4" /> Back to Movies
      </Link>
      <h1 className="text-3xl font-semibold tracking-tight mb-2">New list</h1>
      <p className="text-fg-muted text-sm mb-6">
        Build your own list of movies and shows. Make it public to share
        the link with anyone.
      </p>

      {errorMessage && (
        <div className="mb-4 rounded-lg bg-danger/10 ring-1 ring-danger/40 px-3 py-2 text-sm">
          {errorMessage}
        </div>
      )}

      <form action={createList} className="space-y-5">
        <div>
          <label
            htmlFor="title"
            className="block text-xs font-medium text-fg-muted mb-1.5"
          >
            Title
          </label>
          <input
            id="title"
            name="title"
            type="text"
            required
            maxLength={80}
            placeholder="e.g. Best Sci-Fi of the 2020s"
            className="w-full rounded-lg px-3 py-2"
          />
        </div>

        <div>
          <label
            htmlFor="description"
            className="block text-xs font-medium text-fg-muted mb-1.5"
          >
            Description <span className="text-fg-subtle">(optional)</span>
          </label>
          <textarea
            id="description"
            name="description"
            maxLength={500}
            rows={3}
            placeholder="What ties these together?"
            className="w-full rounded-lg px-3 py-2 resize-none"
          />
        </div>

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            name="is_public"
            className="mt-1 w-4 h-4 accent-accent"
          />
          <span className="text-sm">
            <span className="block font-semibold">Public</span>
            <span className="block text-fg-muted">
              Anyone with the link can view this list. You can change this later.
            </span>
          </span>
        </label>

        <div className="flex items-center gap-3 pt-2">
          <button type="submit" className="btn-primary">
            Create list
          </button>
          <Link
            href="/movies"
            className="text-sm text-fg-muted hover:text-fg"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
