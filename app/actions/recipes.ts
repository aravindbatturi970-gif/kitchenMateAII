"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { ensureDb, one, run } from "@/lib/db";
import { fail, field, numericField, success, type ActionState } from "@/lib/action-utils";

export async function toggleFavouriteAction(recipeId: string): Promise<ActionState> {
  await ensureDb();
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  const recipe = await one<{ id: string }>("SELECT id FROM recipes WHERE id = ?", [recipeId]);
  if (!recipe) return fail("Recipe not found.");
  const existing = await one<{ recipe_id: string }>(
    "SELECT recipe_id FROM favourites WHERE user_id = ? AND recipe_id = ?",
    [user.id, recipeId],
  );
  if (existing) {
    await run("DELETE FROM favourites WHERE user_id = ? AND recipe_id = ?", [user.id, recipeId]);
    revalidatePath("/favourites");
    revalidatePath("/recipes");
    return success("Removed from favourites.");
  }
  await run("INSERT INTO favourites (user_id, recipe_id) VALUES (?, ?)", [user.id, recipeId]);
  revalidatePath("/favourites");
  revalidatePath("/recipes");
  return success("Saved to favourites.");
}

export async function logCookedAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  const recipeId = field(formData, "recipeId");
  const rating = numericField(formData, "rating");
  const notes = field(formData, "notes");
  if (!recipeId) return fail("Recipe not specified.");
  if (rating !== null && (rating < 1 || rating > 5)) return fail("Rating must be between 1 and 5.");
  if (notes.length > 1000) return fail("Notes must be 1000 characters or fewer.");
  const recipe = await one<{ id: string }>("SELECT id FROM recipes WHERE id = ?", [recipeId]);
  if (!recipe) return fail("Recipe not found.");

  await run("INSERT INTO cooking_history (id, user_id, recipe_id, rating, notes) VALUES (?, ?, ?, ?, ?)", [
    randomUUID(),
    user.id,
    recipeId,
    rating,
    notes || null,
  ]);
  revalidatePath("/history");
  revalidatePath("/dashboard");
  return success("Added to your cooking history.");
}

export async function deleteHistoryEntryAction(id: string): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  await run("DELETE FROM cooking_history WHERE id = ? AND user_id = ?", [id, user.id]);
  revalidatePath("/history");
  return success("History entry removed.");
}

export async function reportRecipeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  const recipeId = field(formData, "recipeId");
  const message = field(formData, "message");
  if (message.length < 5) return fail("Describe the issue in at least 5 characters.");
  if (message.length > 1000) return fail("Message must be 1000 characters or fewer.");
  await run("INSERT INTO user_feedback (id, user_id, recipe_id, message) VALUES (?, ?, ?, ?)", [
    randomUUID(),
    user.id,
    recipeId || null,
    message,
  ]);
  return success("Thanks — the report was sent to the KitchenMate team.");
}
