import { notFound } from "next/navigation";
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
    <div className="max-w-xl">
      <h1 className="text-3xl font-semibold tracking-tight mb-2">Profile</h1>
      <p className="text-fg-muted text-sm mb-6">
        Update how you appear to others on Svidnet.
      </p>
      <ProfileForm
        initialDisplayName={profile?.display_name ?? user.email?.split("@")[0] ?? "Me"}
        initialAvatarUrl={profile?.avatar_url ?? null}
        email={profile?.email ?? user.email ?? ""}
      />
    </div>
  );
}
