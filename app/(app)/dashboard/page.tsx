import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarDays,
  Carrot,
  ChefHat,
  Clock,
  Heart,
  Mic,
  Plus,
  ShoppingBasket,
  Sparkles,
  UtensilsCrossed,
} from "lucide-react";
import { requireUser } from "@/lib/guards";
import { getDashboard } from "@/lib/data";
import { greeting, formatQuantity } from "@/lib/constants";
import { RecipeCard } from "@/components/recipe-card";
import { EmptyState, Progress, SectionHeading, StatCard } from "@/components/ui";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

const QUICK_ACTIONS = [
  { href: "/kitchen?add=1", label: "Add ingredient", Icon: Plus },
  { href: "/kitchen?scan=1", label: "Scan ingredients", Icon: ChefHat },
  { href: "/kitchen?voice=1", label: "Speak ingredients", Icon: Mic },
  { href: "/recipes?filter=cook-now", label: "Find recipes", Icon: UtensilsCrossed },
  { href: "/planner", label: "Plan meals", Icon: CalendarDays },
  { href: "/shopping", label: "Shopping list", Icon: ShoppingBasket },
];

export default async function DashboardPage() {
  const user = await requireUser();
  const data = await getDashboard(user.id);
  const name = data.context.profile.display_name.split(" ")[0] || "chef";

  return (
    <div className="space-y-8">
      <section className="hero-panel grain p-6 sm:p-8">
        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/70">
              {greeting()} · {new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}
            </p>
            <h1 className="mt-2 text-3xl text-white sm:text-4xl">
              {greeting()}, {name}! What are we cooking today?
            </h1>
            <p className="mt-2 max-w-xl text-sm text-white/80">
              {data.cookNow.length > 0
                ? `${data.cookNow.length} recipe${data.cookNow.length === 1 ? "" : "s"} can be cooked with what you have right now.`
                : "Add a few ingredients and KitchenMate will find recipes you can cook immediately."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/recipes?filter=cook-now" className="btn bg-white text-[#0e5a37] hover:bg-white/90">
              <Sparkles size={16} aria-hidden /> Cook Now
            </Link>
            <Link href="/kitchen?add=1" className="btn border-white/40 text-white hover:bg-white/10">
              <Plus size={16} aria-hidden /> Add ingredient
            </Link>
          </div>
        </div>
      </section>

      <section aria-label="Kitchen statistics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Kitchen ingredients" value={data.inventory.length} hint="Items you have confirmed" icon={<Carrot size={15} aria-hidden />} href="/kitchen" />
        <StatCard label="Available recipes" value={data.cookNow.length} hint="Cook Now matches" icon={<ChefHat size={15} aria-hidden />} href="/recipes?filter=cook-now" />
        <StatCard label="Saved recipes" value={data.savedCount} hint="Your favourites" icon={<Heart size={15} aria-hidden />} href="/favourites" />
        <StatCard
          label="Nearing expiry"
          value={data.expiringSoon.length}
          hint={data.expired.length > 0 ? `${data.expired.length} already expired` : "Use these next"}
          tone="warn"
          icon={<AlertTriangle size={15} aria-hidden />}
          href="/kitchen?filter=expiring"
        />
        <StatCard label="Shopping items" value={data.shoppingCount} hint="Still to buy" icon={<ShoppingBasket size={15} aria-hidden />} href="/shopping" />
      </section>

      <section className="card p-4 sm:p-5">
        <SectionHeading eyebrow="Quick actions" title="Jump straight in" />
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6">
          {QUICK_ACTIONS.map(({ href, label, Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex flex-col items-start gap-2 rounded-2xl border border-line bg-surface-2 p-3.5 text-sm font-semibold transition hover:-translate-y-0.5 hover:border-brand hover:shadow-sm"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-soft text-brand-strong dark:text-brand">
                <Icon size={16} aria-hidden />
              </span>
              {label}
            </Link>
          ))}
        </div>
      </section>

      {data.context.pantryStaples.length === 0 && (
        <section className="card flex flex-wrap items-center justify-between gap-4 border-accent/40 bg-accent-soft/40 p-4">
          <div>
            <p className="text-sm font-semibold">Confirm your pantry staples</p>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              KitchenMate never assumes salt, oil or spices are available. Tell us which staples you keep so
              more recipes can qualify as Cook Now.
            </p>
          </div>
          <Link href="/settings#pantry" className="btn btn-primary btn-sm">
            Configure staples
          </Link>
        </section>
      )}

      <section>
        <SectionHeading
          eyebrow="Cook now"
          title="Ready with what you have"
          description="Every required ingredient is in stock in a sufficient quantity. Expired items and unconfirmed staples never count."
          action={<Link href="/recipes?filter=cook-now" className="btn btn-outline btn-sm">View all <ArrowRight size={14} aria-hidden /></Link>}
        />
        {data.cookNow.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {data.cookNow.slice(0, 3).map((item) => (
              <RecipeCard key={item.recipe.id} recipe={item.recipe} match={item.match} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<ChefHat size={20} aria-hidden />}
            title={data.inventory.length === 0 ? "Your kitchen is empty" : "No complete matches yet"}
            description={
              data.inventory.length === 0
                ? "Add your first ingredients manually, by voice, or with a photo. Confirming staples helps too."
                : "You are close on several recipes. Check Almost Ready below, or add the missing ingredients."
            }
            action={<Link href="/kitchen?add=1" className="btn btn-primary btn-sm">Add ingredients</Link>}
          />
        )}
      </section>

      <section>
        <SectionHeading
          eyebrow="Almost ready"
          title="Only a few ingredients away"
          description={`Recipes missing up to ${data.context.missingLimit} ingredient(s). Adjust the limit in settings.`}
          action={<Link href="/recipes?filter=almost-ready" className="btn btn-outline btn-sm">View all <ArrowRight size={14} aria-hidden /></Link>}
        />
        {data.almostReady.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {data.almostReady.slice(0, 3).map((item) => (
              <RecipeCard key={item.recipe.id} recipe={item.recipe} match={item.match} />
            ))}
          </div>
        ) : (
          <EmptyState
            compact
            icon={<Sparkles size={18} aria-hidden />}
            title="No almost-ready recipes"
            description="Once more ingredients are added, gaps will appear here."
          />
        )}
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.25fr_0.75fr]">
        <section>
          <SectionHeading
            eyebrow="Food waste"
            title="Use these first"
            action={<Link href="/kitchen?filter=expiring" className="btn btn-ghost btn-sm">Manage</Link>}
          />
          {data.expiringSoon.length === 0 && data.expired.length === 0 ? (
            <EmptyState compact icon={<Clock size={18} aria-hidden />} title="Nothing expiring soon" description="Add expiry dates when you stock ingredients to get waste alerts." />
          ) : (
            <div className="card divide-y divide-line">
              {data.expired.slice(0, 3).map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 p-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{item.name}</p>
                    <p className="text-xs text-muted">
                      {formatQuantity(Number(item.quantity))} {item.unit} · expired {item.expiry_date}
                    </p>
                  </div>
                  <span className="badge badge-danger">Discard</span>
                </div>
              ))}
              {data.expiringSoon.slice(0, 5).map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 p-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{item.name}</p>
                    <p className="text-xs text-muted">
                      {formatQuantity(Number(item.quantity))} {item.unit} · expires {item.expiry_date}
                    </p>
                  </div>
                  <span className="badge badge-warn">
                    {Math.max(0, Math.ceil((Date.parse(item.expiry_date ?? "") - Date.now()) / 864e5))}d left
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="space-y-6">
          <section>
            <SectionHeading eyebrow="Today" title="Meal plan" action={<Link href="/planner" className="btn btn-ghost btn-sm">Open</Link>} />
            <div className="card p-4">
              {data.todayMeals.length === 0 ? (
                <div className="text-sm text-muted">
                  <p>No meals planned today.</p>
                  <Link href="/planner" className="btn btn-outline btn-sm mt-3">Plan today</Link>
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {data.todayMeals.map((meal) => (
                    <li key={meal.id} className="flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={meal.recipe_image} alt="" className="h-10 w-10 rounded-lg object-cover" loading="lazy" />
                      <div className="min-w-0">
                        <p className="text-[0.65rem] font-bold uppercase tracking-[0.12em] text-muted">{meal.meal_type}</p>
                        <Link href={`/recipes/${meal.recipe_slug}`} className="truncate text-sm font-semibold hover:text-brand">
                          {meal.recipe_name}
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section>
            <SectionHeading eyebrow="Recently added" title="Fresh in your kitchen" />
            <div className="card p-4">
              {data.recentlyAdded.length === 0 ? (
                <p className="text-sm text-muted">Nothing added yet.</p>
              ) : (
                <ul className="space-y-2">
                  {data.recentlyAdded.map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate">{item.name}</span>
                      <span className="shrink-0 text-xs text-muted">
                        {formatQuantity(Number(item.quantity))} {item.unit}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>
      </div>

      {data.recentlyViewed.length > 0 && (
        <section>
          <SectionHeading eyebrow="Recently viewed" title="Pick up where you left off" />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {data.recentlyViewed.slice(0, 4).map((item) => (
              <RecipeCard key={item.recipe.id} recipe={item.recipe} match={item.match} />
            ))}
          </div>
        </section>
      )}

      <section className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-brand-strong dark:text-brand">
              <BookOpen size={18} aria-hidden />
            </span>
            <div>
              <p className="text-sm font-semibold">{data.totalRecipes} recipes in your library</p>
              <p className="text-xs text-muted">
                Browse by cuisine, diet, cooking time, budget and calories.
              </p>
            </div>
          </div>
          <Link href="/recipes" className="btn btn-outline btn-sm">
            Browse recipes <ArrowRight size={14} aria-hidden />
          </Link>
        </div>
        <div className="mt-4">
          <Progress
            value={data.inventory.length === 0 ? 0 : data.savedCount / Math.max(1, data.totalRecipes)}
            label={`${data.savedCount} saved · ${data.recentHistory.length} recently cooked`}
          />
        </div>
      </section>
    </div>
  );
}
