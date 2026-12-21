import Link from "next/link";
import { ChevronLeft, Sliders } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { CategoryList, NewCategoryForm, type Category } from "./editor";

export const dynamic = "force-dynamic";

export default async function RatingCategoriesPage() {
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("rating_categories")
    .select("id, name, slug, sort_order, is_active")
    .order("sort_order", { ascending: true });

  const categories: Category[] = rows ?? [];

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <Link
        href="/admin"
        className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg"
      >
        <ChevronLeft className="w-4 h-4" />
        Admin home
      </Link>

      <header>
        <h1 className="text-display text-3xl sm:text-4xl leading-none">
          <Sliders className="w-7 h-7 inline -mt-1 mr-2 text-movie" />
          Rating categories
        </h1>
        <p className="text-fg-muted mt-2 text-sm">
          Dimensions users can score a movie on (1–5 stars each). Reorder with
          the arrows. Deactivated categories stay in existing reviews but
          don&apos;t appear in the editor for new ones.
        </p>
      </header>

      <section className="rounded-xl bg-bg-raised p-5 ring-1 ring-white/5">
        <div className="text-display text-xs tracking-poster text-fg-muted mb-3">
          Add a category
        </div>
        <NewCategoryForm />
      </section>

      {categories.length === 0 ? (
        <div className="rounded-xl bg-bg-raised p-8 text-center text-sm text-fg-muted ring-1 ring-white/5">
          No categories yet.
        </div>
      ) : (
        <CategoryList categories={categories} />
      )}
    </div>
  );
}
