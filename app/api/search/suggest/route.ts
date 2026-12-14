import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { loadRecipes } from "@/lib/data";
import { clientKey, rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ suggestions: [] }, { status: 401 });

  const limit = await rateLimit(clientKey(request, "suggest"), 120, 60_000);
  if (!limit.ok) return NextResponse.json({ suggestions: [] }, { status: 429 });

  const url = new URL(request.url);
  const query = (url.searchParams.get("q") ?? "").trim().toLowerCase();
  if (query.length < 2) return NextResponse.json({ suggestions: [] });

  const records = await loadRecipes();
  const recipes = records
    .filter(
      (record) =>
        record.recipe.name.toLowerCase().includes(query) ||
        record.recipe.cuisine.toLowerCase().includes(query) ||
        record.ingredients.some((ingredient) => ingredient.name.toLowerCase().includes(query)),
    )
    .slice(0, 6)
    .map((record) => ({
      type: "recipe" as const,
      label: record.recipe.name,
      sublabel: `${record.recipe.cuisine} · ${record.recipe.cook_minutes} min`,
      href: `/recipes/${record.recipe.slug}`,
    }));

  const ingredientNames = new Set<string>();
  for (const record of records) {
    for (const ingredient of record.ingredients) {
      if (ingredient.name.toLowerCase().includes(query)) ingredientNames.add(ingredient.name);
    }
  }
  const ingredients = [...ingredientNames].slice(0, 4).map((name) => ({
    type: "ingredient" as const,
    label: name,
    sublabel: "Search recipes with this ingredient",
    href: `/recipes?q=${encodeURIComponent(name)}`,
  }));

  return NextResponse.json({ suggestions: [...recipes, ...ingredients] });
}
