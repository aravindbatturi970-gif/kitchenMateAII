"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChefHat, Plus, Search, Sparkles, X } from "lucide-react";

type Suggestion = { name: string; canonical: string; category: string; matchedAlias: string | null };

export type PickerFilters = {
  diet: string;
  meal: string;
  quick: boolean;
  healthy: boolean;
};

const POPULAR = [
  "Rice",
  "Tomato",
  "Onion",
  "Potato",
  "Egg",
  "Bread",
  "Milk",
  "Banana",
  "Paneer",
  "Chicken",
  "Spinach",
  "Curd",
  "Chocolate",
  "Oats",
  "Lemon",
];

const DIETS = [
  { value: "", label: "My profile diet" },
  { value: "vegetarian", label: "Vegetarian" },
  { value: "non-vegetarian", label: "Non-vegetarian" },
  { value: "vegan", label: "Vegan" },
  { value: "eggetarian", label: "Eggetarian" },
];

const MEALS = [
  { value: "", label: "Any meal" },
  { value: "breakfast", label: "Breakfast" },
  { value: "lunch", label: "Lunch" },
  { value: "dinner", label: "Dinner" },
  { value: "snacks", label: "Snacks" },
  { value: "desserts", label: "Desserts" },
];

export function IngredientPicker({
  initial,
  inventory,
  filters,
  profileDiet,
}: {
  initial: string[];
  inventory: string[];
  filters: PickerFilters;
  profileDiet: string;
}) {
  const router = useRouter();
  const [chips, setChips] = useState<string[]>(initial);
  const [diet, setDiet] = useState(filters.diet);
  const [meal, setMeal] = useState(filters.meal);
  const [quick, setQuick] = useState(filters.quick);
  const [healthy, setHealthy] = useState(filters.healthy);
  const [value, setValue] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const query = value.trim();
    if (query.length < 2) {
      setSuggestions([]);
      setOpen(false);
      return;
    }
    const timer = setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true);
      try {
        const response = await fetch(`/api/ingredients/suggest?q=${encodeURIComponent(query)}`, { signal: controller.signal });
        if (!response.ok) return;
        const data = (await response.json()) as { suggestions?: Suggestion[] };
        setSuggestions(data.suggestions ?? []);
        setOpen(true);
      } catch {
        /* aborted or offline */
      } finally {
        setLoading(false);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [value]);

  function add(raw: string) {
    const parts = raw
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    setChips((current) => {
      const next = [...current];
      for (const part of parts) {
        const exists = next.some((item) => item.toLowerCase() === part.toLowerCase());
        if (!exists) next.push(part);
      }
      return next.slice(0, 40);
    });
    setValue("");
    setOpen(false);
  }

  function remove(index: number) {
    setChips((current) => current.filter((_, position) => position !== index));
  }

  function useInventory() {
    setChips((current) => {
      const next = [...current];
      for (const name of inventory) {
        const exists = next.some((item) => item.toLowerCase() === name.toLowerCase());
        if (!exists) next.push(name);
      }
      return next.slice(0, 40);
    });
  }

  function find() {
    if (chips.length === 0) return;
    const params = new URLSearchParams();
    params.set("ingredients", chips.join(","));
    if (diet) params.set("diet", diet);
    if (meal) params.set("meal", meal);
    if (quick) params.set("quick", "1");
    if (healthy) params.set("healthy", "1");
    router.push(`/recommend?${params.toString()}`);
  }

  const dietLabel = DIETS.find((item) => item.value === (diet || profileDiet))?.label ?? "My profile diet";

  return (
    <section className="card p-4" aria-labelledby="chef-input-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="chef-input-heading" className="text-sm font-bold">
          Your ingredients
        </h2>
        <div className="flex flex-wrap items-center gap-1.5">
          {inventory.length > 0 && (
            <button type="button" className="btn btn-outline btn-sm" onClick={useInventory}>
              Add my kitchen ({inventory.length})
            </button>
          )}
          {chips.length > 0 && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setChips([])}>
              Clear all
            </button>
          )}
        </div>
      </div>

      <div className="relative mt-3">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            add(value);
          }}
        >
          <label className="sr-only" htmlFor="chef-ingredient-input">
            Add an ingredient. You can include a quantity.
          </label>
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <input
            id="chef-ingredient-input"
            className="input pl-9 pr-24"
            placeholder="Type an ingredient, e.g. 2 onions, 200g paneer, curd"
            value={value}
            autoComplete="off"
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                add(value);
              }
              if (event.key === "Escape") setOpen(false);
            }}
            onFocus={() => suggestions.length > 0 && setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            aria-expanded={open}
            aria-controls="chef-suggestions"
          />
          <button
            type="submit"
            className="btn btn-primary btn-sm absolute right-1.5 top-1/2 -translate-y-1/2"
            aria-label="Add ingredient"
          >
            <Plus size={14} aria-hidden /> Add
          </button>
        </form>

        {open && (
          <div id="chef-suggestions" className="card absolute z-30 mt-1.5 w-full overflow-hidden p-1">
            {loading && <p className="px-3 py-2 text-xs text-muted">Searching…</p>}
            {!loading && suggestions.length === 0 && (
              <p className="px-3 py-2 text-xs text-muted">No match. Press Add to use your own words.</p>
            )}
            <ul>
              {suggestions.map((suggestion) => (
                <li key={suggestion.canonical}>
                  <button
                    type="button"
                    className="menu-item"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => add(suggestion.name)}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{suggestion.name}</span>
                      <span className="block truncate text-xs text-muted">
                        {suggestion.matchedAlias ? `Alias: ${suggestion.matchedAlias}` : suggestion.category.replace("-", " ")}
                      </span>
                    </span>
                    <span className="badge badge-neutral">add</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {chips.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Added ingredients">
          {chips.map((chip, index) => (
            <li key={`${chip}-${index}`} className="chip">
              {chip}
              <button
                type="button"
                onClick={() => remove(index)}
                className="rounded-full p-0.5 hover:bg-brand/20"
                aria-label={`Remove ${chip}`}
              >
                <X size={12} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-xs text-muted">
          Add one ingredient or many. Quantities, misspellings, and Hindi or Telugu names are all accepted.
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-1.5">
        {POPULAR.filter((name) => !chips.some((chip) => chip.toLowerCase() === name.toLowerCase())).map((name) => (
          <button
            key={name}
            type="button"
            className="rounded-full border border-line bg-surface-2 px-2.5 py-1 text-xs font-medium text-muted hover:border-brand hover:text-brand"
            onClick={() => add(name)}
          >
            + {name}
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-3 border-t border-line pt-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="label" htmlFor="chef-diet">
            Diet
          </label>
          <select id="chef-diet" className="select" value={diet} onChange={(event) => setDiet(event.target.value)}>
            {DIETS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.value === "" ? dietLabel : option.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="chef-meal">
            Meal
          </label>
          <select id="chef-meal" className="select" value={meal} onChange={(event) => setMeal(event.target.value)}>
            {MEALS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <label className="flex items-center gap-2 self-end rounded-xl border border-line bg-surface-2 px-3 py-2.5 text-sm">
          <input type="checkbox" checked={quick} onChange={(event) => setQuick(event.target.checked)} />
          Quick meals (30 min or less)
        </label>
        <label className="flex items-center gap-2 self-end rounded-xl border border-line bg-surface-2 px-3 py-2.5 text-sm">
          <input type="checkbox" checked={healthy} onChange={(event) => setHealthy(event.target.checked)} />
          Healthy meals
        </label>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted">
          {chips.length === 0 ? "No ingredients yet." : `${chips.length} ingredient${chips.length === 1 ? "" : "s"} ready.`} Diet filter:{" "}
          {dietLabel.toLowerCase()}.
        </p>
        <button type="button" className="btn btn-primary" onClick={find} disabled={chips.length === 0}>
          <ChefHat size={16} aria-hidden /> Find dishes
        </button>
      </div>

      <p className="mt-2 flex items-start gap-1.5 text-[0.7rem] text-muted">
        <Sparkles size={12} className="mt-0.5 shrink-0" aria-hidden /> Chef Mode uses your recipe library first and adds practical chef drafts
        for the gaps. Salt, oil and water are assumed to be in every kitchen.
      </p>
    </section>
  );
}
