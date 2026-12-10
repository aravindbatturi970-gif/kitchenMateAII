"use client";

import { useState } from "react";
import { ChefHat, Sparkles } from "lucide-react";

type AiRecipe = {
  title: string;
  description: string;
  cuisine: string;
  dietary: string;
  prepMinutes: number;
  cookMinutes: number;
  difficulty: string;
  servings: number;
  usedIngredients: string[];
  missingIngredients: string[];
  steps: string[];
  safety: string;
};

export function AiChefIdeas({ ingredients, diet }: { ingredients: string[]; diet: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recipes, setRecipes] = useState<AiRecipe[] | null>(null);

  async function ask() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/ai/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ingredients, diet }),
      });
      const data = (await response.json()) as { recipes?: AiRecipe[]; error?: string };
      if (!response.ok) {
        setError(data.error ?? "The AI chef could not answer. Try again.");
        return;
      }
      setRecipes(data.recipes ?? []);
    } catch {
      setError("Could not reach the AI chef. Check your connection.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-bold">
            <Sparkles size={14} aria-hidden /> Ask the AI chef for more ideas
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Extra dishes from an AI model, checked against safe cooking practice. The results above never depend on it.
          </p>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={ask} disabled={loading}>
          <ChefHat size={14} aria-hidden /> {loading ? "Thinking…" : recipes ? "Ask again" : "Get AI ideas"}
        </button>
      </div>

      {error && <p className="mt-3 rounded-xl border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">{error}</p>}

      {recipes && recipes.length === 0 && <p className="mt-3 text-xs text-muted">The AI chef did not suggest a safe dish for this set. Try a smaller group.</p>}

      {recipes && recipes.length > 0 && (
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {recipes.map((recipe) => (
            <li key={recipe.title} className="rounded-xl border border-line bg-surface-2 p-3">
              <p className="text-sm font-semibold">{recipe.title}</p>
              <p className="mt-1 text-xs text-muted">{recipe.description}</p>
              <p className="mt-1 text-[0.7rem] text-muted">
                {recipe.cuisine} · {recipe.dietary} · {recipe.prepMinutes + recipe.cookMinutes} min · {recipe.difficulty} · serves{" "}
                {recipe.servings}
              </p>
              <p className="mt-1 text-[0.7rem] text-muted">Uses: {recipe.usedIngredients.join(", ") || "your ingredients"}</p>
              {recipe.missingIngredients.length > 0 && (
                <p className="text-[0.7rem] text-warn">Missing: {recipe.missingIngredients.join(", ")}</p>
              )}
              <details className="mt-2 text-xs text-muted">
                <summary className="cursor-pointer font-semibold text-ink">Steps ({recipe.steps.length})</summary>
                <ol className="mt-1 list-decimal space-y-1 pl-4">
                  {recipe.steps.map((step, index) => (
                    <li key={index}>{step}</li>
                  ))}
                </ol>
              </details>
              {recipe.safety && <p className="mt-1 text-[0.7rem] text-muted">Safety: {recipe.safety}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
