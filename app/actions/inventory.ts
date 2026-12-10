"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { ensureDb, one, run } from "@/lib/db";
import { getIngredientIndex, resolveCanonical } from "@/lib/matching";
import { categories } from "@/lib/seed-data";
import { fail, field, numericField, success, type ActionState } from "@/lib/action-utils";

const CATEGORY_SLUGS = new Set(categories.map((category) => category.slug));
const CATEGORY_NAMES = new Map(categories.map((category) => [category.name.toLowerCase(), category.slug]));

async function resolveInput(nameRaw: string, categoryRaw: string) {
  const index = await getIngredientIndex();
  const { canonical, matched } = resolveCanonical(nameRaw, index);
  const knownCategory = index.category.get(canonical);
  let category = categoryRaw;
  if (CATEGORY_NAMES.has(categoryRaw.toLowerCase())) {
    category = CATEGORY_NAMES.get(categoryRaw.toLowerCase()) as string;
  }
  if (!CATEGORY_SLUGS.has(category)) {
    category = knownCategory && CATEGORY_SLUGS.has(knownCategory) ? knownCategory : "other";
  }
  if (!knownCategory) {
    await run(
      "INSERT INTO ingredients (canonical, name, aliases, category) VALUES (?, ?, '[]', ?) ON CONFLICT(canonical) DO NOTHING",
      [canonical, nameRaw.trim(), category],
    );
  }
  return {
    canonical,
    category,
    displayName: matched ? index.display.get(canonical) ?? nameRaw.trim() : nameRaw.trim(),
    matched,
  };
}

function validateQuantity(value: number | null): number | null {
  if (value === null || !Number.isFinite(value)) return null;
  if (value <= 0 || value > 100000) return null;
  return Math.round(value * 1000) / 1000;
}

function normaliseDate(value: string): string | null {
  if (!value) return null;
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) return null;
  return new Date(parsed).toISOString().slice(0, 10);
}

async function insertOrMerge(userId: string, item: {
  canonical: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  purchaseDate: string | null;
  expiryDate: string | null;
  location: string | null;
  notes: string | null;
}) {
  await run(
    `INSERT INTO kitchen_inventory
       (id, user_id, name, canonical, category, quantity, unit, purchase_date, expiry_date, location, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, canonical, unit) DO UPDATE SET
       quantity = kitchen_inventory.quantity + excluded.quantity,
       expiry_date = COALESCE(excluded.expiry_date, kitchen_inventory.expiry_date),
       updated_at = ?`,
    [
      randomUUID(),
      userId,
      item.name,
      item.canonical,
      item.category,
      item.quantity,
      item.unit,
      item.purchaseDate,
      item.expiryDate,
      item.location,
      item.notes,
      new Date().toISOString(),
    ],
  );
}

function bustCache() {
  for (const path of ["/dashboard", "/kitchen", "/recipes", "/shopping", "/planner", "/notifications"]) {
    revalidatePath(path);
  }
}

export async function addIngredientAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await ensureDb();
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");

  const nameRaw = field(formData, "name");
  if (nameRaw.length < 2) return fail("Enter an ingredient name.");
  const quantity = validateQuantity(numericField(formData, "quantity"));
  if (quantity === null) return fail("Enter a quantity between 0 and 100,000.");
  const unit = field(formData, "unit") || "piece";
  const purchase = normaliseDate(field(formData, "purchaseDate"));
  const expiry = normaliseDate(field(formData, "expiryDate"));
  if (purchase && expiry && expiry < purchase) {
    return fail("Expiry date cannot be before the purchase date.");
  }

  const resolved = await resolveInput(nameRaw, field(formData, "category"));
  await insertOrMerge(user.id, {
    canonical: resolved.canonical,
    name: resolved.displayName,
    category: resolved.category,
    quantity,
    unit,
    purchaseDate: purchase,
    expiryDate: expiry,
    location: field(formData, "location") || null,
    notes: field(formData, "notes") || null,
  });
  bustCache();
  return success(`${resolved.displayName} saved to your kitchen.`);
}

export async function updateIngredientAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await ensureDb();
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  const id = field(formData, "id");
  if (!id) return fail("Missing ingredient.");

  const existing = await one<{ id: string }>(
    "SELECT id FROM kitchen_inventory WHERE id = ? AND user_id = ?",
    [id, user.id],
  );
  if (!existing) return fail("That ingredient was not found in your kitchen.");

  const nameRaw = field(formData, "name");
  const quantity = validateQuantity(numericField(formData, "quantity"));
  if (nameRaw.length < 2) return fail("Enter an ingredient name.");
  if (quantity === null) return fail("Enter a quantity greater than 0.");
  const resolved = await resolveInput(nameRaw, field(formData, "category"));

  await run(
    `UPDATE kitchen_inventory SET name = ?, canonical = ?, category = ?, quantity = ?, unit = ?,
       purchase_date = ?, expiry_date = ?, location = ?, notes = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`,
    [
      resolved.displayName,
      resolved.canonical,
      resolved.category,
      quantity,
      field(formData, "unit") || "piece",
      normaliseDate(field(formData, "purchaseDate")),
      normaliseDate(field(formData, "expiryDate")),
      field(formData, "location") || null,
      field(formData, "notes") || null,
      new Date().toISOString(),
      id,
      user.id,
    ],
  );
  bustCache();
  return success("Ingredient updated.");
}

export async function deleteIngredientAction(id: string): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  await run("DELETE FROM kitchen_inventory WHERE id = ? AND user_id = ?", [id, user.id]);
  bustCache();
  return success("Ingredient removed.");
}

export async function markIngredientFinishedAction(id: string): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  await run("DELETE FROM kitchen_inventory WHERE id = ? AND user_id = ?", [id, user.id]);
  bustCache();
  return success("Marked as finished and removed from your kitchen.");
}

export async function adjustIngredientQuantityAction(id: string, delta: number): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  if (!Number.isFinite(delta) || Math.abs(delta) > 1000) return fail("Invalid quantity change.");
  const row = await one<{ quantity: number }>(
    "SELECT quantity FROM kitchen_inventory WHERE id = ? AND user_id = ?",
    [id, user.id],
  );
  if (!row) return fail("Ingredient not found.");
  const next = Math.max(0, Math.round((Number(row.quantity) + delta) * 1000) / 1000);
  if (next === 0) {
    await run("DELETE FROM kitchen_inventory WHERE id = ? AND user_id = ?", [id, user.id]);
    bustCache();
    return success("Ingredient finished and removed.");
  }
  await run("UPDATE kitchen_inventory SET quantity = ?, updated_at = ? WHERE id = ? AND user_id = ?", [
    next,
    new Date().toISOString(),
    id,
    user.id,
  ]);
  bustCache();
  return success("Stock updated.");
}

export type BulkItem = {
  name: string;
  quantity?: number;
  unit?: string;
  category?: string;
};

export async function bulkAddIngredientsAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  const raw = field(formData, "items");
  if (!raw) return fail("No ingredients to save.");
  let items: BulkItem[];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return fail("Invalid ingredient payload.");
    items = parsed;
  } catch {
    return fail("Could not read the ingredient list. Try again.");
  }
  if (items.length === 0) return fail("Select at least one ingredient.");
  if (items.length > 60) return fail("Too many ingredients at once. Add up to 60 at a time.");

  let saved = 0;
  const errors: string[] = [];
  for (const item of items) {
    const name = String(item.name ?? "").trim();
    const quantity = validateQuantity(Number(item.quantity));
    if (name.length < 2 || quantity === null) {
      errors.push(name || "unnamed item");
      continue;
    }
    const resolved = await resolveInput(name, String(item.category ?? ""));
    await insertOrMerge(user.id, {
      canonical: resolved.canonical,
      name: resolved.displayName,
      category: resolved.category,
      quantity,
      unit: String(item.unit ?? "") || "piece",
      purchaseDate: null,
      expiryDate: null,
      location: null,
      notes: "Added via quick capture",
    });
    saved += 1;
  }
  bustCache();
  if (saved === 0) return fail("None of the ingredients could be saved. Check quantities and try again.");
  return success(
    `Added ${saved} ingredient${saved === 1 ? "" : "s"} to your kitchen.`,
    errors.length > 0 ? { warning: `Skipped: ${errors.join(", ")}.` } : {},
  );
}

export async function savePantryStaplesAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  const selected = formData
    .getAll("staples")
    .map((value) => (typeof value === "string" ? value.trim().toLowerCase() : ""))
    .filter(Boolean);
  const custom = field(formData, "customStaples")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter((item) => item.length > 1 && item.length < 40);
  const staples = [...new Set([...selected, ...custom])].slice(0, 60);
  await run("UPDATE user_profiles SET pantry_staples = ?, updated_at = ? WHERE user_id = ?", [
    JSON.stringify(staples),
    new Date().toISOString(),
    user.id,
  ]);
  revalidatePath("/dashboard");
  revalidatePath("/recipes");
  revalidatePath("/settings");
  return success(
    staples.length === 0
      ? "Pantry staples cleared. Recipes now require every ingredient to be in stock."
      : `Saved ${staples.length} confirmed pantry staple${staples.length === 1 ? "" : "s"}.`,
  );
}
