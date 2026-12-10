"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { ensureDb, one, run } from "@/lib/db";
import { convertQuantity, getIngredientIndex, resolveCanonical, unitFamily } from "@/lib/matching";
import { ensureDefaultShoppingList, getRecipeBySlug, getUserContext, listInventory } from "@/lib/data";
import { fail, field, numericField, success, type ActionState } from "@/lib/action-utils";

function bust() {
  revalidatePath("/shopping");
  revalidatePath("/dashboard");
  revalidatePath("/recipes");
}

async function ownedList(userId: string, listId: string) {
  return one<{ id: string; name: string }>(
    "SELECT id, name FROM shopping_lists WHERE id = ? AND user_id = ?",
    [listId, userId],
  );
}

export async function createShoppingListAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  const name = field(formData, "name") || "New list";
  if (name.length > 60) return fail("List name is too long.");
  await run("INSERT INTO shopping_lists (id, user_id, name) VALUES (?, ?, ?)", [
    randomUUID(),
    user.id,
    name,
  ]);
  bust();
  return success(`Created "${name}".`);
}

export async function renameShoppingListAction(listId: string, name: string): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  const trimmed = name.trim();
  if (!trimmed) return fail("List name cannot be empty.");
  const list = await ownedList(user.id, listId);
  if (!list) return fail("List not found.");
  await run("UPDATE shopping_lists SET name = ?, updated_at = ? WHERE id = ? AND user_id = ?", [
    trimmed.slice(0, 60),
    new Date().toISOString(),
    listId,
    user.id,
  ]);
  bust();
  return success("List renamed.");
}

export async function deleteShoppingListAction(listId: string): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  const list = await ownedList(user.id, listId);
  if (!list) return fail("List not found.");
  await run("DELETE FROM shopping_lists WHERE id = ? AND user_id = ?", [listId, user.id]);
  bust();
  return success("List deleted.");
}

export async function addShoppingItemAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await ensureDb();
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  const listId = field(formData, "listId") || (await ensureDefaultShoppingList(user.id));
  const list = await ownedList(user.id, listId);
  if (!list) return fail("Shopping list not found.");

  const name = field(formData, "name");
  const quantity = numericField(formData, "quantity") ?? 1;
  const unit = field(formData, "unit") || "piece";
  if (name.length < 2) return fail("Enter an item name.");
  if (quantity <= 0 || quantity > 10000) return fail("Enter a quantity between 0 and 10,000.");

  const index = await getIngredientIndex();
  const resolved = resolveCanonical(name, index);
  const category = index.category.get(resolved.canonical) ?? (field(formData, "category") || "other");

  const stock = await listInventory(user.id);
  const inKitchen = stock.find((item) => item.canonical === resolved.canonical);

  const existing = await one<{ id: string; quantity: number }>(
    `SELECT id, quantity FROM shopping_list_items
      WHERE list_id = ? AND canonical = ? AND unit = ? AND purchased = 0`,
    [listId, resolved.canonical, unit],
  );
  if (existing) {
    const next = Math.max(Number(existing.quantity), quantity);
    await run("UPDATE shopping_list_items SET quantity = ? WHERE id = ?", [next, existing.id]);
  } else {
    await run(
      `INSERT INTO shopping_list_items (id, list_id, user_id, name, canonical, category, quantity, unit)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        randomUUID(),
        listId,
        user.id,
        index.display.get(resolved.canonical) ?? name,
        resolved.canonical,
        category,
        quantity,
        unit,
      ],
    );
  }
  await run("UPDATE shopping_lists SET updated_at = ? WHERE id = ?", [new Date().toISOString(), listId]);
  bust();
  return success(`Added ${name} to ${list.name}.`, {
    warning: inKitchen
      ? `You already have ${inKitchen.quantity} ${inKitchen.unit} of ${inKitchen.name} in the kitchen. Buy only if you need more.`
      : undefined,
  });
}

export async function updateShoppingItemAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  const id = field(formData, "id");
  const quantity = numericField(formData, "quantity");
  const unit = field(formData, "unit") || "piece";
  if (!id) return fail("Missing item.");
  if (quantity === null || quantity <= 0 || quantity > 10000) return fail("Enter a quantity greater than 0.");
  const owned = await one<{ id: string }>(
    "SELECT id FROM shopping_list_items WHERE id = ? AND user_id = ?",
    [id, user.id],
  );
  if (!owned) return fail("Item not found.");
  await run("UPDATE shopping_list_items SET quantity = ?, unit = ? WHERE id = ? AND user_id = ?", [
    quantity,
    unit,
    id,
    user.id,
  ]);
  bust();
  return success("Item updated.");
}

export async function togglePurchasedAction(id: string): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  const row = await one<{ purchased: number }>(
    "SELECT purchased FROM shopping_list_items WHERE id = ? AND user_id = ?",
    [id, user.id],
  );
  if (!row) return fail("Item not found.");
  await run("UPDATE shopping_list_items SET purchased = ? WHERE id = ? AND user_id = ?", [
    row.purchased ? 0 : 1,
    id,
    user.id,
  ]);
  bust();
  return success("Item updated.");
}

export async function deleteShoppingItemAction(id: string): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  await run("DELETE FROM shopping_list_items WHERE id = ? AND user_id = ?", [id, user.id]);
  bust();
  return success("Item removed.");
}

export async function clearPurchasedAction(listId: string): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  const list = await ownedList(user.id, listId);
  if (!list) return fail("List not found.");
  const result = await run("DELETE FROM shopping_list_items WHERE list_id = ? AND user_id = ? AND purchased = 1", [
    listId,
    user.id,
  ]);
  bust();
  return success(`Cleared ${result.rowsAffected} purchased item${result.rowsAffected === 1 ? "" : "s"}.`);
}

type Shortfall = {
  name: string;
  canonical: string;
  category: string;
  quantity: number;
  unit: string;
  alreadyInKitchen: number;
};

async function computeShortfalls(
  userId: string,
  recipeSlug: string,
  servings: number,
  listId: string,
): Promise<{ added: number; warnings: string[]; items: Shortfall[] } | { error: string }> {
  const recipe = await getRecipeBySlug(recipeSlug, userId);
  if (!recipe) return { error: "Recipe not found." };
  const inventory = await listInventory(userId);
  const context = await getUserContext(userId);
  const staples = new Set(context.pantryStaples.map((item) => item.toLowerCase()));
  const index = await getIngredientIndex();
  const factor = servings / recipe.recipe.servings;
  const shortfalls: Shortfall[] = [];
  const warnings: string[] = [];

  for (const ingredient of recipe.ingredients) {
    if (ingredient.optional) continue;
    if (staples.has(ingredient.canonical.toLowerCase())) continue;
    const needed = Math.round(Number(ingredient.quantity) * factor * 100) / 100;
    const stocks = inventory.filter((item) => item.canonical === ingredient.canonical);
    let available = 0;
    let comparable = false;
    for (const stock of stocks) {
      const converted = convertQuantity(Number(stock.quantity), stock.unit, ingredient.unit);
      if (converted !== null) {
        available += converted;
        comparable = true;
      }
    }
    if (!comparable && stocks.length > 0 && unitFamily(ingredient.unit) === "count") {
      available = 1;
      comparable = true;
    }
    if (comparable && available >= needed) continue;
    const missingQty = comparable ? Math.max(0.1, Math.round((needed - available) * 100) / 100) : needed;
    shortfalls.push({
      name: ingredient.name,
      canonical: ingredient.canonical,
      category: index.category.get(ingredient.canonical) ?? "other",
      quantity: missingQty,
      unit: ingredient.unit,
      alreadyInKitchen: comparable ? available : stocks.length > 0 ? 1 : 0,
    });
  }

  const existing = await one<{ count: number }>(
    "SELECT COUNT(*) AS count FROM shopping_list_items WHERE list_id = ? AND purchased = 0",
    [listId],
  );
  if (Number(existing?.count ?? 0) + shortfalls.length > 500) {
    return { error: "This list is very long. Create a new list for this recipe." };
  }

  let added = 0;
  for (const item of shortfalls) {
    const duplicate = await one<{ id: string; quantity: number }>(
      `SELECT id, quantity FROM shopping_list_items
        WHERE list_id = ? AND canonical = ? AND unit = ? AND purchased = 0`,
      [listId, item.canonical, item.unit],
    );
    if (duplicate) {
      await run("UPDATE shopping_list_items SET quantity = ? WHERE id = ?", [
        Math.max(Number(duplicate.quantity), item.quantity),
        duplicate.id,
      ]);
    } else {
      await run(
        `INSERT INTO shopping_list_items (id, list_id, user_id, name, canonical, category, quantity, unit, recipe_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          randomUUID(),
          listId,
          userId,
          item.name,
          item.canonical,
          item.category,
          item.quantity,
          item.unit,
          recipe.recipe.id,
        ],
      );
    }
    if (item.alreadyInKitchen > 0) {
      warnings.push(`${item.name}: only ${item.alreadyInKitchen} ${item.unit} in stock`);
    }
    added += 1;
  }
  await run("UPDATE shopping_lists SET updated_at = ? WHERE id = ?", [new Date().toISOString(), listId]);
  return { added, warnings, items: shortfalls };
}

export async function addMissingToShoppingListAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  const slug = field(formData, "slug");
  const servings = Math.max(1, Math.min(30, numericField(formData, "servings") ?? 2));
  if (!slug) return fail("Recipe not specified.");
  const listId = await ensureDefaultShoppingList(user.id);
  const result = await computeShortfalls(user.id, slug, servings, listId);
  bust();
  if ("error" in result) return fail(result.error);
  if (result.added === 0) {
    return success("Nothing to buy — you already have every required ingredient at these servings.");
  }
  return success(
    `Added ${result.added} missing ingredient${result.added === 1 ? "" : "s"} to your shopping list.`,
    { link: "/shopping", warning: result.warnings.slice(0, 3).join(" · ") || undefined },
  );
}

export async function addRecipeToShoppingListAction(formData: FormData): Promise<void> {
  await addMissingToShoppingListAction(null, formData);
}

export async function addMissingItemsFromPlan(
  userId: string,
  slugs: Array<{ slug: string; servings: number }>,
  listName: string,
): Promise<{ added: number; listId: string }> {
  const listId = randomUUID();
  await run("INSERT INTO shopping_lists (id, user_id, name) VALUES (?, ?, ?)", [listId, userId, listName]);
  let added = 0;
  for (const item of slugs) {
    const result = await computeShortfalls(userId, item.slug, item.servings, listId);
    if (!("error" in result)) added += result.added;
  }
  return { added, listId };
}
