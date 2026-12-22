import Link from "next/link";
import { notFound } from "next/navigation";
import { Settings } from "lucide-react";
import { createClient, getUser } from "@/lib/supabase/server";
import ProfileForm from "./profile-form";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await getUser();
  if (!user) notFound();

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, avatar_url, email")
    .eq("id", user.id)
    .single();

  return (
    <div className="max-w-xl space-y-6">
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight mb-2">
            Profile
          </h1>
          <p className="text-fg-muted text-sm">
            Update how you appear to others on Svidnet.
          </p>
        </div>
        <Link
          href="/settings"
          className="inline-flex items-center gap-1.5 rounded-lg bg-bg-raised ring-1 ring-border hover:ring-border-strong px-3 py-2 text-sm text-fg-muted hover:text-fg transition-colors"
        >
          <Settings className="w-4 h-4" />
          Settings
        </Link>
      </div>
      <ProfileForm
        initialDisplayName={profile?.display_name ?? user.email?.split("@")[0] ?? "Me"}
        initialAvatarUrl={profile?.avatar_url ?? null}
        email={profile?.email ?? user.email ?? ""}
      />
    </div>
  );
}
