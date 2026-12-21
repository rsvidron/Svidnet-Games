"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient, getUser } from "@/lib/supabase/server";
import { createRequest } from "@/lib/overseerr";

const RequestSchema = z.object({
  tmdb_id: z.number().int().positive(),
  media_type: z.enum(["movie", "tv"]),
});

export type RequestPlexResult =
  | { ok: true }
  | { ok: false; error: string };

// Permission is checked server-side here — the client just posts a tmdb id.
export async function requestOnPlex(
  input: z.infer<typeof RequestSchema>
): Promise<RequestPlexResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Sign in first." };

  const parsed = RequestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Bad request." };

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, can_request_plex")
    .eq("id", user.id)
    .single();

  if (!profile?.can_request_plex) {
    return {
      ok: false,
      error: "You don't have permission to request on Plex.",
    };
  }

  const result = await createRequest({
    tmdbId: parsed.data.tmdb_id,
    mediaType: parsed.data.media_type,
  });

  if (!result.ok) return result;

  revalidatePath(`/movies/title/${parsed.data.media_type}/${parsed.data.tmdb_id}`);
  return { ok: true };
}
