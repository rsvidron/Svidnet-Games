import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { originFromRequest } from "@/lib/url";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/wrestling";

  const oauthError =
    searchParams.get("error_description") || searchParams.get("error");

  const origin = originFromRequest(request);
  const errorUrl = new URL("/sign-in", origin);

  if (oauthError) {
    errorUrl.searchParams.set("error", toTag(oauthError));
    return NextResponse.redirect(errorUrl);
  }

  if (!code) {
    errorUrl.searchParams.set("error", "missing_code");
    return NextResponse.redirect(errorUrl);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    errorUrl.searchParams.set("error", toTag(error.message));
    return NextResponse.redirect(errorUrl);
  }

  return NextResponse.redirect(new URL(next, origin));
}

function toTag(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes("signup_not_allowed") || m.includes("not invited")) {
    return "signup_not_allowed";
  }
  return msg;
}
