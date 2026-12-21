import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { originFromRequest } from "@/lib/url";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const origin = originFromRequest(request);
  return NextResponse.redirect(new URL("/", origin), { status: 303 });
}
