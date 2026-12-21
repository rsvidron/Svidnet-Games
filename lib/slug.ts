// Tiny URL-slug helper. Deliberately opinionated: lowercase, ASCII
// kebab-case, no stop-word stripping, no transliteration.
//
// `uniqueSlug(base, isTaken)` returns `base`, `base-2`, `base-3`, …
// walking past any slug that's already in use according to the
// `isTaken` predicate — so callers plug in their own DB check without
// this helper having to know anything about Supabase.

export function slugify(input: string): string {
  const cleaned = input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // strip combining marks (é → e)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "event";
}

export async function uniqueSlug(
  input: string,
  isTaken: (slug: string) => Promise<boolean>
): Promise<string> {
  const base = slugify(input);
  if (!(await isTaken(base))) return base;
  for (let n = 2; n < 1000; n++) {
    const candidate = `${base}-${n}`;
    if (!(await isTaken(candidate))) return candidate;
  }
  // Fall back to a timestamp suffix if we somehow hit 1000 collisions.
  return `${base}-${Date.now()}`;
}
