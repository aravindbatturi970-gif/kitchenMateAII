import Link from "next/link";
import { Clock, Flame, Gauge, Users } from "lucide-react";
import type { MatchResult, RecipeRow } from "@/lib/matching";
import { formatMinutes } from "@/lib/constants";

export function RecipeCard({
  recipe,
  match,
  href,
  footer,
  showMatch = true,
}: {
  recipe: Pick<
    RecipeRow,
    "name" | "slug" | "image" | "description" | "cuisine" | "dietary" | "prep_minutes" | "cook_minutes" | "difficulty" | "servings" | "calories"
  >;
  match?: MatchResult;
  href?: string;
  footer?: React.ReactNode;
  showMatch?: boolean;
}) {
  const total = recipe.prep_minutes + recipe.cook_minutes;
  const missing = match ? match.missingCount : 0;
  return (
    <article className="card group flex h-full flex-col overflow-hidden transition duration-200 hover:-translate-y-1 hover:shadow-xl">
      <Link href={href ?? `/recipes/${recipe.slug}`} className="relative block aspect-[4/3] overflow-hidden bg-brand-soft">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={recipe.image}
          alt={recipe.name}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
        />
        <span className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span className="badge bg-card/90 text-ink backdrop-blur">{recipe.cuisine}</span>
          <span className="badge bg-card/90 text-ink backdrop-blur">{recipe.dietary.replace("-", " ")}</span>
        </span>
      </Link>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <h3 className="text-base font-semibold leading-snug">
            <Link href={href ?? `/recipes/${recipe.slug}`} className="hover:text-brand">
              {recipe.name}
            </Link>
          </h3>
          <p className="mt-1 line-clamp-2 text-sm text-muted">{recipe.description}</p>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          <span className="inline-flex items-center gap-1">
            <Clock size={13} aria-hidden /> {formatMinutes(total)}
          </span>
          <span className="inline-flex items-center gap-1">
            <Gauge size={13} aria-hidden /> {recipe.difficulty}
          </span>
          <span className="inline-flex items-center gap-1">
            <Users size={13} aria-hidden /> {recipe.servings}
          </span>
          {recipe.calories ? (
            <span className="inline-flex items-center gap-1">
              <Flame size={13} aria-hidden /> {Math.round(recipe.calories)} kcal
            </span>
          ) : null}
        </div>

        {match && showMatch && (
          <div className="mt-auto space-y-2 border-t border-line pt-3">
            <div className="progress-track" aria-hidden>
              <div className="progress-fill" style={{ width: `${Math.round(match.ratio * 100)}%` }} />
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className={match.canCook ? "font-semibold text-ok" : "text-muted"}>
                {match.availableCount} of {match.requiredCount} ingredients available
              </span>
              {match.canCook ? (
                <span className="badge badge-ok">Cook now</span>
              ) : (
                <span className="badge badge-warn">
                  {missing} missing
                </span>
              )}
            </div>
            {!match.canCook && match.missing.length > 0 && (
              <p className="text-xs text-muted">
                Missing: {match.missing.slice(0, 3).map((line) => line.name).join(", ")}
                {match.missing.length > 3 ? ` +${match.missing.length - 3}` : ""}
              </p>
            )}
          </div>
        )}

        {footer}
      </div>
    </article>
  );
}
