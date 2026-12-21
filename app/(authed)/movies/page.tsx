import Link from "next/link";
import {
  Plus,
  Lock,
  Globe2,
  Users,
  ListOrdered,
  Library,
  Star,
} from "lucide-react";
import { createClient, getUser } from "@/lib/supabase/server";
import FormattedDateTime from "@/app/_components/FormattedDateTime";

export const dynamic = "force-dynamic";

type ListRow = {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  is_public: boolean;
  updated_at: string;
  collection_id: string | null;
};

type CollectionRow = {
  id: string;
  title: string;
  description: string | null;
  cover_poster: string | null;
};

export default async function MoviesPage() {
  const supabase = await createClient();
  const user = await getUser();

  // Active collections for the hero section.
  const { data: collections } = await supabase
    .from("collections")
    .select("id, title, description, cover_poster")
    .eq("is_active", true)
    .order("updated_at", { ascending: false });
  const activeCollections: CollectionRow[] = collections ?? [];
  const collectionItemCounts = new Map<string, number>();
  const collectionRankerCounts = new Map<string, number>();
  if (activeCollections.length > 0) {
    const ids = activeCollections.map((c) => c.id);
    const { data: itemRows } = await supabase
      .from("collection_items")
      .select("collection_id")
      .in("collection_id", ids);
    for (const r of itemRows ?? []) {
      collectionItemCounts.set(
        r.collection_id,
        (collectionItemCounts.get(r.collection_id) ?? 0) + 1
      );
    }
    const { data: rankerRows } = await supabase
      .from("ranked_lists")
      .select("collection_id")
      .in("collection_id", ids)
      .eq("is_public", true);
    for (const r of rankerRows ?? []) {
      if (r.collection_id) {
        collectionRankerCounts.set(
          r.collection_id,
          (collectionRankerCounts.get(r.collection_id) ?? 0) + 1
        );
      }
    }
  }

  // Personal library (private media_reviews) summary for the quick link.
  let libraryCounts: Record<string, number> = {
    all: 0,
    watchlist: 0,
    watched: 0,
    dropped: 0,
  };
  if (user) {
    const { data: statuses } = await supabase
      .from("media_reviews")
      .select("status")
      .eq("user_id", user.id);
    for (const r of statuses ?? []) {
      libraryCounts.all++;
      if (r.status in libraryCounts) libraryCounts[r.status]++;
    }
  }

  // Public lists + your own private ones. RLS enforces this already, but the
  // ORDER by updated_at is nicer when we fetch them in one shot.
  const { data: lists } = await supabase
    .from("ranked_lists")
    .select(
      "id, user_id, title, description, is_public, updated_at, collection_id"
    )
    .order("updated_at", { ascending: false });

  // Authors for display name. Two-query join (no direct FK).
  const userIds = Array.from(new Set((lists ?? []).map((l) => l.user_id)));
  let authorMap = new Map<string, string>();
  if (userIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, display_name")
      .in("id", userIds);
    authorMap = new Map(
      (profiles ?? []).map((p) => [p.id, p.display_name ?? "Someone"])
    );
  }

  // Per-list counts
  const itemCounts = new Map<string, number>();
  if ((lists ?? []).length > 0) {
    const { data: counts } = await supabase
      .from("ranked_list_items")
      .select("list_id")
      .in(
        "list_id",
        (lists ?? []).map((l) => l.id)
      );
    for (const r of counts ?? []) {
      itemCounts.set(r.list_id, (itemCounts.get(r.list_id) ?? 0) + 1);
    }
  }

  const mine = (lists ?? []).filter((l) => l.user_id === user?.id);
  const others = (lists ?? []).filter((l) => l.user_id !== user?.id);

  return (
    <div className="space-y-10">
      <header className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <div className="inline-block mb-2 px-2 py-0.5 text-[10px] tracking-widest uppercase text-movie ring-1 ring-movie/40 rounded-sm">
            Rankings
          </div>
          <h1 className="text-display text-5xl sm:text-6xl leading-none">
            Movies &amp; <span className="text-movie">Takes</span>
          </h1>
          <p className="text-fg-muted mt-2 max-w-xl">
            Build ranked lists. See whose takes hold up.
          </p>
        </div>
        <Link
          href="/movies/new"
          className="inline-flex items-center gap-1 rounded-sm bg-bg-raised px-4 py-2.5 text-sm ring-1 ring-white/10 hover:ring-movie/40 transition"
        >
          <Plus className="w-4 h-4" />
          Freeform list
        </Link>
      </header>

      <section>
        <h2 className="text-display text-xs tracking-poster text-fg-muted mb-4 before:content-[''] before:inline-block before:w-6 before:h-[2px] before:bg-movie before:mr-3 before:align-middle">
          <ListOrdered className="w-3 h-3 inline mr-1 -mt-0.5" />
          Collections to rank
        </h2>
        {activeCollections.length === 0 ? (
          <p className="text-fg-muted text-sm">
            No collections to rank yet.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {activeCollections.map((c) => {
              const items = collectionItemCounts.get(c.id) ?? 0;
              const rankers = collectionRankerCounts.get(c.id) ?? 0;
              return (
                <li key={c.id}>
                  <Link
                    href={`/movies/collections/${c.id}`}
                    className="block rounded-xl bg-bg-raised ring-1 ring-white/5 hover:ring-movie/50 transition overflow-hidden"
                  >
                    <div className="flex gap-3 p-3">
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
                        <div className="text-display text-lg leading-tight">
                          {c.title}
                        </div>
                        <div className="mt-1 text-xs text-fg-muted">
                          {items} titles
                        </div>
                        <div className="mt-1 text-xs text-fg-muted inline-flex items-center gap-1">
                          <Users className="w-3 h-3" />
                          {rankers} {rankers === 1 ? "ranker" : "rankers"}
                        </div>
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Library + People quick-links */}
      <section className="grid gap-3 sm:grid-cols-2">
        <Link
          href="/movies/library"
          className="rounded-xl bg-bg-raised ring-1 ring-white/5 hover:ring-movie/50 transition p-5 flex items-center justify-between gap-4"
        >
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-wider text-fg-muted mb-1">
              <Library className="w-3 h-3 inline -mt-0.5 mr-1" />
              Your library
            </div>
            <div className="font-semibold">Watchlist &amp; reviews</div>
            <div className="text-xs text-fg-muted mt-1 flex flex-wrap gap-x-3 gap-y-1">
              <span>{libraryCounts.watchlist} on watchlist</span>
              <span className="inline-flex items-center gap-1">
                <Star className="w-3 h-3 text-gold" />
                {libraryCounts.watched} watched
              </span>
              {libraryCounts.dropped > 0 && (
                <span>{libraryCounts.dropped} dropped</span>
              )}
            </div>
          </div>
          <span className="text-movie text-sm shrink-0">Open →</span>
        </Link>
        <Link
          href="/movies/people"
          className="rounded-xl bg-bg-raised ring-1 ring-white/5 hover:ring-movie/50 transition p-5 flex items-center justify-between gap-4"
        >
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-wider text-fg-muted mb-1">
              <Users className="w-3 h-3 inline -mt-0.5 mr-1" />
              People
            </div>
            <div className="font-semibold">Actors, directors, writers</div>
            <div className="text-xs text-fg-muted mt-1">
              Search TMDB · see filmographies
            </div>
          </div>
          <span className="text-movie text-sm shrink-0">Browse →</span>
        </Link>
      </section>

      <Section
        label="Your lists"
        lists={mine}
        authorMap={authorMap}
        itemCounts={itemCounts}
        emptyHint="You haven't made one yet. Hit New list to start."
        currentUserId={user?.id ?? null}
      />

      <Section
        label="Everyone else"
        lists={others.filter((l) => l.is_public)}
        authorMap={authorMap}
        itemCounts={itemCounts}
        emptyHint="No one else has shared a list yet."
        currentUserId={user?.id ?? null}
      />
    </div>
  );
}

function Section({
  label,
  lists,
  authorMap,
  itemCounts,
  emptyHint,
  currentUserId,
}: {
  label: string;
  lists: ListRow[];
  authorMap: Map<string, string>;
  itemCounts: Map<string, number>;
  emptyHint: string;
  currentUserId: string | null;
}) {
  return (
    <section>
      <h2 className="text-display text-xs tracking-poster text-fg-muted mb-4 before:content-[''] before:inline-block before:w-6 before:h-[2px] before:bg-movie before:mr-3 before:align-middle">
        {label}
      </h2>
      {lists.length === 0 ? (
        <p className="text-fg-muted text-sm">{emptyHint}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {lists.map((l) => {
            const count = itemCounts.get(l.id) ?? 0;
            const isMine = currentUserId === l.user_id;
            return (
              <li key={l.id}>
                <Link
                  href={`/movies/${l.id}`}
                  className="block rounded-xl bg-bg-raised p-5 ring-1 ring-white/5 hover:ring-movie/50 transition"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="text-[10px] uppercase tracking-widest text-fg-muted">
                      {count} {count === 1 ? "pick" : "picks"}
                    </div>
                    {l.is_public ? (
                      <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-widest text-movie">
                        <Globe2 className="w-3 h-3" /> Public
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-widest text-fg-muted">
                        <Lock className="w-3 h-3" /> Private
                      </span>
                    )}
                  </div>
                  <div className="text-display text-xl leading-tight">
                    {l.title}
                  </div>
                  {l.description && (
                    <p className="mt-2 text-sm text-fg-muted line-clamp-2">
                      {l.description}
                    </p>
                  )}
                  <div className="mt-3 text-xs text-fg-muted/80">
                    {isMine ? "You" : authorMap.get(l.user_id) ?? "Someone"} ·{" "}
                    <FormattedDateTime iso={l.updated_at} dateStyle="medium" />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
