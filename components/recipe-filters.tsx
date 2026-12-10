import Link from "next/link";
import { Search, SlidersHorizontal } from "lucide-react";
import { COST_BANDS, DIFFICULTIES, MEAL_TYPES } from "@/lib/constants";

const DIETS = [
  { value: "", label: "Any diet" },
  { value: "vegetarian", label: "Vegetarian" },
  { value: "vegan", label: "Vegan" },
  { value: "eggetarian", label: "Eggetarian" },
  { value: "non-vegetarian", label: "Non-vegetarian" },
];

export function RecipeFilters({
  cuisines,
  values,
  signedIn,
}: {
  cuisines: string[];
  values: Record<string, string>;
  signedIn: boolean;
}) {
  return (
    <form method="get" action="/recipes" className="card space-y-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-sm font-semibold">
          <SlidersHorizontal size={15} aria-hidden /> Filter recipes
        </p>
        <Link href="/recipes" className="text-xs font-semibold text-muted hover:text-brand">
          Reset all
        </Link>
      </div>

      <div className="relative">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
        <label className="sr-only" htmlFor="recipe-q">
          Search recipes or ingredients
        </label>
        <input
          id="recipe-q"
          name="q"
          defaultValue={values.q ?? ""}
          className="input pl-9"
          placeholder="Search recipes, cuisines or ingredients"
        />
      </div>

      <input type="hidden" name="filter" value={values.filter ?? "all"} />

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label" htmlFor="recipe-cuisine">
            Cuisine
          </label>
          <select id="recipe-cuisine" name="cuisine" defaultValue={values.cuisine ?? ""} className="select">
            <option value="">Any cuisine</option>
            {cuisines.map((cuisine) => (
              <option key={cuisine} value={cuisine}>
                {cuisine}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="recipe-meal">
            Meal
          </label>
          <select id="recipe-meal" name="meal" defaultValue={values.meal ?? ""} className="select">
            <option value="">Any meal</option>
            {MEAL_TYPES.map((meal) => (
              <option key={meal.value} value={meal.value}>
                {meal.label}
              </option>
            ))}
          </select>
        </div>
        {signedIn ? (
          <div>
            <label className="label" htmlFor="recipe-diet">
              Dietary
            </label>
            <select id="recipe-diet" name="diet" defaultValue={values.diet ?? ""} className="select">
              {DIETS.map((diet) => (
                <option key={diet.value} value={diet.value}>
                  {diet.label}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <div>
          <label className="label" htmlFor="recipe-time">
            Max total time
          </label>
          <select id="recipe-time" name="maxTime" defaultValue={values.maxTime ?? ""} className="select">
            <option value="">Any time</option>
            {[15, 30, 45, 60, 90].map((time) => (
              <option key={time} value={time}>
                Under {time} min
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="recipe-calories">
            Max calories
          </label>
          <select id="recipe-calories" name="maxCalories" defaultValue={values.maxCalories ?? ""} className="select">
            <option value="">Any calories</option>
            {[250, 350, 500, 700].map((calories) => (
              <option key={calories} value={calories}>
                Under {calories} kcal
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="recipe-difficulty">
            Difficulty
          </label>
          <select id="recipe-difficulty" name="difficulty" defaultValue={values.difficulty ?? ""} className="select">
            <option value="">Any difficulty</option>
            {DIFFICULTIES.map((difficulty) => (
              <option key={difficulty} value={difficulty}>
                {difficulty}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="recipe-budget">
            Cost band
          </label>
          <select id="recipe-budget" name="budget" defaultValue={values.budget ?? ""} className="select">
            <option value="">Any budget</option>
            {COST_BANDS.map((band) => (
              <option key={band.value} value={band.value}>
                {band.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <button type="submit" className="btn btn-primary w-full">
        Apply filters
      </button>
    </form>
  );
}
