"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient, getUser } from "@/lib/supabase/server";

const DisplayNameSchema = z
  .string()
  .trim()
  .min(2, "Display name must be at least 2 characters.")
  .max(40, "Display name cannot exceed 40 characters.");

const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_AVATAR_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export type UpdateProfileState = {
  ok: boolean;
  error?: string;
  savedDisplayName?: string;
  savedAvatarUrl?: string | null;
};

export async function updateProfile(
  _prev: UpdateProfileState,
  formData: FormData
): Promise<UpdateProfileState> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not signed in." };

  const nameRaw = formData.get("display_name");
  if (typeof nameRaw !== "string") {
    return { ok: false, error: "Display name is required." };
  }
  const parsed = DisplayNameSchema.safeParse(nameRaw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid name." };
  }
  const displayName = parsed.data;

  const supabase = await createClient();

  // Optional avatar upload
  const avatarFile = formData.get("avatar");
  let newAvatarUrl: string | null | undefined;
  if (avatarFile instanceof File && avatarFile.size > 0) {
    if (!ALLOWED_AVATAR_MIME.has(avatarFile.type)) {
      return {
        ok: false,
        error: "Avatar must be a JPEG, PNG, WebP, or GIF image.",
      };
    }
    if (avatarFile.size > MAX_AVATAR_BYTES) {
      return { ok: false, error: "Avatar must be 5 MB or smaller." };
    }

    const ext = pickExtension(avatarFile.type, avatarFile.name);
    const path = `${user.id}/avatar-${Date.now()}.${ext}`;

    const { error: uploadErr } = await supabase.storage
      .from("avatars")
      .upload(path, avatarFile, {
        contentType: avatarFile.type,
        cacheControl: "3600",
        upsert: true,
      });
    if (uploadErr) {
      console.error("[profile/updateProfile] avatar upload failed", {
        userId: user.id,
        path,
        mime: avatarFile.type,
        size: avatarFile.size,
        err: uploadErr,
      });
      return {
        ok: false,
        error: `Upload failed: ${uploadErr.message}`,
      };
    }

    const { data: pub } = supabase.storage.from("avatars").getPublicUrl(path);
    newAvatarUrl = pub.publicUrl;
  }

  const update: { display_name: string; avatar_url?: string | null } = {
    display_name: displayName,
  };
  if (newAvatarUrl !== undefined) update.avatar_url = newAvatarUrl;

  const { error: dbErr } = await supabase
    .from("profiles")
    .update(update)
    .eq("id", user.id);

  if (dbErr) {
    return { ok: false, error: `Save failed: ${dbErr.message}` };
  }

  revalidatePath("/profile");
  revalidatePath("/", "layout");

  return {
    ok: true,
    savedDisplayName: displayName,
    savedAvatarUrl: newAvatarUrl ?? undefined,
  };
}

export async function setWrestlingEmailOptIn(
  optIn: boolean
): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not signed in." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ wrestling_email_opt_in: optIn })
    .eq("id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/profile");
  return { ok: true };
}

function pickExtension(mime: string, fallbackName: string): string {
  switch (mime) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "image/gif":
      return "gif";
    default: {
      const m = /\.([a-z0-9]+)$/i.exec(fallbackName);
      return m?.[1]?.toLowerCase() ?? "img";
    }
  }
}
