"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient, getUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

async function requireAdmin() {
  const user = await getUser();
  if (!user) return { ok: false as const, error: "Not signed in." };
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (profile?.role !== "admin") {
    return { ok: false as const, error: "Admin only." };
  }
  return { ok: true as const, user, supabase };
}

const UpdateSchema = z.object({
  user_id: z.string().uuid(),
  role: z.enum(["admin", "member"]).optional(),
  can_request_plex: z.boolean().optional(),
  can_manual_search: z.boolean().optional(),
});

export async function updateUserPermissions(input: z.infer<typeof UpdateSchema>) {
  const gate = await requireAdmin();
  if (!gate.ok) return gate;

  const parsed = UpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false as const, error: "Invalid input." };
  }
  const { user_id, ...patch } = parsed.data;

  // Don't let the last admin demote themselves.
  if (patch.role === "member" && user_id === gate.user.id) {
    const admin = createAdminClient();
    const { count } = await admin
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin");
    if ((count ?? 0) <= 1) {
      return {
        ok: false as const,
        error: "You're the last admin — promote someone else first.",
      };
    }
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from("profiles")
    .update(patch)
    .eq("id", user_id);
  if (error) {
    return { ok: false as const, error: error.message };
  }

  revalidatePath("/admin/users");
  return { ok: true as const };
}
