import type { Metadata } from "next";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { requireUser } from "@/lib/guards";
import { almostReadyList, cookNowList, getCookingHistory, getMatchedRecipes } from "@/lib/data";
import { HistoryList } from "@/components/history-list";
import { RecipeCard } from "@/components/recipe-card";

export const metadata: Metadata = { title: "Cooking History" };
export const dynamic = "force-dynamic";

export default async function HistoryPage() {
  const user = await requireUser();
  const [history, { recipes }] = await Promise.all([getCookingHistory(user.id, 60), getMatchedRecipes(user.id)]);
  const recentIds = new Set(history.slice(0, 5).map((entry) => entry.recipe_id));
  const recommendations = [...cookNowList(recipes), ...almostReadyList(recipes, 4)]
    .filter((item) => !recentIds.has(item.recipe.id))
    .slice(0, 4);

  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">Library</p>
        <h1 className="mt-1 text-3xl">Cooking history</h1>
        <p className="mt-1 text-sm text-muted">
          What you have cooked, how you rated it and any notes. Recent meals are avoided in recommendations.
        </p>
      </header>

      <HistoryList
        entries={history}
        emptyAction={
          <Link href="/recipes?filter=cook-now" className="btn btn-primary btn-sm">
            Find something to cook
          </Link>
        }
      />

      {recommendations.length > 0 && (
        <section>
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold">
            <Sparkles size={17} aria-hidden /> Something different
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {recommendations.map((item) => (
              <RecipeCard key={item.recipe.id} recipe={item.recipe} match={item.match} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
