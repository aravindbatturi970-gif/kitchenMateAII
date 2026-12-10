"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { saveRecipeAction } from "@/app/actions/admin";
import { FormMessage, SubmitButton } from "@/components/ui";
import { COST_BANDS, CUISINES, DIFFICULTIES, MEAL_TYPES } from "@/lib/constants";

export type AdminRecipe = {
  id: string;
  slug: string;
  name: string;
  description: string;
  image: string;
  cuisine: string;
  dietary: string;
  mealTypes: string[];
  prepMinutes: number;
  cookMinutes: number;
  difficulty: string;
  servings: number;
  calories: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  fibre: number | null;
  allergens: string[];
  tips: string[];
  substitutions: string[];
  costBand: string;
  estCost: number | null;
  isPublished: number;
  ingredientsText: string;
  stepsText: string;
};

const DIETS = ["vegetarian", "vegan", "eggetarian", "non-vegetarian"];

export function AdminRecipeEditor({ recipe, onDone }: { recipe: AdminRecipe | null; onDone: () => void }) {
  const router = useRouter();
  const [state, formAction] = useActionState(saveRecipeAction, null);

  useEffect(() => {
    if (state?.ok) {
      router.refresh();
      const timer = setTimeout(onDone, 700);
      return () => clearTimeout(timer);
    }
  }, [state, router, onDone]);

  return (
    <form action={formAction} className="space-y-4">
      {recipe && <input type="hidden" name="id" value={recipe.id} />}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="recipe-name">
            Recipe name
          </label>
          <input id="recipe-name" name="name" className="input" required minLength={3} defaultValue={recipe?.name ?? ""} />
        </div>
        <div>
          <label className="label" htmlFor="recipe-image">
            Image path or URL
          </label>
          <input
            id="recipe-image"
            name="image"
            className="input"
            defaultValue={recipe?.image ?? "/images/hero-kitchen.jpg"}
            placeholder="/images/recipes/name.jpg"
          />
          <p className="mt-1 text-xs text-muted">Use a file under /images/ (missing files fall back to a placeholder).</p>
        </div>
      </div>

      <div>
        <label className="label" htmlFor="recipe-description">
          Description
        </label>
        <textarea
          id="recipe-description"
          name="description"
          rows={2}
          className="textarea"
          required
          minLength={10}
          defaultValue={recipe?.description ?? ""}
        />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div>
          <label className="label" htmlFor="recipe-cuisine">
            Cuisine
          </label>
          <select id="recipe-cuisine" name="cuisine" className="select" defaultValue={recipe?.cuisine ?? "Indian"}>
            {[...new Set([...CUISINES, "North Indian", "South Indian"])].map((cuisine) => (
              <option key={cuisine} value={cuisine}>
                {cuisine}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="recipe-dietary">
            Dietary
          </label>
          <select id="recipe-dietary" name="dietary" className="select" defaultValue={recipe?.dietary ?? "vegetarian"}>
            {DIETS.map((diet) => (
              <option key={diet} value={diet}>
                {diet}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="recipe-difficulty">
            Difficulty
          </label>
          <select id="recipe-difficulty" name="difficulty" className="select" defaultValue={recipe?.difficulty ?? "easy"}>
            {DIFFICULTIES.map((difficulty) => (
              <option key={difficulty} value={difficulty}>
                {difficulty}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="recipe-servings">
            Servings
          </label>
          <input
            id="recipe-servings"
            name="servings"
            type="number"
            min="1"
            max="30"
            className="input"
            defaultValue={recipe?.servings ?? 2}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div>
          <label className="label" htmlFor="recipe-prep">
            Prep (min)
          </label>
          <input id="recipe-prep" name="prepMinutes" type="number" min="0" max="600" className="input" defaultValue={recipe?.prepMinutes ?? 10} />
        </div>
        <div>
          <label className="label" htmlFor="recipe-cook">
            Cook (min)
          </label>
          <input id="recipe-cook" name="cookMinutes" type="number" min="0" max="600" className="input" defaultValue={recipe?.cookMinutes ?? 20} />
        </div>
        <div>
          <label className="label" htmlFor="recipe-cost">
            Cost band
          </label>
          <select id="recipe-cost" name="costBand" className="select" defaultValue={recipe?.costBand ?? "moderate"}>
            {COST_BANDS.map((band) => (
              <option key={band.value} value={band.value}>
                {band.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="recipe-estcost">
            Est. cost / serving
          </label>
          <input id="recipe-estcost" name="estCost" type="number" min="0" step="1" className="input" defaultValue={recipe?.estCost ?? ""} />
        </div>
      </div>

      <fieldset>
        <legend className="label">Meal types</legend>
        <div className="flex flex-wrap gap-2">
          {MEAL_TYPES.map((meal) => (
            <label key={meal.value} className="flex items-center gap-1.5 rounded-lg border border-line bg-surface-2 px-2 py-1.5 text-xs">
              <input
                type="checkbox"
                name="mealTypes"
                value={meal.value}
                defaultChecked={recipe?.mealTypes.includes(meal.value) ?? meal.value === "dinner"}
                className="h-3.5 w-3.5 accent-[var(--brand)]"
              />
              {meal.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
        {[
          { name: "calories", label: "Calories", value: recipe?.calories },
          { name: "protein", label: "Protein (g)", value: recipe?.protein },
          { name: "carbs", label: "Carbs (g)", value: recipe?.carbs },
          { name: "fat", label: "Fat (g)", value: recipe?.fat },
          { name: "fibre", label: "Fibre (g)", value: recipe?.fibre },
        ].map((field) => (
          <div key={field.name}>
            <label className="label" htmlFor={`recipe-${field.name}`}>
              {field.label}
            </label>
            <input
              id={`recipe-${field.name}`}
              name={field.name}
              type="number"
              min="0"
              step="0.1"
              className="input"
              defaultValue={field.value ?? ""}
            />
          </div>
        ))}
      </div>

      <div>
        <label className="label" htmlFor="recipe-allergens">
          Allergens (comma separated)
        </label>
        <input
          id="recipe-allergens"
          name="allergens"
          className="input"
          defaultValue={recipe?.allergens.join(", ") ?? ""}
          placeholder="milk, wheat, peanuts"
        />
      </div>

      <div>
        <label className="label" htmlFor="recipe-ingredients">
          Ingredients — one per line: name | quantity | unit | optional | note
        </label>
        <textarea
          id="recipe-ingredients"
          name="ingredients"
          rows={6}
          className="textarea font-mono text-xs"
          required
          defaultValue={recipe?.ingredientsText ?? ""}
          placeholder={"Paneer | 400 | g\nTomato | 5 | piece\nSalt | 1 | tsp"}
        />
      </div>

      <div>
        <label className="label" htmlFor="recipe-steps">
          Steps — one per line: instruction | timer minutes
        </label>
        <textarea
          id="recipe-steps"
          name="steps"
          rows={6}
          className="textarea font-mono text-xs"
          required
          defaultValue={recipe?.stepsText ?? ""}
          placeholder={"Heat the pan with oil. | 2\nAdd tomatoes and simmer. | 8"}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="recipe-tips">
            Cooking tips (one per line)
          </label>
          <textarea id="recipe-tips" name="tips" rows={3} className="textarea text-xs" defaultValue={recipe?.tips.join("\n") ?? ""} />
        </div>
        <div>
          <label className="label" htmlFor="recipe-subs">
            Substitutions: from -&gt; to | note
          </label>
          <textarea
            id="recipe-subs"
            name="substitutions"
            rows={3}
            className="textarea text-xs"
            defaultValue={recipe?.substitutions.join("\n") ?? ""}
            placeholder="paneer -> tofu | Use firm tofu for a vegan version."
          />
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="isPublished" defaultChecked={(recipe?.isPublished ?? 1) === 1} className="h-4 w-4 accent-[var(--brand)]" />
        Published (visible in the recipe library)
      </label>

      <FormMessage state={state} />
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-outline" onClick={onDone}>
          Cancel
        </button>
        <SubmitButton>{recipe ? "Save recipe" : "Create recipe"}</SubmitButton>
      </div>
    </form>
  );
}
