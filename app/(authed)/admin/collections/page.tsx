import Link from "next/link";
import { Plus, ChevronLeft, Star } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminCollectionsPage() {
  const supabase = await createClient();
  const { data: collections } = await supabase
    .from("collections")
    .select(
      "id, title, description, cover_poster, is_active, is_featured, updated_at"
    )
    // Featured ones float to the top of the admin list so the pinned
    // order is visible at a glance.
    .order("is_featured", { ascending: false })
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
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">
            Collections
          </h1>
          <p className="text-fg-muted mt-1 text-sm">
            Franchises and canonical rosters people rank against each other.
          </p>
        </div>
        <Link
          href="/admin/collections/new"
          className="btn-primary"
        >
          <Plus className="w-4 h-4" />
          New collection
        </Link>
      </header>

      {(collections ?? []).length === 0 ? (
        <div className="card p-8 text-center">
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
                className="card p-4 flex gap-3 hover:ring-accent/40 hover:bg-bg-hover transition-colors"
              >
                {c.cover_poster ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`https://image.tmdb.org/t/p/w154${c.cover_poster}`}
                    alt=""
                    className="w-16 rounded-lg ring-1 ring-border object-cover shrink-0 shadow-card"
                  />
                ) : (
                  <div className="w-16 aspect-[2/3] rounded-lg bg-poster-fallback ring-1 ring-border shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="font-semibold truncate flex items-center gap-1.5">
                    {c.is_featured && (
                      <Star
                        className="w-3.5 h-3.5 text-gold shrink-0 fill-gold"
                        aria-label="Featured"
                      />
                    )}
                    <span className="truncate">{c.title}</span>
                  </div>
                  <div className="text-xs text-fg-muted mt-0.5 flex items-center gap-2">
                    <span>{counts.get(c.id) ?? 0} titles</span>
                    {!c.is_active && (
                      <span className="chip text-[9px] py-0.5 px-2">
                        Inactive
                      </span>
                    )}
                  </div>
                  {c.description && (
                    <p className="text-xs text-fg-subtle line-clamp-2 mt-1.5">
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
