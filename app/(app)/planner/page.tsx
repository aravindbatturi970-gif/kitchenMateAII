import type { Metadata } from "next";
import { requireUser } from "@/lib/guards";
import { almostReadyList, cookNowList, getMatchedRecipes, getMealsBetween } from "@/lib/data";
import { addDaysIso, todayIso } from "@/lib/constants";
import { PlannerBoard } from "@/components/planner-board";

export const metadata: Metadata = { title: "Meal Planner" };
export const dynamic = "force-dynamic";

function startOfWeek(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  const day = date.getUTCDay();
  date.setUTCDate(date.getUTCDate() - ((day + 6) % 7));
  return date.toISOString().slice(0, 10);
}

export default async function PlannerPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const user = await requireUser();
  const params = await searchParams;
  const today = todayIso();
  const weekStart = startOfWeek(params.week ?? today);
  const weekEnd = addDaysIso(weekStart, 6);

  const [meals, { recipes }] = await Promise.all([
    getMealsBetween(user.id, weekStart, weekEnd),
    getMatchedRecipes(user.id),
  ]);

  const plannedIds = new Set(meals.map((meal) => meal.recipe_id));
  const suggestionsPool = [...cookNowList(recipes), ...almostReadyList(recipes, 5)]
    .filter((item) => !plannedIds.has(item.recipe.id))
    .slice(0, 6)
    .map((item) => ({
      id: item.recipe.id,
      name: item.recipe.name,
      dietary: item.recipe.dietary,
      image: item.recipe.image,
    }));

  return (
    <PlannerBoard
      weekStart={weekStart}
      today={today}
      meals={meals}
      recipes={recipes.map((item) => ({
        id: item.recipe.id,
        name: item.recipe.name,
        dietary: item.recipe.dietary,
        image: item.recipe.image,
      }))}
      suggestions={suggestionsPool}
    />
  );
}
