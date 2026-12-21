import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Globe2, Lock } from "lucide-react";
import { createClient, getUser } from "@/lib/supabase/server";
import FormattedDateTime from "@/app/_components/FormattedDateTime";
import ListEditor, { type ListInitialData } from "./editor";
import DraggableItems, { type DraggableItem } from "./draggable-items";
import AddPicks from "./add-picks";

export const dynamic = "force-dynamic";

export default async function ListDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const user = await getUser();

  const { data: list } = await supabase
    .from("ranked_lists")
    .select("id, user_id, title, description, is_public, created_at, updated_at")
    .eq("id", id)
    .single();
  if (!list) notFound();

  const { data: items } = await supabase
    .from("ranked_list_items")
    .select(
      "id, rank, tmdb_id, media_type, title, poster_path, release_year, overview, note"
    )
    .eq("list_id", id)
    .order("rank", { ascending: true });

  const { data: author } = await supabase
    .from("profiles")
    .select("display_name, avatar_url")
    .eq("id", list.user_id)
    .single();

  const isOwner = user?.id === list.user_id;

  const initialData: ListInitialData = {
    id: list.id,
    title: list.title,
    description: list.description,
    is_public: list.is_public,
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <Link
        href="/movies"
        className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg"
      >
        <ChevronLeft className="w-4 h-4" />
        All lists
      </Link>

      <header className="space-y-3">
        <div className="flex items-center gap-2 text-xs">
          {list.is_public ? (
            <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-widest text-movie">
              <Globe2 className="w-3 h-3" /> Public
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-widest text-fg-muted">
              <Lock className="w-3 h-3" /> Private
            </span>
          )}
          <span className="text-fg-muted/60">·</span>
          <span className="text-fg-muted">
            {author?.display_name ?? "Someone"}
          </span>
          <span className="text-fg-muted/60">·</span>
          <span className="text-fg-muted">
            <FormattedDateTime iso={list.updated_at} dateStyle="medium" />
          </span>
        </div>
        <h1 className="text-display text-5xl sm:text-6xl leading-none">
          {list.title}
        </h1>
        {list.description && (
          <p className="text-fg-muted max-w-2xl">{list.description}</p>
        )}
      </header>

      <section>
        <h2 className="text-display text-xs tracking-poster text-fg-muted mb-4 before:content-[''] before:inline-block before:w-6 before:h-[2px] before:bg-movie before:mr-3 before:align-middle">
          The ranking
        </h2>
        {isOwner ? (
          <DraggableItems
            listId={list.id}
            initialItems={(items ?? []).map<DraggableItem>((i) => ({
              id: i.id,
              tmdb_id: i.tmdb_id,
              media_type: i.media_type as "movie" | "tv",
              title: i.title,
              poster_path: i.poster_path,
              release_year: i.release_year,
              note: i.note,
            }))}
          />
        ) : (items ?? []).length === 0 ? (
          <div className="rounded-xl bg-bg-raised p-8 ring-1 ring-white/5 text-center text-fg-muted text-sm">
            Nothing on this list yet.
          </div>
        ) : (
          <ol className="space-y-2">
            {(items ?? []).map((item, i) => (
              <li
                key={item.id}
                className="rounded-xl bg-bg-raised ring-1 ring-white/5 p-3 flex gap-3"
              >
                <div className="text-display text-3xl text-movie w-10 shrink-0 text-center self-center">
                  {i + 1}
                </div>
                <Link
                  href={`/movies/title/${item.media_type}/${item.tmdb_id}`}
                  aria-label={`Open ${item.title}`}
                  className="shrink-0 self-start"
                >
                  {item.poster_path ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`https://image.tmdb.org/t/p/w154${item.poster_path}`}
                      alt=""
                      className="w-16 rounded-md ring-1 ring-white/10 object-cover hover:ring-movie/50 transition"
                    />
                  ) : (
                    <div className="w-16 aspect-[2/3] rounded-md bg-bg ring-1 ring-white/10" />
                  )}
                </Link>
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/movies/title/${item.media_type}/${item.tmdb_id}`}
                    className="font-semibold hover:text-movie"
                  >
                    {item.title}
                  </Link>
                  <div className="text-xs text-fg-muted mt-0.5">
                    {item.release_year ?? ""}
                    {item.release_year && item.media_type ? " · " : ""}
                    {item.media_type === "tv" ? "TV" : "Movie"}
                  </div>
                  {item.note && (
                    <p className="mt-1 text-sm text-fg-muted/80">{item.note}</p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      {isOwner && (
        <AddPicks
          listId={list.id}
          onListKeys={(items ?? []).map(
            (i) => `${i.media_type}:${i.tmdb_id}`
          )}
        />
      )}

      {isOwner && <ListEditor initialData={initialData} />}
    </div>
  );
}
