import type { Metadata } from "next";
import Link from "next/link";
import { Carrot, Search as SearchIcon, UtensilsCrossed } from "lucide-react";
import { requireUser } from "@/lib/guards";
import { getMatchedRecipes, listInventory } from "@/lib/data";
import { RecipeCard } from "@/components/recipe-card";
import { SearchBox } from "@/components/search-box";
import { EmptyState } from "@/components/ui";
import { formatQuantity } from "@/lib/constants";

export const metadata: Metadata = { title: "Search" };
export const dynamic = "force-dynamic";

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireUser();
  const params = await searchParams;
  const query = (params.q ?? "").trim();
  const normalized = query.toLowerCase();

  const [{ recipes }, inventory] = await Promise.all([getMatchedRecipes(user.id), listInventory(user.id)]);

  const recipeMatches = normalized
    ? recipes
        .filter(
          (item) =>
            !item.match.blockedByAllergen &&
            !item.match.blockedByDiet &&
            (item.recipe.name.toLowerCase().includes(normalized) ||
              item.recipe.cuisine.toLowerCase().includes(normalized) ||
              item.recipe.description.toLowerCase().includes(normalized) ||
              item.ingredients.some((ingredient) => ingredient.name.toLowerCase().includes(normalized)) ||
              item.mealTypes.some((meal) => meal.includes(normalized)) ||
              item.recipe.dietary.includes(normalized)),
        )
        .slice(0, 12)
    : [];

  const ingredientMatches = normalized
    ? inventory.filter((item) => item.name.toLowerCase().includes(normalized)).slice(0, 12)
    : [];

  const cuisines = [...new Set(recipes.map((item) => item.recipe.cuisine))];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <p className="eyebrow">Search & discovery</p>
        <h1 className="mt-1 text-3xl">Find anything in your kitchen</h1>
        <p className="mt-1 text-sm text-muted">
          Recipe names, ingredients, cuisines, meal types and dietary labels — plus what is already in stock.
        </p>
      </header>

      <div className="card p-4">
        <SearchBox initialQuery={query} />
        <div className="mt-3 flex flex-wrap gap-1.5">
          {cuisines.map((cuisine) => (
            <Link
              key={cuisine}
              href={`/recipes?cuisine=${encodeURIComponent(cuisine)}`}
              className="rounded-full border border-line bg-surface-2 px-2.5 py-1 text-xs font-medium text-muted hover:border-brand hover:text-brand"
            >
              {cuisine}
            </Link>
          ))}
        </div>
      </div>

      {!query ? (
        <EmptyState
          icon={<SearchIcon size={20} aria-hidden />}
          title="Start typing to search"
          description="Try “paneer”, “15 minute breakfast”, “South Indian” or an ingredient you need to use up."
        />
      ) : (
        <>
          <section>
            <h2 className="mb-3 text-lg font-semibold">
              Recipes matching “{query}” <span className="text-sm font-normal text-muted">({recipeMatches.length})</span>
            </h2>
            {recipeMatches.length === 0 ? (
              <EmptyState
                compact
                icon={<UtensilsCrossed size={18} aria-hidden />}
                title="No recipes found"
                description="Try a shorter search, or clear the recipe filters on the library page."
                action={
                  <Link href="/recipes" className="btn btn-outline btn-sm">
                    Browse all recipes
                  </Link>
                }
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {recipeMatches.map((item) => (
                  <RecipeCard key={item.recipe.id} recipe={item.recipe} match={item.match} />
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold">
              In your kitchen <span className="text-sm font-normal text-muted">({ingredientMatches.length})</span>
            </h2>
            {ingredientMatches.length === 0 ? (
              <EmptyState
                compact
                icon={<Carrot size={18} aria-hidden />}
                title="No matching ingredients in your inventory"
                description="Add it to your kitchen to improve recipe matching."
                action={
                  <Link href="/kitchen?add=1" className="btn btn-outline btn-sm">
                    Add ingredient
                  </Link>
                }
              />
            ) : (
              <ul className="card divide-y divide-line">
                {ingredientMatches.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 p-3.5">
                    <div>
                      <p className="text-sm font-semibold">{item.name}</p>
                      <p className="text-xs text-muted">
                        {formatQuantity(Number(item.quantity))} {item.unit}
                        {item.expiry_date ? ` · expires ${item.expiry_date}` : ""}
                      </p>
                    </div>
                    <Link href="/kitchen" className="btn btn-outline btn-sm">
                      Manage
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
