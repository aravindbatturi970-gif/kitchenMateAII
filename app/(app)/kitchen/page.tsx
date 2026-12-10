import type { Metadata } from "next";
import { all } from "@/lib/db";
import { requireUser } from "@/lib/guards";
import { getUserContext, listInventory } from "@/lib/data";
import { aiStatus } from "@/lib/ai";
import { KitchenManager, type KitchenItem } from "@/components/kitchen-manager";

export const metadata: Metadata = { title: "My Kitchen" };
export const dynamic = "force-dynamic";

export default async function KitchenPage({
  searchParams,
}: {
  searchParams: Promise<{ add?: string; scan?: string; voice?: string; filter?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const [inventory, context, categories, status] = await Promise.all([
    listInventory(user.id),
    getUserContext(user.id),
    all<{ slug: string; name: string; icon: string }>(
      "SELECT slug, name, icon FROM ingredient_categories ORDER BY sort, name",
    ),
    Promise.resolve(aiStatus()),
  ]);

  const initialMode =
    params.add === "1"
      ? "add"
      : params.scan === "1"
        ? "scan"
        : params.voice === "1"
          ? "voice"
          : params.filter === "expiring" || params.filter === "expired"
            ? null
            : null;

  const items: KitchenItem[] = inventory.map((item) => ({
    id: item.id,
    name: item.name,
    category: item.category,
    quantity: Number(item.quantity),
    unit: item.unit,
    purchase_date: item.purchase_date ?? null,
    expiry_date: item.expiry_date ?? null,
    location: item.location ?? null,
    notes: item.notes ?? null,
    created_at: item.created_at,
  }));

  return (
    <KitchenManager
      items={items}
      categories={categories}
      pantryStaples={context.pantryStaples}
      aiConfigured={status.configured}
      voiceLanguage={context.profile.voice_language}
      initialMode={initialMode}
    />
  );
}
