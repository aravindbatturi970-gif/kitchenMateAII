"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { ensureDb, one, run } from "@/lib/db";
import { getMealsBetween } from "@/lib/data";
import { fail, field, numericField, success, type ActionState } from "@/lib/action-utils";
import { addMissingItemsFromPlan } from "./shopping";
import { addDaysIso } from "@/lib/constants";

const MEALS = new Set(["breakfast", "lunch", "snacks", "dinner"]);

export async function setMealPlanAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await ensureDb();
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  const date = field(formData, "date");
  const mealType = field(formData, "mealType");
  const recipeId = field(formData, "recipeId");
  const servings = Math.max(1, Math.min(20, numericField(formData, "servings") ?? 2));

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail("Choose a valid date.");
  if (!MEALS.has(mealType)) return fail("Choose a meal type.");
  const recipe = await one<{ id: string; name: string }>("SELECT id, name FROM recipes WHERE id = ?", [recipeId]);
  if (!recipe) return fail("Choose a recipe.");

  await run(
    `INSERT INTO meal_plans (id, user_id, plan_date, meal_type, recipe_id, servings)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, plan_date, meal_type) DO UPDATE SET
       recipe_id = excluded.recipe_id, servings = excluded.servings, created_at = datetime('now')`,
    [randomUUID(), user.id, date, mealType, recipeId, servings],
  );
  revalidatePath("/planner");
  revalidatePath("/dashboard");
  return success(`${recipe.name} planned for ${mealType} on ${date}.`);
}

export async function removeMealPlanAction(id: string): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  await run("DELETE FROM meal_plans WHERE id = ? AND user_id = ?", [id, user.id]);
  revalidatePath("/planner");
  revalidatePath("/dashboard");
  return success("Meal removed from the plan.");
}

export async function generatePlanShoppingListAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  const weekStart = field(formData, "weekStart");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(weekStart)) return fail("Invalid week.");
  const weekEnd = addDaysIso(weekStart, 6);
  const meals = await getMealsBetween(user.id, weekStart, weekEnd);
  if (meals.length === 0) return fail("No meals planned for this week yet. Add a few recipes first.");

  const result = await addMissingItemsFromPlan(
    user.id,
    meals.map((meal) => ({ slug: meal.recipe_slug ?? "", servings: meal.servings })),
    `Plan shopping · ${weekStart}`,
  );
  revalidatePath("/shopping");
  if (result.added === 0) {
    return success("Your kitchen already covers every planned recipe this week.");
  }
  return success(
    `Created a shopping list with ${result.added} missing ingredient${result.added === 1 ? "" : "s"} for this week.`,
    { link: "/shopping" },
  );
}
