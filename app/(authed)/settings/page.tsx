import { notFound } from "next/navigation";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { createClient, getUser } from "@/lib/supabase/server";
import EmailPrefs from "../profile/email-prefs";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await getUser();
  if (!user) notFound();

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("wrestling_email_opt_in")
    .eq("id", user.id)
    .single();

  return (
    <div className="max-w-xl space-y-6">
      <Link
        href="/profile"
        className="inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg"
      >
        <ChevronLeft className="w-4 h-4" />
        Profile
      </Link>

      <div>
        <h1 className="text-3xl font-semibold tracking-tight mb-2">Settings</h1>
        <p className="text-fg-muted text-sm">
          Notification preferences and account behavior.
        </p>
      </div>

      <EmailPrefs initialOptIn={profile?.wrestling_email_opt_in ?? true} />
    </div>
  );
}
