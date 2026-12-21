import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient, getUser } from "@/lib/supabase/server";

export default async function AuthedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getUser();
  if (!user) redirect("/sign-in");

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, avatar_url, role")
    .eq("id", user.id)
    .single();

  const isAdmin = profile?.role === "admin";
  const displayName = profile?.display_name ?? user.email ?? "You";
  const avatarUrl = profile?.avatar_url ?? null;

  return (
    <div className="min-h-screen">
      <header className="border-b border-white/5 bg-bg-raised/80 backdrop-blur">
        <nav className="max-w-5xl mx-auto px-4 h-14 flex items-center gap-6">
          <Link
            href="/"
            className="text-display text-xl tracking-poster text-fg hover:text-fg"
          >
            Svid<span className="text-wrestling">net</span>
          </Link>
          <Link
            href="/wrestling"
            className="text-fg-muted hover:text-fg text-sm uppercase tracking-wider"
          >
            Wrestling
          </Link>
          <Link
            href="/movies"
            className="text-fg-muted hover:text-fg text-sm uppercase tracking-wider"
          >
            Movies
          </Link>
          {isAdmin && (
            <Link
              href="/admin"
              className="text-fg-muted hover:text-fg text-sm uppercase tracking-wider"
            >
              Admin
            </Link>
          )}
          <div className="ml-auto flex items-center gap-3 text-sm">
            <Link
              href="/profile"
              className="flex items-center gap-2 text-fg-muted hover:text-fg"
              aria-label="Edit your profile"
            >
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt=""
                  className="w-6 h-6 rounded-full object-cover ring-1 ring-white/10"
                />
              ) : (
                <span className="w-6 h-6 rounded-full bg-bg ring-1 ring-white/10 inline-flex items-center justify-center text-[10px] text-fg-muted">
                  {displayName.slice(0, 1).toUpperCase()}
                </span>
              )}
              <span>{displayName}</span>
            </Link>
            <form action="/auth/sign-out" method="post">
              <button
                type="submit"
                className="text-fg-muted hover:text-fg"
                aria-label="Sign out"
              >
                Sign out
              </button>
            </form>
          </div>
        </nav>
      </header>
      <main className="max-w-5xl mx-auto px-4 py-8">{children}</main>
    </div>
  );
}
