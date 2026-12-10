import type { Metadata } from "next";
import { requireUser } from "@/lib/guards";
import { ensureDefaultShoppingList, getShoppingItems, getShoppingLists } from "@/lib/data";
import { all } from "@/lib/db";
import { ShoppingManager } from "@/components/shopping-manager";

export const metadata: Metadata = { title: "Shopping List" };
export const dynamic = "force-dynamic";

export default async function ShoppingPage({ searchParams }: { searchParams: Promise<{ list?: string }> }) {
  const user = await requireUser();
  const params = await searchParams;
  const lists = await getShoppingLists(user.id);
  if (lists.length === 0) await ensureDefaultShoppingList(user.id);
  const refreshed = lists.length === 0 ? await getShoppingLists(user.id) : lists;
  const items = await getShoppingItems(refreshed);
  const categories = await all<{ slug: string; name: string; icon: string }>(
    "SELECT slug, name, icon FROM ingredient_categories ORDER BY sort, name",
  );

  const activeListId = params.list && refreshed.some((list) => list.id === params.list) ? params.list : refreshed[0]?.id ?? null;

  return (
    <ShoppingManager
      lists={refreshed.map((list) => ({
        id: list.id,
        name: list.name,
        item_count: Number(list.item_count ?? 0),
        pending_count: Number(list.pending_count ?? 0),
      }))}
      items={items.map((item) => ({
        id: item.id,
        list_id: item.list_id,
        name: item.name,
        category: item.category,
        quantity: Number(item.quantity),
        unit: item.unit,
        purchased: Number(item.purchased),
      }))}
      activeListId={activeListId}
      categories={categories}
    />
  );
}
