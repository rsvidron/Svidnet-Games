import Link from "next/link";
import { Plus, ChevronLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminCollectionsPage() {
  const supabase = await createClient();
  const { data: collections } = await supabase
    .from("collections")
    .select("id, title, description, cover_poster, is_active, updated_at")
    .order("updated_at", { ascending: false });

  // Item counts
  const counts = new Map<string, number>();
  if ((collections ?? []).length > 0) {
    const { data: rows } = await supabase
      .from("collection_items")
      .select("collection_id")
      .in(
        "collection_id",
        (collections ?? []).map((c) => c.id)
      );
    for (const r of rows ?? []) {
      counts.set(r.collection_id, (counts.get(r.collection_id) ?? 0) + 1);
    }
  }

  return (
    <div className="space-y-6">
      <Link
        href="/admin"
        className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg"
      >
        <ChevronLeft className="w-4 h-4" />
        Admin home
      </Link>

      <header className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-display text-4xl leading-none">Collections</h1>
          <p className="text-fg-muted mt-2 text-sm">
            Franchises and canonical rosters people rank against each other.
          </p>
        </div>
        <Link
          href="/admin/collections/new"
          className="inline-flex items-center gap-1 rounded-sm bg-movie px-4 py-2.5 text-display tracking-poster text-sm text-black hover:opacity-90 transition-opacity"
        >
          <Plus className="w-4 h-4" />
          New collection
        </Link>
      </header>

      {(collections ?? []).length === 0 ? (
        <div className="rounded-xl bg-bg-raised p-8 text-center ring-1 ring-white/5">
          <p className="text-fg-muted text-sm">
            No collections yet. Seed one from a TMDB franchise.
          </p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {(collections ?? []).map((c) => (
            <li key={c.id}>
              <Link
                href={`/admin/collections/${c.id}`}
                className="block rounded-xl bg-bg-raised p-4 ring-1 ring-white/5 hover:ring-movie/50 transition flex gap-3"
              >
                {c.cover_poster ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`https://image.tmdb.org/t/p/w154${c.cover_poster}`}
                    alt=""
                    className="w-16 rounded-md ring-1 ring-white/10 object-cover shrink-0"
                  />
                ) : (
                  <div className="w-16 aspect-[2/3] rounded-md bg-bg ring-1 ring-white/10 shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{c.title}</div>
                  <div className="text-xs text-fg-muted mt-0.5">
                    {counts.get(c.id) ?? 0} titles
                    {!c.is_active && " · Inactive"}
                  </div>
                  {c.description && (
                    <p className="text-xs text-fg-muted/80 line-clamp-2 mt-1">
                      {c.description}
                    </p>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
