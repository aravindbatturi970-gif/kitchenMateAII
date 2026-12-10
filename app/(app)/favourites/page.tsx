import type { Metadata } from "next";
import Link from "next/link";
import { Heart } from "lucide-react";
import { requireUser } from "@/lib/guards";
import { getFavouriteIds, getMatchedRecipes } from "@/lib/data";
import { RecipeCard } from "@/components/recipe-card";
import { EmptyState } from "@/components/ui";
import { Search } from "lucide-react";

export const metadata: Metadata = { title: "Favourites" };
export const dynamic = "force-dynamic";

export default async function FavouritesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireUser();
  const params = await searchParams;
  const query = (params.q ?? "").trim().toLowerCase();
  const [favouriteIds, { recipes }] = await Promise.all([getFavouriteIds(user.id), getMatchedRecipes(user.id)]);

  const favourites = recipes
    .filter((item) => favouriteIds.has(item.recipe.id))
    .filter(
      (item) =>
        !query ||
        item.recipe.name.toLowerCase().includes(query) ||
        item.recipe.cuisine.toLowerCase().includes(query) ||
        item.recipe.dietary.includes(query),
    );

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Library</p>
          <h1 className="mt-1 text-3xl">Saved recipes</h1>
          <p className="mt-1 text-sm text-muted">
            {favouriteIds.size} recipe{favouriteIds.size === 1 ? "" : "s"} saved. Match badges reflect your
            kitchen right now.
          </p>
        </div>
        <form method="get" action="/favourites" className="relative">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <label className="sr-only" htmlFor="favourites-search">
            Search favourites
          </label>
          <input id="favourites-search" name="q" defaultValue={params.q ?? ""} className="input pl-9" placeholder="Search saved recipes" />
        </form>
      </header>

      {favourites.length === 0 ? (
        <EmptyState
          icon={<Heart size={20} aria-hidden />}
          title={favouriteIds.size === 0 ? "No saved recipes yet" : "Nothing matches that search"}
          description={
            favouriteIds.size === 0
              ? "Open any recipe and tap Save to favourites to build your own cookbook."
              : "Try a different word, or clear the search."
          }
          action={
            <Link href={favouriteIds.size === 0 ? "/recipes" : "/favourites"} className="btn btn-primary btn-sm">
              {favouriteIds.size === 0 ? "Browse recipes" : "Clear search"}
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {favourites.map((item) => (
            <RecipeCard key={item.recipe.id} recipe={item.recipe} match={item.match} />
          ))}
        </div>
      )}
    </div>
  );
}
