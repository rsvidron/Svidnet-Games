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
      <h1 className="text-display text-3xl tracking-poster mb-2">
        New list
      </h1>
      <p className="text-fg-muted text-sm mb-6">
        Build your own list of movies and shows. Make it public to share
        the link with anyone.
      </p>

      {errorMessage && (
        <div className="mb-4 rounded-md bg-wrestling/10 ring-1 ring-wrestling/40 px-3 py-2 text-sm">
          {errorMessage}
        </div>
      )}

      <form action={createList} className="space-y-5">
        <div>
          <label
            htmlFor="title"
            className="block text-[10px] uppercase tracking-wider text-fg-muted mb-1"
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
            className="w-full rounded-md bg-bg-raised px-3 py-2 ring-1 ring-white/10 focus:ring-movie focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="description"
            className="block text-[10px] uppercase tracking-wider text-fg-muted mb-1"
          >
            Description <span className="text-fg-muted/60">(optional)</span>
          </label>
          <textarea
            id="description"
            name="description"
            maxLength={500}
            rows={3}
            placeholder="What ties these together?"
            className="w-full rounded-md bg-bg-raised px-3 py-2 ring-1 ring-white/10 focus:ring-movie focus:outline-none resize-none"
          />
        </div>

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            name="is_public"
            className="mt-1 w-4 h-4 accent-movie"
          />
          <span className="text-sm">
            <span className="block font-semibold">Public</span>
            <span className="block text-fg-muted">
              Anyone with the link can view this list. You can change this later.
            </span>
          </span>
        </label>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="submit"
            className="rounded-md bg-movie px-4 py-2 text-sm font-semibold uppercase tracking-wider text-white hover:bg-movie/80"
          >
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
