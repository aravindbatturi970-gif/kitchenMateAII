import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ChefHat,
  Clock,
  Flame,
  Gauge,
  Info,
  Leaf,
  Timer,
  Users,
  Utensils,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getRecipeBySlug, recordRecipeView } from "@/lib/data";
import { one } from "@/lib/db";
import { formatMinutes, titleCase } from "@/lib/constants";
import { RecipeDetailClient } from "@/components/recipe-detail-client";
import { RecipeVideoLink } from "@/components/recipe-video-link";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const recipe = await getRecipeBySlug(slug, null);
  if (!recipe) return { title: "Recipe not found" };
  return {
    title: recipe.recipe.name,
    description: recipe.recipe.description,
  };
}

const CURRENCY_SYMBOLS: Record<string, string> = { INR: "₹", USD: "$", EUR: "€", GBP: "£", AED: "د.إ" };

export default async function RecipeDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await getCurrentUser();
  const record = await getRecipeBySlug(slug, user?.id ?? null);
  if (!record) notFound();

  if (user) await recordRecipeView(user.id, record.recipe.id);
  const favourite = user
    ? Boolean(
        await one<{ recipe_id: string }>("SELECT recipe_id FROM favourites WHERE user_id = ? AND recipe_id = ?", [
          user.id,
          record.recipe.id,
        ]),
      )
    : false;

  const recipe = record.recipe;
  const totalMinutes = recipe.prep_minutes + recipe.cook_minutes;
  const currency = CURRENCY_SYMBOLS[user?.role ? "INR" : "INR"] ?? "₹";
  const nutrition = [
    { label: "Calories", value: `${Math.round(Number(recipe.calories ?? 0))} kcal` },
    { label: "Protein", value: `${Number(recipe.protein ?? 0)} g` },
    { label: "Carbohydrates", value: `${Number(recipe.carbs ?? 0)} g` },
    { label: "Fat", value: `${Number(recipe.fat ?? 0)} g` },
    { label: "Fibre", value: `${Number(recipe.fibre ?? 0)} g` },
    { label: "Serving size", value: "1 plate" },
  ];

  return (
    <div className="container-page space-y-6">
      <nav aria-label="Breadcrumb" className="text-xs text-muted">
        <Link href="/recipes" className="hover:text-brand">
          Recipes
        </Link>
        <span className="divider-dot" />
        <span className="text-ink">{recipe.name}</span>
      </nav>

      <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="card overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={recipe.image}
            alt={recipe.name}
            width={1184}
            height={880}
            className="aspect-[4/3] w-full object-cover"
          />
        </div>

        <div className="flex flex-col justify-center">
          <div className="flex flex-wrap gap-1.5">
            <span className="chip">{recipe.cuisine}</span>
            <span className="chip">{titleCase(recipe.dietary.replace("-", " "))}</span>
            <span className="badge badge-neutral">{titleCase(recipe.difficulty)}</span>
            {record.mealTypes.map((meal) => (
              <span key={meal} className="badge badge-neutral">
                {titleCase(meal)}
              </span>
            ))}
          </div>
          <h1 className="mt-3 text-3xl sm:text-4xl">{recipe.name}</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">{recipe.description}</p>

          <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Prep", value: formatMinutes(recipe.prep_minutes), Icon: Timer },
              { label: "Cook", value: formatMinutes(recipe.cook_minutes), Icon: Clock },
              { label: "Total", value: formatMinutes(totalMinutes), Icon: Gauge },
              { label: "Serves", value: `${recipe.servings}`, Icon: Users },
            ].map(({ label, value, Icon }) => (
              <div key={label} className="rounded-xl border border-line bg-surface-2 p-2.5">
                <dt className="flex items-center gap-1 text-[0.65rem] font-bold uppercase tracking-[0.1em] text-muted">
                  <Icon size={12} aria-hidden /> {label}
                </dt>
                <dd className="mt-1 text-sm font-semibold">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted">
            <span className="inline-flex items-center gap-1">
              <Flame size={13} aria-hidden /> {Math.round(Number(recipe.calories ?? 0))} kcal per serving
            </span>
            <span className="divider-dot" />
            <span>≈ {currency}{Math.round(Number(recipe.est_cost_per_serving ?? 0))} per serving</span>
            <span className="badge badge-neutral">{titleCase(recipe.cost_band)}</span>
          </div>
          <p className="mt-1 text-[0.7rem] text-muted">
            Nutrition and cost are estimates; prices vary by location and store.
          </p>

          <Link href={`/cook/${recipe.slug}`} className="btn btn-primary mt-4 w-full sm:w-auto">
            <ChefHat size={16} aria-hidden /> Open cooking mode
          </Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <RecipeDetailClient
            recipeId={recipe.id}
            slug={recipe.slug}
            baseServings={recipe.servings}
            ingredients={record.ingredients.map((ingredient) => ({
              id: ingredient.id,
              name: ingredient.name,
              canonical: ingredient.canonical,
              quantity: Number(ingredient.quantity),
              unit: ingredient.unit,
              note: ingredient.note,
              optional: ingredient.optional,
            }))}
            match={record.match}
            favourite={favourite}
            signedIn={Boolean(user)}
          />
        </div>

        <div className="space-y-5">
          <section className="card p-5">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <Utensils size={18} aria-hidden /> Step-by-step instructions
            </h2>
            <ol className="mt-4 space-y-4">
              {record.instructions.map((instruction) => (
                <li key={instruction.step} className="flex gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-brand-strong dark:text-brand">
                    {instruction.step}
                  </span>
                  <div>
                    <p className="text-sm leading-relaxed">{instruction.text}</p>
                    {instruction.timer_minutes ? (
                      <span className="mt-1 inline-flex items-center gap-1 text-xs text-muted">
                        <Timer size={12} aria-hidden /> Suggested timer: {instruction.timer_minutes} min
                      </span>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="card p-5">
            <h2 className="text-lg font-semibold">Approximate nutrition</h2>
            <p className="text-xs text-muted">Per serving, estimated from typical ingredient values. Not medical advice.</p>
            <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {nutrition.map((item) => (
                <div key={item.label} className="rounded-xl border border-line bg-surface-2 p-2.5">
                  <dt className="text-[0.65rem] font-bold uppercase tracking-[0.08em] text-muted">{item.label}</dt>
                  <dd className="mt-0.5 text-sm font-semibold">{item.value}</dd>
                </div>
              ))}
            </dl>
          </section>

          {record.allergens.length > 0 && (
            <section className="card border-warn/40 p-5">
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <AlertTriangle size={17} className="text-warn" aria-hidden /> Allergens
              </h2>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {record.allergens.map((allergen) => (
                  <span key={allergen} className="badge badge-warn">
                    {allergen}
                  </span>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted">
                Ingredient labels and kitchen environments can carry cross-contamination risk. If someone has a
                severe allergy, verify every ingredient package and preparation surface.
              </p>
            </section>
          )}

          <div className="grid gap-5 sm:grid-cols-2">
            <section className="card p-5">
              <h2 className="flex items-center gap-2 text-base font-semibold">
                <Leaf size={16} aria-hidden /> Cooking tips
              </h2>
              <ul className="mt-2 space-y-2 text-sm text-muted">
                {record.tips.map((tip) => (
                  <li key={tip} className="flex gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" aria-hidden />
                    {tip}
                  </li>
                ))}
              </ul>
            </section>

            <section className="card p-5">
              <h2 className="flex items-center gap-2 text-base font-semibold">
                <Info size={16} aria-hidden /> Substitutions
              </h2>
              <ul className="mt-2 space-y-2.5 text-sm">
                {record.substitutions.map((substitution) => (
                  <li key={`${substitution.from}-${substitution.to}`}>
                    <p className="font-medium">
                      {substitution.from} <span className="text-muted">→</span> {substitution.to}
                    </p>
                    <p className="text-xs text-muted">{substitution.note}</p>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section className="card p-5">
            <h2 className="text-base font-semibold">More from {recipe.cuisine}</h2>
            <Link href={`/recipes?cuisine=${encodeURIComponent(recipe.cuisine)}`} className="btn btn-outline btn-sm mt-2">
              Browse {recipe.cuisine} recipes
            </Link>
          </section>
        </div>
      </div>

      <RecipeVideoLink name={recipe.name} cuisine={recipe.cuisine} />
    </div>
  );
}
