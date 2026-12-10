"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CalendarPlus, Plus, ShoppingBasket, Sparkles, Trash2, UtensilsCrossed } from "lucide-react";
import {
  generatePlanShoppingListAction,
  removeMealPlanAction,
  setMealPlanAction,
} from "@/app/actions/planner";
import { FormMessage, Modal, SubmitButton } from "@/components/ui";
import { addDaysIso, MEAL_TYPES, titleCase } from "@/lib/constants";
import type { ActionState } from "@/lib/action-utils";

type Meal = {
  id: string;
  plan_date: string;
  meal_type: string;
  recipe_id: string;
  servings: number;
  recipe_name?: string;
  recipe_image?: string;
  recipe_slug?: string;
};

type RecipeOption = { id: string; name: string; dietary: string; image: string };

export function PlannerBoard({
  weekStart,
  meals,
  recipes,
  suggestions,
  today,
}: {
  weekStart: string;
  meals: Meal[];
  recipes: RecipeOption[];
  suggestions: RecipeOption[];
  today: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [modal, setModal] = useState<{ date: string; mealType: string; meal?: Meal } | null>(null);
  const [banner, setBanner] = useState<ActionState>(null);
  const [state, formAction] = useActionState(setMealPlanAction, null);
  const [listState, listAction] = useActionState(generatePlanShoppingListAction, null);

  useEffect(() => {
    if (state?.ok) {
      setBanner(state);
      router.refresh();
      setModal(null);
    }
  }, [state, router]);

  const days = Array.from({ length: 7 }, (_, index) => addDaysIso(weekStart, index));

  function quickAdd(date: string, mealType: string, recipeId: string) {
    const formData = new FormData();
    formData.set("date", date);
    formData.set("mealType", mealType);
    formData.set("recipeId", recipeId);
    formData.set("servings", "2");
    startTransition(async () => {
      const result = await setMealPlanAction(null, formData);
      setBanner(result);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Meal planning</p>
          <h1 className="mt-1 text-3xl">Your week at a glance</h1>
          <p className="mt-1 text-sm text-muted">
            Plan breakfast, lunch, snacks and dinner. Recommendations favour meals your kitchen can already
            cover and avoid repeating what you planned.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/planner?week=${addDaysIso(weekStart, -7)}`} className="btn btn-outline btn-sm">
            Previous week
          </Link>
          <Link href={`/planner?week=${today}`} className="btn btn-outline btn-sm">
            Today
          </Link>
          <Link href={`/planner?week=${addDaysIso(weekStart, 7)}`} className="btn btn-outline btn-sm">
            Next week
          </Link>
        </div>
      </header>

      <FormMessage state={banner} />

      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <p className="text-sm font-semibold">
            Week of {new Date(`${weekStart}T00:00:00Z`).toLocaleDateString(undefined, { day: "numeric", month: "long" })}
          </p>
          <p className="text-xs text-muted">{meals.length} meal{meals.length === 1 ? "" : "s"} planned</p>
        </div>
        <form action={listAction} className="flex flex-col items-end gap-1">
          <input type="hidden" name="weekStart" value={weekStart} />
          <SubmitButton className="btn btn-primary btn-sm" pendingLabel="Building list…">
            <ShoppingBasket size={15} aria-hidden /> Generate shopping list from this week
          </SubmitButton>
          <FormMessage state={listState} />
        </form>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-7">
        {days.map((date) => {
          const isToday = date === today;
          const dayMeals = meals.filter((meal) => meal.plan_date === date);
          return (
            <section
              key={date}
              className={`card p-2.5 ${isToday ? "border-brand ring-1 ring-brand/20" : ""}`}
              aria-label={`Meals for ${date}`}
            >
              <header className="mb-2 flex items-center justify-between px-1">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.08em] text-muted">
                    {new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, { weekday: "short" })}
                  </p>
                  <p className="text-sm font-semibold">
                    {new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                  </p>
                </div>
                {isToday && <span className="badge badge-ok">Today</span>}
              </header>

              <div className="space-y-2">
                {MEAL_TYPES.map((mealType, mealIndex) => {
                  const meal = dayMeals.find((item) => item.meal_type === mealType.value);
                  const dayIndex = days.indexOf(date);
                  const suggestion = suggestions.length > 0 ? suggestions[(dayIndex * 4 + mealIndex) % suggestions.length] : null;

                  if (meal) {
                    return (
                      <div key={mealType.value} className="rounded-xl border border-line bg-surface-2 p-2">
                        <div className="flex items-center justify-between gap-1">
                          <p className="text-[0.6rem] font-bold uppercase tracking-[0.08em] text-muted">
                            {mealType.label}
                          </p>
                          <button
                            type="button"
                            className="rounded p-1 text-muted hover:text-danger"
                            aria-label={`Remove ${meal.recipe_name} from ${mealType.label}`}
                            disabled={pending}
                            onClick={() =>
                              startTransition(async () => {
                                const result = await removeMealPlanAction(meal.id);
                                setBanner(result);
                                router.refresh();
                              })
                            }
                          >
                            <Trash2 size={12} aria-hidden />
                          </button>
                        </div>
                        <button
                          type="button"
                          className="mt-1 flex w-full items-center gap-2 text-left"
                          onClick={() => setModal({ date, mealType: mealType.value, meal })}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={meal.recipe_image} alt="" className="h-8 w-8 rounded object-cover" loading="lazy" />
                          <span className="min-w-0">
                            <span className="block truncate text-xs font-semibold">{meal.recipe_name}</span>
                            <span className="block text-[0.65rem] text-muted">{meal.servings} servings</span>
                          </span>
                        </button>
                      </div>
                    );
                  }

                  return (
                    <div key={mealType.value} className="rounded-xl border border-dashed border-line p-2">
                      <p className="text-[0.6rem] font-bold uppercase tracking-[0.08em] text-muted">{mealType.label}</p>
                      <button
                        type="button"
                        onClick={() => setModal({ date, mealType: mealType.value })}
                        className="mt-1 flex w-full items-center gap-1 text-xs font-semibold text-brand"
                      >
                        <Plus size={12} aria-hidden /> Add meal
                      </button>
                      {suggestion && (
                        <button
                          type="button"
                          onClick={() => quickAdd(date, mealType.value, suggestion.id)}
                          className="mt-1 flex w-full items-start gap-1 rounded-lg bg-brand-soft px-1.5 py-1 text-left text-[0.65rem] text-brand-strong dark:text-brand"
                          disabled={pending}
                        >
                          <Sparkles size={10} className="mt-0.5 shrink-0" aria-hidden />
                          <span className="line-clamp-2">{suggestion.name}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {meals.length === 0 && (
        <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft text-brand-strong dark:text-brand">
              <CalendarPlus size={17} aria-hidden />
            </span>
            <p className="text-sm text-muted">
              Nothing planned this week yet. Tap any suggestion in a slot, or add a meal manually.
            </p>
          </div>
          <Link href="/recipes?filter=cook-now" className="btn btn-outline btn-sm">
            <UtensilsCrossed size={14} aria-hidden /> Browse Cook Now
          </Link>
        </div>
      )}

      <Modal
        open={Boolean(modal)}
        onClose={() => setModal(null)}
        title={modal?.meal ? `Change ${modal.meal.recipe_name}` : "Add a meal"}
        description="Choose any recipe from your library. Servings only affect the shopping list."
      >
        {modal && (
          <form action={formAction} className="space-y-3">
            <input type="hidden" name="date" value={modal.date} />
            <input type="hidden" name="mealType" value={modal.mealType} />
            <div>
              <label className="label" htmlFor="planner-recipe">
                Recipe
              </label>
              <select id="planner-recipe" name="recipeId" className="select" defaultValue={modal.meal?.recipe_id ?? ""} required>
                <option value="">Choose a recipe…</option>
                {recipes.map((recipe) => (
                  <option key={recipe.id} value={recipe.id}>
                    {recipe.name} · {titleCase(recipe.dietary.replace("-", " "))}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="planner-servings">
                Servings
              </label>
              <input
                id="planner-servings"
                name="servings"
                type="number"
                min="1"
                max="20"
                className="input"
                defaultValue={modal.meal?.servings ?? 2}
              />
            </div>
            <FormMessage state={state} />
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-outline" onClick={() => setModal(null)}>
                Cancel
              </button>
              <SubmitButton>Save to plan</SubmitButton>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
