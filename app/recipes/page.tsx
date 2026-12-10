import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ChefHat, Sparkles, UtensilsCrossed } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getMatchedRecipes, loadRecipes, type MatchedRecipe, type RecipeRecord } from "@/lib/data";
import { almostReadyList, cookNowList } from "@/lib/data";
import { RecipeCard } from "@/components/recipe-card";
import { RecipeFilters } from "@/components/recipe-filters";
import { SortSelect } from "@/components/sort-select";
import { EmptyState } from "@/components/ui";

export const metadata: Metadata = { title: "Recipes" };
export const dynamic = "force-dynamic";

const PAGE_SIZE = 12;

type Entry = { record: RecipeRecord; match?: MatchedRecipe["match"] };

export default async function RecipesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  const params = await searchParams;
  const get = (key: string) => {
    const value = params[key];
    return typeof value === "string" ? value : "";
  };

  const values = {
    q: get("q"),
    cuisine: get("cuisine"),
    meal: get("meal"),
    diet: get("diet"),
    maxTime: get("maxTime"),
    maxCalories: get("maxCalories"),
    difficulty: get("difficulty"),
    budget: get("budget"),
    filter: get("filter") || "all",
    sort: get("sort") || "match",
    page: get("page") || "1",
  };

  let entries: Entry[] = [];
  let cookNowCount = 0;
  let almostReadyCount = 0;

  if (user) {
    const { context, recipes } = await getMatchedRecipes(user.id);
    cookNowCount = cookNowList(recipes).length;
    almostReadyCount = almostReadyList(recipes, context.missingLimit).length;
    entries = recipes
      .filter((item) => !item.match.blockedByAllergen && !item.match.blockedByDiet)
      .map((item) => ({ record: item, match: item.match }));
  } else {
    const recipes = await loadRecipes();
    entries = recipes.map((record) => ({ record }));
  }

  const search = values.q.trim().toLowerCase();
  const page = Math.max(1, Number(values.page) || 1);

  let filtered = entries.filter(({ record, match }) => {
    const recipe = record.recipe;
    if (search) {
      const haystack = [
        recipe.name,
        recipe.description,
        recipe.cuisine,
        ...record.ingredients.map((ingredient) => ingredient.name),
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    if (values.cuisine && recipe.cuisine !== values.cuisine) return false;
    if (values.meal && !record.mealTypes.includes(values.meal)) return false;
    if (values.diet && recipe.dietary !== values.diet) return false;
    if (values.difficulty && recipe.difficulty !== values.difficulty) return false;
    if (values.budget && recipe.cost_band !== values.budget) return false;
    if (values.maxTime && recipe.prep_minutes + recipe.cook_minutes > Number(values.maxTime)) return false;
    if (values.maxCalories && Number(recipe.calories ?? 0) > Number(values.maxCalories)) return false;
    if (values.filter === "cook-now" && !match?.canCook) return false;
    if (values.filter === "almost-ready" && !(match && !match.canCook && match.missingCount > 0)) return false;
    return true;
  });

  filtered = [...filtered].sort((a, b) => {
    if (values.sort === "time") {
      const aTime = a.record.recipe.prep_minutes + a.record.recipe.cook_minutes;
      const bTime = b.record.recipe.prep_minutes + b.record.recipe.cook_minutes;
      return aTime - bTime;
    }
    if (values.sort === "calories") {
      return Number(a.record.recipe.calories ?? 0) - Number(b.record.recipe.calories ?? 0);
    }
    if (values.sort === "name") return a.record.recipe.name.localeCompare(b.record.recipe.name);
    if (a.match && b.match) {
      return (
        Number(b.match.canCook) - Number(a.match.canCook) ||
        b.match.ratio - a.match.ratio ||
        a.match.missingCount - b.match.missingCount
      );
    }
    return a.record.recipe.name.localeCompare(b.record.recipe.name);
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const cuisines = [...new Set(entries.map((entry) => entry.record.recipe.cuisine))].sort();

  const baseQuery = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (key !== "page" && value && value !== "all" && value !== "match") baseQuery.set(key, value);
  }
  const pageHref = (target: number) => {
    const query = new URLSearchParams(baseQuery);
    if (values.filter !== "all") query.set("filter", values.filter);
    query.set("page", String(target));
    return `/recipes?${query.toString()}`;
  };
  const filterHref = (filter: string) => {
    const query = new URLSearchParams(baseQuery);
    if (filter !== "all") query.set("filter", filter);
    return `/recipes?${query.toString()}`;
  };

  return (
    <div className="container-page space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Recipe library</p>
          <h1 className="mt-1 text-3xl">Find your next meal</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            {user
              ? `${cookNowCount} recipes are fully covered by your kitchen and ${almostReadyCount} are almost ready.`
              : "Browse complete recipes with ingredient quantities, steps, nutrition estimates and substitutions. Log in to see what your kitchen already covers."}
          </p>
        </div>
        {!user && (
          <div className="flex gap-2">
            <Link href="/register" className="btn btn-primary btn-sm">
              Create account
            </Link>
            <Link href="/login" className="btn btn-outline btn-sm">
              Log in
            </Link>
          </div>
        )}
      </header>

      {user && (
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { value: "all", label: "All recipes" },
            { value: "cook-now", label: `Cook Now (${cookNowCount})` },
            { value: "almost-ready", label: `Almost Ready (${almostReadyCount})` },
          ].map((chip) => (
            <Link
              key={chip.value}
              href={filterHref(chip.value)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                values.filter === chip.value
                  ? "border-brand bg-brand-soft text-brand-strong dark:text-brand"
                  : "border-line bg-card text-muted hover:text-ink"
              }`}
            >
              {chip.label}
            </Link>
          ))}
          <form method="get" action="/recipes" className="ml-auto">
            <input type="hidden" name="filter" value={values.filter} />
            {values.q && <input type="hidden" name="q" value={values.q} />}
            <label className="sr-only" htmlFor="recipe-sort">
              Sort recipes
            </label>
            <SortSelect defaultValue={values.sort} />
          </form>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <RecipeFilters cuisines={cuisines} values={values} signedIn={Boolean(user)} />
          {!user && (
            <div className="card mt-4 bg-brand-soft p-4">
              <p className="text-sm font-semibold">Cook with what you have</p>
              <p className="mt-1 text-xs text-muted">
                Create an account to see ingredient-level matching, allergies and expiry-aware suggestions.
              </p>
              <Link href="/register" className="btn btn-primary btn-sm mt-3 w-full">
                Get started free
              </Link>
            </div>
          )}
        </aside>

        <div>
          <p className="mb-3 text-sm text-muted">
            {filtered.length} recipe{filtered.length === 1 ? "" : "s"} found
            {values.filter === "cook-now" ? " · fully covered by your kitchen" : ""}
            {values.filter === "almost-ready" ? " · few missing ingredients" : ""}
          </p>

          {pageItems.length === 0 ? (
            <EmptyState
              icon={<UtensilsCrossed size={20} aria-hidden />}
              title="No recipes match those filters"
              description="Try removing a filter or searching for a different ingredient. Your saved recipes are always available in Favourites."
              action={
                <Link href="/recipes" className="btn btn-outline btn-sm">
                  Clear filters
                </Link>
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {pageItems.map(({ record, match }) => (
                <RecipeCard key={record.recipe.id} recipe={record.recipe} match={match} />
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <nav className="mt-6 flex items-center justify-between gap-3" aria-label="Recipe pages">
              {currentPage > 1 ? (
                <Link href={pageHref(currentPage - 1)} className="btn btn-outline btn-sm">
                  <ArrowLeft size={14} aria-hidden /> Previous
                </Link>
              ) : (
                <span />
              )}
              <p className="text-xs text-muted">
                Page {currentPage} of {totalPages}
              </p>
              {currentPage < totalPages ? (
                <Link href={pageHref(currentPage + 1)} className="btn btn-outline btn-sm">
                  Next <ArrowRight size={14} aria-hidden />
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}

          {user && filtered.length === 0 && values.filter === "cook-now" && (
            <div className="card mt-4 flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft text-brand-strong dark:text-brand">
                  <ChefHat size={17} aria-hidden />
                </span>
                <p className="text-sm text-muted">
                  No complete matches yet. Add ingredients or confirm pantry staples to unlock more.
                </p>
              </div>
              <Link href="/kitchen?add=1" className="btn btn-primary btn-sm">
                <Sparkles size={14} aria-hidden /> Add ingredients
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
