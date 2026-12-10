"use client";

import Link from "next/link";
import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  ChefHat,
  ClipboardCheck,
  Flag,
  Heart,
  Info,
  Minus,
  Plus,
  ShoppingBasket,
  Share2,
  Star,
} from "lucide-react";
import { toggleFavouriteAction, logCookedAction, reportRecipeAction } from "@/app/actions/recipes";
import { addMissingToShoppingListAction } from "@/app/actions/shopping";
import { FormMessage, Modal, SubmitButton } from "@/components/ui";
import { formatQuantity } from "@/lib/constants";
import type { IngredientStatus, MatchLine, MatchResult } from "@/lib/matching";

type Ingredient = {
  id: number;
  name: string;
  canonical: string;
  quantity: number;
  unit: string;
  note: string | null;
  optional: number;
};

export function RecipeDetailClient({
  recipeId,
  slug,
  baseServings,
  ingredients,
  match,
  favourite,
  signedIn,
}: {
  recipeId: string;
  slug: string;
  baseServings: number;
  ingredients: Ingredient[];
  match: MatchResult | null;
  favourite: boolean;
  signedIn: boolean;
}) {
  const router = useRouter();
  const [servings, setServings] = useState(baseServings);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [isFavourite, setIsFavourite] = useState(favourite);
  const [shareMessage, setShareMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const [reportOpen, setReportOpen] = useState(false);
  const [cookedOpen, setCookedOpen] = useState(false);
  const [addState, addAction] = useActionState(addMissingToShoppingListAction, null);
  const [reportState, reportAction] = useActionState(reportRecipeAction, null);
  const [cookState, cookAction] = useActionState(logCookedAction, null);

  useEffect(() => {
    if (addState?.ok) router.refresh();
  }, [addState, router]);

  const factor = servings / baseServings;

  const statusFor = (canonical: string, optional: boolean): { status: IngredientStatus; line?: MatchLine } => {
    if (!match) return { status: optional ? "optional" : "missing" };
    const line = match.lines.find((item) => item.canonical === canonical);
    if (line) return { status: line.status, line };
    return { status: optional ? "optional" : "missing" };
  };

  const statusLabel: Record<IngredientStatus, string> = {
    available: "In stock",
    low: "Not enough",
    missing: "Missing",
    staple: "Pantry staple",
    optional: "Optional",
  };

  async function share() {
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (navigator.share) {
        await navigator.share({ title: "A recipe on KitchenMate AI", url });
        setShareMessage("Shared.");
      } else {
        await navigator.clipboard.writeText(url);
        setShareMessage("Link copied to clipboard.");
      }
    } catch {
      setShareMessage("Could not share automatically. Copy the address bar link instead.");
    }
    setTimeout(() => setShareMessage(""), 3000);
  }

  function toggleFavourite() {
    if (!signedIn) return;
    const next = !isFavourite;
    setIsFavourite(next);
    startTransition(async () => {
      const result = await toggleFavouriteAction(recipeId);
      if (!result?.ok) setIsFavourite(!next);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <section className="card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">Serving calculator</p>
            <p className="text-xs text-muted">Quantities scale automatically for your chosen servings.</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="btn btn-icon btn-outline"
              aria-label="Decrease servings"
              onClick={() => setServings((value) => Math.max(1, value - 1))}
              disabled={servings <= 1}
            >
              <Minus size={15} aria-hidden />
            </button>
            <span className="min-w-16 text-center text-sm font-semibold" aria-live="polite">
              {servings} serving{servings === 1 ? "" : "s"}
            </span>
            <button
              type="button"
              className="btn btn-icon btn-outline"
              aria-label="Increase servings"
              onClick={() => setServings((value) => Math.min(30, value + 1))}
              disabled={servings >= 30}
            >
              <Plus size={15} aria-hidden />
            </button>
          </div>
        </div>

        {signedIn && match && (
          <div className="mt-4 rounded-xl bg-surface-2 p-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className={match.canCook ? "font-semibold text-ok" : "font-semibold text-warn"}>
                {match.availableCount} of {match.requiredCount} required ingredients available
              </span>
              <span className="badge badge-neutral">{match.canCook ? "Fully covered" : `${match.missingCount} missing`}</span>
            </div>
            <div className="mt-2 progress-track" aria-hidden>
              <div className="progress-fill" style={{ width: `${Math.round(match.ratio * 100)}%` }} />
            </div>
            {!match.canCook && match.missing.length > 0 && (
              <p className="mt-2 text-xs text-muted">
                Missing: {match.missing.map((line) => line.name).join(", ")}
              </p>
            )}
          </div>
        )}

        {signedIn ? (
          <form action={addAction} className="mt-3">
            <input type="hidden" name="slug" value={slug} />
            <input type="hidden" name="servings" value={servings} />
            <div className="flex flex-wrap gap-2">
              <SubmitButton className="btn btn-primary btn-sm" pendingLabel="Adding…">
                <ShoppingBasket size={15} aria-hidden /> Add missing items to shopping list
              </SubmitButton>
              <Link href={`/cook/${slug}`} className="btn btn-outline btn-sm">
                <ChefHat size={15} aria-hidden /> Start cooking mode
              </Link>
            </div>
            <div className="mt-2">
              <FormMessage state={addState} />
            </div>
          </form>
        ) : (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-brand-soft p-3">
            <p className="text-xs text-muted">Log in to see what your kitchen covers and save missing items.</p>
            <Link href="/login" className="btn btn-primary btn-sm">
              Log in
            </Link>
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={toggleFavourite}
            disabled={!signedIn || pending}
            aria-pressed={isFavourite}
            title={signedIn ? undefined : "Log in to save favourites"}
          >
            <Heart size={15} className={isFavourite ? "fill-current text-danger" : ""} aria-hidden />
            {isFavourite ? "Saved" : "Save to favourites"}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={share}>
            <Share2 size={15} aria-hidden /> Share recipe
          </button>
          {signedIn && (
            <>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCookedOpen(true)}>
                <ClipboardCheck size={15} aria-hidden /> I cooked this
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReportOpen(true)}>
                <Flag size={15} aria-hidden /> Report an error
              </button>
            </>
          )}
          <span className="text-xs text-muted" aria-live="polite">
            {shareMessage}
          </span>
        </div>
      </section>

      <section className="card p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Ingredients</h2>
          <span className="text-xs text-muted">
            {servings} serving{servings === 1 ? "" : "s"} · scaled from {baseServings}
          </span>
        </div>
        <ul className="divide-y divide-line">
          {ingredients.map((ingredient) => {
            const optional = Boolean(ingredient.optional);
            const { status, line } = statusFor(ingredient.canonical, optional);
            const isChecked = Boolean(checked[`${ingredient.id}`]);
            const scalable = ingredient.quantity * factor;
            const displayQty = line && status !== "available" && status !== "staple" ? ingredient.quantity * factor : scalable;
            return (
              <li key={ingredient.id} className="flex items-start gap-3 py-2.5">
                <input
                  id={`ingredient-${ingredient.id}`}
                  type="checkbox"
                  checked={isChecked}
                  onChange={(event) =>
                    setChecked((current) => ({ ...current, [`${ingredient.id}`]: event.target.checked }))
                  }
                  className="mt-1 h-4 w-4 shrink-0 accent-[var(--brand)]"
                />
                <label htmlFor={`ingredient-${ingredient.id}`} className="flex-1 cursor-pointer">
                  <span className={`text-sm font-medium ${isChecked ? "text-muted line-through" : ""}`}>
                    {ingredient.name}
                    {optional ? <span className="ml-1 text-xs font-normal text-muted">(optional)</span> : null}
                  </span>
                  <span className="ml-1 text-xs text-muted">
                    {formatQuantity(displayQty)} {ingredient.unit}
                  </span>
                  {ingredient.note && <span className="ml-1 text-xs text-muted">· {ingredient.note}</span>}
                </label>
                {signedIn && (
                  <span
                    className={`badge shrink-0 ${
                      status === "available" || status === "staple"
                        ? "badge-ok"
                        : status === "low"
                          ? "badge-warn"
                          : status === "optional"
                            ? "badge-neutral"
                            : "badge-danger"
                    }`}
                  >
                    {statusLabel[status]}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        {signedIn && match && match.low.length > 0 && (
          <p className="mt-3 flex gap-2 rounded-lg bg-warn-soft p-2.5 text-xs text-warn">
            <Info size={14} className="mt-0.5 shrink-0" aria-hidden />
            You have some of these ingredients but not enough for {servings} servings. Check quantities before
            cooking.
          </p>
        )}
      </section>

      <Modal open={cookedOpen} onClose={() => setCookedOpen(false)} title="Log this cook" description="Saved to your cooking history with your rating and notes.">
        <form action={cookAction} className="space-y-4">
          <input type="hidden" name="recipeId" value={recipeId} />
          <div>
            <label className="label" htmlFor="cooked-rating">
              Rating
            </label>
            <select id="cooked-rating" name="rating" className="select" defaultValue="">
              <option value="">No rating</option>
              {[5, 4, 3, 2, 1].map((rating) => (
                <option key={rating} value={rating}>
                  {"★".repeat(rating)} ({rating})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="cooked-notes">
              Notes
            </label>
            <textarea id="cooked-notes" name="notes" rows={3} className="textarea" placeholder="What worked, what you changed…" />
          </div>
          <FormMessage state={cookState} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-outline" onClick={() => setCookedOpen(false)}>
              Close
            </button>
            <SubmitButton>
              <Star size={15} aria-hidden /> Save cook
            </SubmitButton>
          </div>
        </form>
      </Modal>

      <Modal open={reportOpen} onClose={() => setReportOpen(false)} title="Report a recipe error" description="Tell us what is wrong so the recipe can be reviewed.">
        <form action={reportAction} className="space-y-4">
          <input type="hidden" name="recipeId" value={recipeId} />
          <div>
            <label className="label" htmlFor="report-message">
              What is wrong?
            </label>
            <textarea
              id="report-message"
              name="message"
              rows={4}
              className="textarea"
              required
              minLength={5}
              maxLength={1000}
              placeholder="Wrong quantity, missing step, incorrect ingredient…"
            />
          </div>
          <FormMessage state={reportState} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-outline" onClick={() => setReportOpen(false)}>
              Cancel
            </button>
            <SubmitButton>Send report</SubmitButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
