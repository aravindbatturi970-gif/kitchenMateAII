"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { run } from "@/lib/db";
import { fail, field, numericField, success, type ActionState } from "@/lib/action-utils";
import { ALLERGEN_OPTIONS, DIET_OPTIONS } from "@/lib/constants";

const DIETS = new Set(DIET_OPTIONS.map((option) => option.value));
const ALLERGENS = new Set<string>(ALLERGEN_OPTIONS);

export async function savePreferencesAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");

  const diet = field(formData, "diet") || "non-vegetarian";
  if (!DIETS.has(diet as (typeof DIET_OPTIONS)[number]["value"])) return fail("Choose a valid dietary preference.");

  const selected = formData
    .getAll("allergies")
    .map((value) => (typeof value === "string" ? value.trim().toLowerCase() : ""))
    .filter((value) => ALLERGENS.has(value));
  const customRaw = field(formData, "customAllergens");
  const custom = customRaw
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter((item) => item.length > 1 && item.length < 40)
    .slice(0, 10);

  const missingLimit = Math.max(0, Math.min(10, numericField(formData, "missingLimit") ?? 3));
  const currency = (field(formData, "currency") || "INR").slice(0, 6).toUpperCase();
  const budgetMeal = numericField(formData, "budgetMeal");
  const budgetDay = numericField(formData, "budgetDay");
  const budgetWeek = numericField(formData, "budgetWeek");
  if ([budgetMeal, budgetDay, budgetWeek].some((value) => value !== null && (value < 0 || value > 1_000_000))) {
    return fail("Budgets must be positive numbers.");
  }
  const voiceLanguage = field(formData, "voiceLanguage") || "en-IN";
  if (!["en-IN", "en-US", "en-GB", "hi-IN", "te-IN"].includes(voiceLanguage)) {
    return fail("Unsupported voice language.");
  }

  const pantry = [
    ...new Set([
      ...formData
        .getAll("pantryStaples")
        .map((value) => (typeof value === "string" ? value.trim().toLowerCase() : ""))
        .filter(Boolean),
      ...field(formData, "customPantry")
        .split(",")
        .map((item) => item.trim().toLowerCase())
        .filter((item) => item.length > 1 && item.length < 40),
    ]),
  ].slice(0, 60);

  const flags = {
    notify_expiry: formData.get("notifyExpiry") ? 1 : 0,
    notify_low_stock: formData.get("notifyLowStock") ? 1 : 0,
    notify_meal: formData.get("notifyMeal") ? 1 : 0,
    notify_shopping: formData.get("notifyShopping") ? 1 : 0,
    notify_recipes: formData.get("notifyRecipes") ? 1 : 0,
  };

  await run(
    `UPDATE user_profiles SET diet = ?, allergies = ?, custom_allergens = ?, missing_limit = ?,
       currency = ?, budget_meal = ?, budget_day = ?, budget_week = ?, voice_language = ?,
       pantry_staples = ?,
       notify_expiry = ?, notify_low_stock = ?, notify_meal = ?, notify_shopping = ?, notify_recipes = ?,
       updated_at = ? WHERE user_id = ?`,
    [
      diet,
      JSON.stringify(selected),
      JSON.stringify(custom),
      missingLimit,
      currency,
      budgetMeal,
      budgetDay,
      budgetWeek,
      voiceLanguage,
      JSON.stringify(pantry),
      flags.notify_expiry,
      flags.notify_low_stock,
      flags.notify_meal,
      flags.notify_shopping,
      flags.notify_recipes,
      new Date().toISOString(),
      user.id,
    ],
  );

  revalidatePath("/settings");
  revalidatePath("/recipes");
  revalidatePath("/dashboard");
  return success("Preferences saved. Recipe recommendations now respect your diet and allergies.");
}

export async function markNotificationReadAction(id: string): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  await run(
    "UPDATE notifications SET read_at = COALESCE(read_at, ?) WHERE id = ? AND user_id = ?",
    [new Date().toISOString(), id, user.id],
  );
  revalidatePath("/notifications");
  return success("Notification marked as read.");
}

export async function markAllNotificationsReadAction(): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  await run(
    "UPDATE notifications SET read_at = COALESCE(read_at, ?) WHERE user_id = ? AND read_at IS NULL",
    [new Date().toISOString(), user.id],
  );
  revalidatePath("/notifications");
  revalidatePath("/", "layout");
  return success("All notifications marked as read.");
}

export async function deleteNotificationAction(id: string): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  await run("DELETE FROM notifications WHERE id = ? AND user_id = ?", [id, user.id]);
  revalidatePath("/notifications");
  revalidatePath("/", "layout");
  return success("Notification dismissed.");
}
