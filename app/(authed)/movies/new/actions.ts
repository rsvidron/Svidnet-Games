"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient, getUser } from "@/lib/supabase/server";

const CreateListSchema = z.object({
  title: z.string().min(1, "Title is required").max(200),
  description: z.string().max(2000).optional().nullable(),
  is_public: z.boolean(),
});

export type CreateListInput = z.infer<typeof CreateListSchema>;
export type CreateListResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

export async function createList(
  input: CreateListInput
): Promise<CreateListResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not signed in." };

  const parsed = CreateListSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid input.",
    };
  }
  const data = parsed.data;

  const supabase = await createClient();
  const { data: list, error } = await supabase
    .from("ranked_lists")
    .insert({
      user_id: user.id,
      title: data.title,
      description: data.description || null,
      is_public: data.is_public,
    })
    .select("id")
    .single();

  if (error || !list) {
    return { ok: false, error: error?.message ?? "Failed to create list." };
  }

  revalidatePath("/movies");
  redirect(`/movies/${list.id}`);
}
