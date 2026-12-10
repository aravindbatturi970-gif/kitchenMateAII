import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/guards";
import { getRecipeBySlug } from "@/lib/data";
import { CookMode } from "@/components/cook-mode";

export const metadata: Metadata = { title: "Cooking mode" };
export const dynamic = "force-dynamic";

export default async function CookPage({ params }: { params: Promise<{ slug: string }> }) {
  const user = await requireUser();
  const { slug } = await params;
  const record = await getRecipeBySlug(slug, user.id);
  if (!record) notFound();

  return (
    <CookMode
      name={record.recipe.name}
      slug={record.recipe.slug}
      servings={record.recipe.servings}
      steps={record.instructions.map((instruction) => ({
        step: instruction.step,
        text: instruction.text,
        timer_minutes: instruction.timer_minutes,
      }))}
    />
  );
}
