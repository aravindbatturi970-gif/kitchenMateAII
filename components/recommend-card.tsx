import Link from "next/link";
import { AlertTriangle, Check, ChefHat, Clock, Flame, Gauge, Sparkles, Users, UtensilsCrossed } from "lucide-react";
import type { Recommendation } from "@/lib/chef";
import { formatMinutes, formatQuantity } from "@/lib/constants";

export function RecommendCard({ recipe }: { recipe: Recommendation }) {
  const total = recipe.prepMinutes + recipe.cookMinutes;
  const missingEssential = recipe.missing.filter((line) => line.essential);
  const missingOther = recipe.missing.filter((line) => !line.essential);
  const available = recipe.available.filter((name) => !["Salt", "Cooking oil", "Water"].includes(name));
  const best = recipe.matchPercent >= 84;

  return (
    <article className="card flex h-full flex-col overflow-hidden transition duration-200 hover:-translate-y-1 hover:shadow-xl">
      <div className="relative aspect-[16/9] overflow-hidden bg-brand-soft">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={recipe.image} alt={recipe.title} loading="lazy" decoding="async" className="h-full w-full object-cover" />
        <span className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span className="badge bg-card/90 text-ink backdrop-blur">{recipe.cuisine}</span>
          <span className="badge bg-card/90 text-ink backdrop-blur">{recipe.dietary.replace("-", " ")}</span>
        </span>
        <span
          className={`absolute right-3 top-3 rounded-xl px-2.5 py-1 text-sm font-bold shadow ${
            best ? "bg-ok text-white" : recipe.matchPercent >= 55 ? "bg-warn text-white" : "bg-card/90 text-ink backdrop-blur"
          }`}
        >
          {recipe.matchPercent}%
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <div className="mb-1 flex items-center gap-1.5 text-[0.65rem] font-bold uppercase tracking-[0.12em] text-muted">
            {recipe.source === "chef" ? (
              <>
                <ChefHat size={12} aria-hidden /> Chef draft
              </>
            ) : (
              <>
                <UtensilsCrossed size={12} aria-hidden /> KitchenMate recipe
              </>
            )}
          </div>
          <h3 className="text-base font-semibold leading-snug">
            {recipe.slug ? (
              <Link href={`/recipes/${recipe.slug}`} className="hover:text-brand">
                {recipe.title}
              </Link>
            ) : (
              recipe.title
            )}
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
            <Users size={13} aria-hidden /> serves {recipe.servings}
          </span>
          {recipe.calories ? (
            <span className="inline-flex items-center gap-1">
              <Flame size={13} aria-hidden /> {Math.round(recipe.calories)} kcal
            </span>
          ) : null}
        </div>

        <div>
          <div className="progress-track" aria-hidden>
            <div className="progress-fill" style={{ width: `${recipe.matchPercent}%` }} />
          </div>
          <p className="mt-1.5 text-xs text-muted">
            {recipe.usedIngredients.length > 0
              ? `Uses ${recipe.usedIngredients.length} of your ingredient${recipe.usedIngredients.length === 1 ? "" : "s"}`
              : "Uses pantry basics"}
            {recipe.prepMinutes > 0 ? ` · prep ${formatMinutes(recipe.prepMinutes)}` : ""}
            {recipe.cookMinutes > 0 ? ` · cook ${formatMinutes(recipe.cookMinutes)}` : " · no cooking"}
          </p>
        </div>

        <dl className="space-y-1.5 text-xs">
          {available.length > 0 && (
            <div className="flex gap-1.5">
              <dt className="shrink-0 font-semibold text-ok">In your kitchen:</dt>
              <dd className="text-muted">{available.join(", ")}</dd>
            </div>
          )}
          {missingEssential.length > 0 && (
            <div className="flex gap-1.5">
              <dt className="flex shrink-0 items-center gap-1 font-semibold text-danger">
                <AlertTriangle size={11} aria-hidden /> Need:
              </dt>
              <dd className="text-muted">
                {missingEssential.map((line, index) => (
                  <span key={line.name} className="block">
                    {line.name}
                    {line.substitute ? <span className="text-muted"> — try {line.substitute}</span> : null}
                    {index < missingEssential.length - 1 ? "," : ""}
                  </span>
                ))}
              </dd>
            </div>
          )}
          {missingOther.length > 0 && (
            <div className="flex gap-1.5">
              <dt className="flex shrink-0 items-center gap-1 font-semibold text-warn">
                <Check size={11} aria-hidden /> Optional:
              </dt>
              <dd className="text-muted">
                {missingOther.map((line) => (
                  <span key={line.name} className="block">
                    {line.name}
                    {line.substitute ? <span> — try {line.substitute}</span> : null}
                  </span>
                ))}
              </dd>
            </div>
          )}
          {recipe.optional.length > 0 && (
            <div className="flex gap-1.5">
              <dt className="shrink-0 font-semibold text-muted">Nice to add:</dt>
              <dd className="text-muted">{recipe.optional.join(", ")}</dd>
            </div>
          )}
          <div className="flex gap-1.5">
            <dt className="shrink-0 font-semibold text-muted">Assumed basics:</dt>
            <dd className="text-muted">{recipe.pantryBasics.join(", ")}</dd>
          </div>
        </dl>

        {recipe.steps.length > 0 && (
          <details className="group rounded-xl border border-line bg-surface-2 px-3 py-2">
            <summary className="cursor-pointer list-none text-xs font-bold text-brand-strong marker:hidden dark:text-brand">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles size={13} aria-hidden /> Steps ({recipe.steps.length})
              </span>
            </summary>
            <ol className="mt-2 space-y-2 text-xs leading-relaxed text-muted">
              {recipe.steps.map((step, index) => (
                <li key={index} className="flex gap-2">
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[0.6rem] font-bold text-brand-strong dark:text-brand">
                    {index + 1}
                  </span>
                  <span>
                    {step.text}
                    {step.minutes ? <span className="ml-1 font-semibold text-ink">({formatQuantity(step.minutes)} min)</span> : null}
                  </span>
                </li>
              ))}
            </ol>
            {recipe.tips.length > 0 && (
              <div className="mt-2 border-t border-line pt-2 text-xs text-muted">
                <p className="font-semibold text-ink">Chef tips</p>
                <ul className="mt-1 list-disc space-y-1 pl-4">
                  {recipe.tips.slice(0, 3).map((tip) => (
                    <li key={tip}>{tip}</li>
                  ))}
                </ul>
              </div>
            )}
          </details>
        )}

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3">
          <span className={`badge ${best ? "badge-ok" : "badge-neutral"}`}>
            {best ? "Almost fully covered" : recipe.matchPercent >= 55 ? "A few extras needed" : "Uses part of your pantry"}
          </span>
          {recipe.slug ? (
            <Link href={`/recipes/${recipe.slug}`} className="btn btn-outline btn-sm">
              Full recipe
            </Link>
          ) : (
            <span className="text-[0.7rem] font-semibold text-muted">No shopping needed</span>
          )}
        </div>
      </div>
    </article>
  );
}
