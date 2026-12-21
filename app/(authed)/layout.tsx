import Link from "next/link";
import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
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
      <header className="sticky top-0 z-30 border-b border-border/70 bg-bg/85 backdrop-blur">
        <nav className="mx-auto max-w-6xl px-4 h-14 flex items-center gap-1 sm:gap-2">
          <Link
            href="/"
            className="mr-4 text-display text-xl tracking-poster text-fg hover:text-fg"
          >
            Svid<span className="text-accent">net</span>
          </Link>

          <NavLink href="/movies" label="Movies" />
          <NavLink href="/wrestling" label="Wrestling" />
          {isAdmin && <NavLink href="/admin" label="Admin" />}

          <div className="ml-auto flex items-center gap-2 text-sm">
            <Link
              href="/profile"
              className="flex items-center gap-2 rounded-full bg-bg-raised ring-1 ring-border hover:ring-border-strong hover:bg-bg-hover transition-colors px-2 py-1"
              aria-label="Edit your profile"
            >
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt=""
                  className="w-6 h-6 rounded-full object-cover"
                />
              ) : (
                <span className="w-6 h-6 rounded-full bg-accent/20 text-accent inline-flex items-center justify-center text-xs font-semibold">
                  {displayName.slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="hidden sm:inline text-fg-muted">
                {displayName}
              </span>
            </Link>
            <form action="/auth/sign-out" method="post">
              <button
                type="submit"
                className="btn-ghost p-2"
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </form>
          </div>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}

function NavLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="rounded-md px-3 py-1.5 text-sm text-fg-muted hover:text-fg hover:bg-bg-raised transition-colors"
    >
      {label}
    </Link>
  );
}
