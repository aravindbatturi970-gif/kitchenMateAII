import type { Metadata } from "next";
import { requireAdmin } from "@/lib/guards";
import { getAdminStats, getAdminUsers, loadRecipes } from "@/lib/data";
import { all, one } from "@/lib/db";
import { aiStatus } from "@/lib/ai";
import { formatQuantity } from "@/lib/constants";
import { AdminPanel } from "@/components/admin-panel";

export const metadata: Metadata = { title: "Admin" };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  await requireAdmin();

  const [stats, users, records, categories, feedback, health] = await Promise.all([
    getAdminStats(),
    getAdminUsers(100),
    loadRecipes(true),
    all<{ slug: string; name: string; icon: string; sort: number; usage: number }>(
      `SELECT c.slug, c.name, c.icon, c.sort, COUNT(i.id) AS usage
         FROM ingredient_categories c
         LEFT JOIN ingredients i ON i.category = c.slug
        GROUP BY c.slug ORDER BY c.sort, c.name`,
    ),
    all<{
      id: string;
      message: string;
      status: string;
      created_at: string;
      recipe_name: string | null;
      user_email: string | null;
    }>(
      `SELECT f.id, f.message, f.status, f.created_at, r.name AS recipe_name, u.email AS user_email
         FROM user_feedback f
         LEFT JOIN recipes r ON r.id = f.recipe_id
         LEFT JOIN users u ON u.id = f.user_id
        ORDER BY f.created_at DESC LIMIT 50`,
    ),
    one<{ ok: number }>("SELECT 1 AS ok"),
  ]);

  const recipes = records.map((record) => ({
    id: record.recipe.id,
    slug: record.recipe.slug,
    name: record.recipe.name,
    description: record.recipe.description,
    image: record.recipe.image,
    cuisine: record.recipe.cuisine,
    dietary: record.recipe.dietary,
    mealTypes: record.mealTypes,
    prepMinutes: Number(record.recipe.prep_minutes),
    cookMinutes: Number(record.recipe.cook_minutes),
    difficulty: record.recipe.difficulty,
    servings: Number(record.recipe.servings),
    calories: record.recipe.calories === null ? null : Number(record.recipe.calories),
    protein: record.recipe.protein === null ? null : Number(record.recipe.protein),
    carbs: record.recipe.carbs === null ? null : Number(record.recipe.carbs),
    fat: record.recipe.fat === null ? null : Number(record.recipe.fat),
    fibre: record.recipe.fibre === null ? null : Number(record.recipe.fibre),
    allergens: record.allergens,
    tips: record.tips,
    substitutions: record.substitutions.map((sub) => `${sub.from} -> ${sub.to} | ${sub.note}`),
    costBand: record.recipe.cost_band,
    estCost: record.recipe.est_cost_per_serving === null ? null : Number(record.recipe.est_cost_per_serving),
    isPublished: Number(record.recipe.is_published),
    ingredientsText: record.ingredients
      .map(
        (ingredient) =>
          `${ingredient.name} | ${formatQuantity(Number(ingredient.quantity))} | ${ingredient.unit}${ingredient.optional ? " | optional" : ""}${ingredient.note ? ` | ${ingredient.note}` : ""}`,
      )
      .join("\n"),
    stepsText: record.instructions
      .map((instruction) => `${instruction.text}${instruction.timer_minutes ? ` | ${instruction.timer_minutes}` : ""}`)
      .join("\n"),
  }));

  return (
    <AdminPanel
      stats={stats}
      users={users}
      categories={categories.map((category) => ({ ...category, usage: Number(category.usage) }))}
      feedback={feedback}
      recipes={recipes}
      dbHealthy={Boolean(health?.ok)}
      aiConfigured={aiStatus().configured}
    />
  );
}
