import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ExternalLink } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import CollectionEditor, { type CollectionInitial } from "./editor";

export const dynamic = "force-dynamic";

export default async function AdminCollectionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: col } = await supabase
    .from("collections")
    .select(
      "id, title, description, cover_poster, tmdb_collection_id, is_active, is_featured"
    )
    .eq("id", id)
    .single();
  if (!col) notFound();

  const { data: items } = await supabase
    .from("collection_items")
    .select(
      "id, sort_order, tmdb_id, media_type, title, poster_path, release_year"
    )
    .eq("collection_id", id)
    .order("sort_order", { ascending: true });

  const initial: CollectionInitial = {
    id: col.id,
    title: col.title,
    description: col.description,
    cover_poster: col.cover_poster,
    is_active: col.is_active,
    is_featured: col.is_featured ?? false,
    tmdb_collection_id: col.tmdb_collection_id,
    items: (items ?? []).map((i) => ({
      id: i.id,
      tmdb_id: i.tmdb_id,
      media_type: i.media_type as "movie" | "tv",
      title: i.title,
      poster_path: i.poster_path,
      release_year: i.release_year,
    })),
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/admin/collections"
          className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg"
        >
          <ChevronLeft className="w-4 h-4" />
          Collections
        </Link>
        <Link
          href={`/movies/collections/${col.id}`}
          className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg"
        >
          Public view
          <ExternalLink className="w-4 h-4" />
        </Link>
      </div>

      <header className="flex items-start gap-4">
        {col.cover_poster && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`https://image.tmdb.org/t/p/w154${col.cover_poster}`}
            alt=""
            className="w-20 rounded-lg ring-1 ring-border object-cover shadow-card"
          />
        )}
        <div>
          <div className="chip bg-accent/15 text-accent-soft ring-accent/30 mb-2">
            Editing
          </div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">
            {col.title}
          </h1>
          {col.tmdb_collection_id && (
            <p className="mt-1 text-xs text-fg-muted">
              TMDB collection #{col.tmdb_collection_id}
            </p>
          )}
        </div>
      </header>

      <CollectionEditor initial={initial} />
    </div>
  );
}
