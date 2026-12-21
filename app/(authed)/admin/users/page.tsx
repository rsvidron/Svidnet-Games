import Link from "next/link";
import { ChevronLeft, Users } from "lucide-react";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import UserRow, { type UserRowData } from "./user-row";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  // Service-role so we can see email and every profile regardless of RLS.
  const admin = createAdminClient();
  const { data: profiles } = await admin
    .from("profiles")
    .select(
      "id, display_name, avatar_url, role, can_request_plex, can_manual_search"
    )
    .order("role", { ascending: false })
    .order("display_name", { ascending: true });

  // Email + sign-in metadata lives on auth.users, which needs the service role.
  const emailById = new Map<string, string>();
  const lastSignInById = new Map<string, string | null>();
  if ((profiles ?? []).length > 0) {
    // auth.admin.listUsers pages — we're tiny, one page is plenty.
    const { data: authUsers } = await admin.auth.admin.listUsers({
      page: 1,
      perPage: 200,
    });
    for (const u of authUsers?.users ?? []) {
      emailById.set(u.id, u.email ?? "");
      lastSignInById.set(u.id, u.last_sign_in_at ?? null);
    }
  }

  // The current admin — so UserRow can block self-demotion in the UI too.
  const supabase = await createClient();
  const {
    data: { user: me },
  } = await supabase.auth.getUser();

  const rows: UserRowData[] = (profiles ?? []).map((p) => ({
    id: p.id,
    display_name: p.display_name,
    avatar_url: p.avatar_url,
    role: (p.role ?? "member") as "admin" | "member",
    can_request_plex: p.can_request_plex,
    can_manual_search: p.can_manual_search,
    email: emailById.get(p.id) ?? "",
    last_sign_in_at: lastSignInById.get(p.id) ?? null,
  }));

  const adminCount = rows.filter((r) => r.role === "admin").length;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <Link
        href="/admin"
        className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg"
      >
        <ChevronLeft className="w-4 h-4" />
        Admin home
      </Link>

      <header>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight flex items-center gap-3">
          <Users className="w-7 h-7 text-accent" />
          Users
        </h1>
        <p className="text-fg-muted mt-1 text-sm">
          Promote admins, grant Plex request access, and hand out the manual
          release picker for power users.
        </p>
      </header>

      {rows.length === 0 ? (
        <div className="card p-8 text-center text-sm text-fg-muted">
          No users yet.
        </div>
      ) : (
        <ul className="space-y-2">
          {rows.map((row) => (
            <li key={row.id}>
              <UserRow
                row={row}
                isMe={row.id === me?.id}
                isLastAdmin={row.role === "admin" && adminCount <= 1}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
