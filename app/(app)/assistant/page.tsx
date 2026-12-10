import type { Metadata } from "next";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { requireUser } from "@/lib/guards";
import { aiStatus } from "@/lib/ai";
import { listInventory, getRecipeBySlug } from "@/lib/data";
import { AssistantChat } from "@/components/assistant-chat";

export const metadata: Metadata = { title: "AI Assistant" };
export const dynamic = "force-dynamic";

export default async function AssistantPage({
  searchParams,
}: {
  searchParams: Promise<{ recipe?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const [status, inventory] = await Promise.all([Promise.resolve(aiStatus()), listInventory(user.id)]);
  const recipe = params.recipe ? await getRecipeBySlug(params.recipe, user.id) : null;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header>
        <p className="eyebrow">AI cooking assistant</p>
        <h1 className="mt-1 text-3xl">What are we cooking?</h1>
        <p className="mt-1 text-sm text-muted">
          Ask about what you can make, substitutions, portions or technique. Answers use your confirmed
          kitchen inventory and respect your diet and allergies.
        </p>
      </header>

      {recipe && (
        <div className="card flex items-center justify-between gap-3 p-3">
          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={recipe.recipe.image} alt="" className="h-10 w-10 rounded-lg object-cover" />
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.1em] text-muted">Asking about</p>
              <p className="text-sm font-semibold">{recipe.recipe.name}</p>
            </div>
          </div>
          <Link href={`/recipes/${recipe.recipe.slug}`} className="btn btn-outline btn-sm">
            Back to recipe
          </Link>
        </div>
      )}

      <AssistantChat
        aiConfigured={status.configured}
        recipeName={recipe?.recipe.name ?? null}
        inventoryCount={inventory.length}
        recipeSlug={params.recipe ?? null}
      />

      <p className="flex items-start gap-2 text-xs text-muted">
        <Sparkles size={14} className="mt-0.5 shrink-0" aria-hidden />
        AI answers can be imperfect. Verify allergens, cooking temperatures and food safety yourself. Nutrition
        values are estimates, not medical advice.
      </p>
    </div>
  );
}
