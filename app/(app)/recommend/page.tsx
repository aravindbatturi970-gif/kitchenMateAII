import type { Metadata } from "next";
import Link from "next/link";
import { ChefHat, Sparkles, UtensilsCrossed } from "lucide-react";
import { requireUser } from "@/lib/guards";
import { getUserContext, listInventory } from "@/lib/data";
import { aiStatus } from "@/lib/ai";
import { recommendForPantry, type ChefResult, type Recommendation } from "@/lib/chef";
import { IngredientPicker } from "@/components/ingredient-picker";
import { RecommendCard } from "@/components/recommend-card";
import { AiChefIdeas } from "@/components/ai-chef-ideas";
import { EmptyState } from "@/components/ui";
import { formatQuantity } from "@/lib/constants";

export const metadata: Metadata = { title: "Chef Mode" };
export const dynamic = "force-dynamic";

type Params = { ingredients?: string; diet?: string; meal?: string; quick?: string; healthy?: string };

const EXAMPLES = [
  { text: "Rice, milk, sugar", href: "/recommend?ingredients=Rice%2C%20milk%2C%20sugar" },
  { text: "Potato, onion, tomato", href: "/recommend?ingredients=Potato%2C%20onion%2C%20tomato" },
  { text: "Egg, bread, butter", href: "/recommend?ingredients=Egg%2C%20bread%2C%20butter" },
  { text: "Banana, milk, oats", href: "/recommend?ingredients=Banana%2C%20milk%2C%20oats" },
  { text: "Chicken, rice, spices", href: "/recommend?ingredients=Chicken%2C%20rice%2C%20onion%2C%20tomato" },
  { text: "Paneer, capsicum, onion", href: "/recommend?ingredients=Paneer%2C%20capsicum%2C%20onion" },
];

function countBySource(result: ChefResult, source: Recommendation["source"]): number {
  return result.groups.reduce((count, group) => count + group.items.filter((item) => item.source === source).length, 0);
}

export default async function RecommendPage({ searchParams }: { searchParams: Promise<Params> }) {
  const user = await requireUser();
  const params = await searchParams;
  const chips = (params.ingredients ?? "")
    .split(",")
    .map((chip) => chip.trim())
    .filter(Boolean)
    .slice(0, 40);
  const filters = {
    diet: (params.diet ?? "").trim(),
    meal: (params.meal ?? "").trim(),
    quick: params.quick === "1",
    healthy: params.healthy === "1",
  };

  const [context, inventory, status] = await Promise.all([
    getUserContext(user.id),
    listInventory(user.id),
    Promise.resolve(aiStatus()),
  ]);

  const result =
    chips.length > 0
      ? await recommendForPantry({
          text: chips.join(", "),
          allergies: context.allergies,
          pantryStaples: context.pantryStaples,
          filters: {
            diet: filters.diet || context.diet,
            meal: filters.meal || null,
            quick: filters.quick,
            healthy: filters.healthy,
          },
        })
      : null;

  const inventoryNames = [...new Set(inventory.filter((item) => !item.expiry_date || item.expiry_date >= new Date().toISOString().slice(0, 10)).map((item) => item.name))];
  const effectiveDiet = filters.diet || context.diet;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header>
        <p className="eyebrow">
          <ChefHat size={13} aria-hidden /> Chef Mode
        </p>
        <h1 className="mt-1 text-3xl">Cook with what you have</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          Type any ingredients. The chef reads your pantry, finds the best dishes in your recipe library, and drafts practical
          new dishes when the library has no match.
        </p>
      </header>

      <IngredientPicker initial={chips} inventory={inventoryNames} filters={filters} profileDiet={context.diet} />

      {!result ? (
        <section className="space-y-4">
          <EmptyState
            icon={<UtensilsCrossed size={20} aria-hidden />}
            title="Add ingredients to see dishes"
            description="Start with three or four things you have. The chef also accepts one ingredient, leftovers, quantities and ingredient names in Hindi or Telugu."
          />
          <div className="card p-4">
            <h2 className="text-sm font-bold">Try a combination</h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {EXAMPLES.map((example) => (
                <Link
                  key={example.text}
                  href={example.href}
                  className="rounded-full border border-line bg-surface-2 px-3 py-1.5 text-xs font-medium text-muted hover:border-brand hover:text-brand"
                >
                  {example.text}
                </Link>
              ))}
            </div>
          </div>
        </section>
      ) : (
        <>
          <section className="grid gap-3 sm:grid-cols-3">
            <div className="card p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Ingredients read</p>
              <p className="stat-number mt-1">{result.parsed.length}</p>
              <p className="mt-1 text-xs text-muted">
                {result.duplicates.length > 0 ? `${result.duplicates.length} repeat merged` : "No repeats"}
              </p>
            </div>
            <div className="card p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Dishes suggested</p>
              <p className="stat-number mt-1">{result.total}</p>
              <p className="mt-1 text-xs text-muted">From {result.considered} recipes and chef drafts</p>
            </div>
            <div className="card p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Chef drafts</p>
              <p className="stat-number mt-1">{countBySource(result, "chef")}</p>
              <p className="mt-1 text-xs text-muted">Made from your exact ingredients</p>
            </div>
          </section>

          <section className="card p-4">
            <h2 className="text-sm font-bold">What the chef read</h2>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {result.parsed.map((item) => (
                <li key={item.canonical} className="chip">
                  {item.quantity !== null ? `${formatQuantity(item.quantity)} ${item.unit} ` : ""}
                  {item.label}
                  {!item.matched ? <span className="text-[0.65rem] opacity-80"> (unclear)</span> : null}
                </li>
              ))}
            </ul>
            {result.unresolved.length > 0 && (
              <p className="mt-2 text-xs text-warn">
                Not recognised: {result.unresolved.join(", ")}. Check the spelling, or use a common English name.
              </p>
            )}
            {result.duplicates.length > 0 && <p className="mt-1 text-xs text-muted">Repeated items merged: {[...new Set(result.duplicates)].join(", ")}.</p>}
            {result.chefNote && <p className="mt-2 text-xs text-muted">{result.chefNote}</p>}
          </section>

          {result.total === 0 ? (
            <EmptyState
              icon={<ChefHat size={20} aria-hidden />}
              title="No practical dish yet"
              description="Try fewer filters or one more base ingredient, such as rice, bread, flour or a dal. The chef will not force a bad combination."
              action={
                <Link href={`/recommend?ingredients=${encodeURIComponent(chips.join(","))}`} className="btn btn-outline btn-sm">
                  Clear filters
                </Link>
              }
            />
          ) : (
            result.groups
              .filter((group) => group.items.length > 0)
              .map((group) => (
                <section key={group.key} aria-labelledby={`group-${group.key}`}>
                  <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <h2 id={`group-${group.key}`} className="text-lg font-semibold">
                        {group.title}
                      </h2>
                      <p className="mt-0.5 text-sm text-muted">{group.description}</p>
                    </div>
                    <span className="badge badge-neutral">{group.items.length}</span>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {group.items.map((recipe) => (
                      <RecommendCard key={recipe.key} recipe={recipe} />
                    ))}
                  </div>
                </section>
              ))
          )}

          {status.configured && (
            <AiChefIdeas ingredients={result.parsed.map((item) => item.label)} diet={effectiveDiet} />
          )}

          <p className="flex items-start gap-2 text-xs text-muted">
            <Sparkles size={14} className="mt-0.5 shrink-0" aria-hidden /> Chef drafts use common cooking methods and safe temperatures.
            Check allergens yourself. Nutrition values in the library are estimates, not medical advice.
          </p>
        </>
      )}
    </div>
  );
}
