import { notFound } from "next/navigation";
import { createClient, getUser } from "@/lib/supabase/server";
import ProfileForm from "./profile-form";
import EmailPrefs from "./email-prefs";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await getUser();
  if (!user) notFound();

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, avatar_url, email, wrestling_email_opt_in")
    .eq("id", user.id)
    .single();

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight mb-2">Profile</h1>
        <p className="text-fg-muted text-sm">
          Update how you appear to others on Svidnet.
        </p>
      </div>
      <ProfileForm
        initialDisplayName={profile?.display_name ?? user.email?.split("@")[0] ?? "Me"}
        initialAvatarUrl={profile?.avatar_url ?? null}
        email={profile?.email ?? user.email ?? ""}
      />
      <EmailPrefs initialOptIn={profile?.wrestling_email_opt_in ?? true} />
    </div>
  );
}
