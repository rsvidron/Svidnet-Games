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
      "id, title, description, cover_poster, tmdb_collection_id, is_active"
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
            className="w-20 rounded-md ring-1 ring-white/10 object-cover"
          />
        )}
        <div>
          <div className="inline-block mb-1 px-2 py-0.5 text-[10px] tracking-widest uppercase text-movie ring-1 ring-movie/40 rounded-sm">
            Editing
          </div>
          <h1 className="text-display text-3xl sm:text-4xl leading-none">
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
