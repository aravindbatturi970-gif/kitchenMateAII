"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { ensureDb, one, run } from "@/lib/db";
import { getIngredientIndex, resolveCanonical, normaliseText } from "@/lib/matching";
import { slugify } from "@/lib/constants";
import {
  RECIPE_IMAGE_FALLBACK,
  RECIPE_IMAGE_MAX_BYTES,
  RECIPE_IMAGE_TYPES,
  isValidImageUrl,
  sniffImageType,
} from "@/lib/recipe-image";
import { fail, field, fields, numericField, success, type ActionState } from "@/lib/action-utils";

const DIETARY = new Set(["vegetarian", "vegan", "eggetarian", "non-vegetarian"]);
const MEALS = new Set(["breakfast", "lunch", "snacks", "dinner"]);
const COST = new Set(["budget", "moderate", "premium"]);
const DIFFICULTY = new Set(["easy", "medium", "hard"]);

type AdminGuard = { ok: true; user: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>> } | { ok: false; error: string };

async function requireAdminUser(): Promise<AdminGuard> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "You need to be logged in." };
  if (user.role !== "admin") return { ok: false, error: "Admin access is required for this action." };
  return { ok: true, user };
}

function lines(value: string): string[] {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

type ParsedIngredient = { name: string; quantity: number; unit: string; optional: boolean; note: string | null };

function parseIngredients(raw: string): { items: ParsedIngredient[]; errors: string[] } {
  const items: ParsedIngredient[] = [];
  const errors: string[] = [];
  for (const [index, line] of lines(raw).entries()) {
    const parts = line.split("|").map((part) => part.trim());
    const name = parts[0] ?? "";
    const quantity = Number(parts[1]);
    const unit = parts[2] || "piece";
    const optional = (parts[3] ?? "").toLowerCase() === "optional";
    const note = parts[4] || null;
    if (!name || !Number.isFinite(quantity) || quantity <= 0) {
      errors.push(`Ingredient line ${index + 1} needs a name and a positive quantity.`);
      continue;
    }
    items.push({ name, quantity, unit, optional, note });
  }
  return { items, errors };
}

function parseSteps(raw: string): { items: Array<{ text: string; timer: number | null }>; errors: string[] } {
  const items: Array<{ text: string; timer: number | null }> = [];
  const errors: string[] = [];
  for (const [index, line] of lines(raw).entries()) {
    const [text, timerRaw] = line.split("|").map((part) => part.trim());
    if (!text || text.length < 5) {
      errors.push(`Step ${index + 1} is too short.`);
      continue;
    }
    const timer = timerRaw ? Number(timerRaw) : null;
    items.push({ text, timer: timer !== null && Number.isFinite(timer) && timer > 0 ? timer : null });
  }
  return { items, errors };
}

export async function saveRecipeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await ensureDb();
  const guard = await requireAdminUser();
  if (!guard.ok) return fail(guard.error);
  const user = guard.user;

  const id = field(formData, "id");
  const name = field(formData, "name");
  const description = field(formData, "description");
  const cuisine = field(formData, "cuisine") || "Indian";
  const dietary = field(formData, "dietary");
  const difficulty = field(formData, "difficulty") || "easy";
  const mealTypes = fields(formData, "mealTypes").filter((meal) => MEALS.has(meal));
  const prep = numericField(formData, "prepMinutes") ?? 0;
  const cook = numericField(formData, "cookMinutes") ?? 0;
  const servings = numericField(formData, "servings") ?? 2;
  const costBand = field(formData, "costBand") || "moderate";

  if (name.length < 3) return fail("Recipe name must be at least 3 characters.");
  if (description.length < 10) return fail("Add a description of at least 10 characters.");
  if (!DIETARY.has(dietary)) return fail("Choose a valid dietary type.");
  if (!DIFFICULTY.has(difficulty)) return fail("Choose a valid difficulty.");
  if (!COST.has(costBand)) return fail("Choose a valid cost band.");
  if (mealTypes.length === 0) return fail("Select at least one meal type.");
  if (prep < 0 || prep > 600 || cook < 0 || cook > 600) return fail("Times must be between 0 and 600 minutes.");
  if (servings < 1 || servings > 30) return fail("Servings must be between 1 and 30.");

  const { items: ingredientItems, errors: ingredientErrors } = parseIngredients(field(formData, "ingredients"));
  if (ingredientErrors.length > 0) return fail(ingredientErrors[0]);
  if (ingredientItems.length === 0) return fail("Add at least one ingredient.");
  const { items: stepItems, errors: stepErrors } = parseSteps(field(formData, "steps"));
  if (stepErrors.length > 0) return fail(stepErrors[0]);
  if (stepItems.length === 0) return fail("Add at least one cooking step.");

  const existing = id
    ? await one<{ id: string; slug: string }>("SELECT id, slug FROM recipes WHERE id = ?", [id])
    : null;
  if (id && !existing) return fail("Recipe not found.");

  let slug = existing?.slug ?? slugify(name);
  if (!slug) slug = `recipe-${randomUUID().slice(0, 8)}`;
  if (!existing) {
    let candidate = slug;
    let counter = 2;
    while (await one<{ id: string }>("SELECT id FROM recipes WHERE slug = ?", [candidate])) {
      candidate = `${slug}-${counter++}`;
    }
    slug = candidate;
  }

  const recipeId = existing?.id ?? randomUUID();

  // Image: an uploaded file wins over the path/URL field.
  const imageRaw = field(formData, "image");
  let image = isValidImageUrl(imageRaw) ? imageRaw : RECIPE_IMAGE_FALLBACK;
  let upload: { mime: string; base64: string } | null = null;
  const uploaded = formData.get("imageFile");
  if (uploaded instanceof File && uploaded.size > 0) {
    if (!(RECIPE_IMAGE_TYPES as readonly string[]).includes(uploaded.type)) {
      return fail("Recipe image must be a JPG, PNG, WebP or GIF file.");
    }
    if (uploaded.size > RECIPE_IMAGE_MAX_BYTES) {
      return fail("Recipe image must be 2 MB or smaller.");
    }
    const bytes = new Uint8Array(await uploaded.arrayBuffer());
    const sniffed = sniffImageType(bytes);
    if (!sniffed || sniffed !== uploaded.type) {
      return fail("Recipe image file is not a valid JPG, PNG, WebP or GIF.");
    }
    upload = { mime: sniffed, base64: Buffer.from(bytes).toString("base64") };
    image = `/api/recipe-image/${recipeId}?v=${Date.now()}`;
  }
  const allergens = field(formData, "allergens")
    .split(",")
    .map((item) => normaliseText(item))
    .filter(Boolean)
    .slice(0, 10);
  const tips = lines(field(formData, "tips")).slice(0, 8);
  const substitutions = lines(field(formData, "substitutions")).flatMap((line) => {
    const [pair, note] = line.split("|").map((part) => part.trim());
    const [from, to] = (pair ?? "").split("->").map((part) => part.trim());
    if (!from || !to) return [];
    return [{ from, to, note: note || `Use ${to} instead of ${from}.` }];
  });

  const nutrition = {
    calories: numericField(formData, "calories"),
    protein: numericField(formData, "protein"),
    carbs: numericField(formData, "carbs"),
    fat: numericField(formData, "fat"),
    fibre: numericField(formData, "fibre"),
  };
  for (const [label, value] of Object.entries(nutrition)) {
    if (value !== null && (value < 0 || value > 10000)) return fail(`${label} must be a positive number.`);
  }

  const published = formData.get("isPublished") ? 1 : 0;

  if (existing) {
    await run(
      `UPDATE recipes SET name = ?, description = ?, image = ?, cuisine = ?, meal_types = ?, dietary = ?,
         prep_minutes = ?, cook_minutes = ?, difficulty = ?, servings = ?, calories = ?, protein = ?, carbs = ?,
         fat = ?, fibre = ?, allergens = ?, tips = ?, substitutions = ?, cost_band = ?,
         est_cost_per_serving = ?, is_published = ? WHERE id = ?`,
      [
        name,
        description,
        image,
        cuisine,
        JSON.stringify(mealTypes),
        dietary,
        prep,
        cook,
        difficulty,
        servings,
        nutrition.calories,
        nutrition.protein,
        nutrition.carbs,
        nutrition.fat,
        nutrition.fibre,
        JSON.stringify(allergens),
        JSON.stringify(tips),
        JSON.stringify(substitutions),
        costBand,
        numericField(formData, "estCost"),
        published,
        recipeId,
      ],
    );
  } else {
    await run(
      `INSERT INTO recipes (id, slug, name, description, image, cuisine, meal_types, dietary, prep_minutes,
         cook_minutes, difficulty, servings, calories, protein, carbs, fat, fibre, allergens, tips,
         substitutions, cost_band, est_cost_per_serving, is_published, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        recipeId,
        slug,
        name,
        description,
        image,
        cuisine,
        JSON.stringify(mealTypes),
        dietary,
        prep,
        cook,
        difficulty,
        servings,
        nutrition.calories,
        nutrition.protein,
        nutrition.carbs,
        nutrition.fat,
        nutrition.fibre,
        JSON.stringify(allergens),
        JSON.stringify(tips),
        JSON.stringify(substitutions),
        costBand,
        numericField(formData, "estCost"),
        published,
        user.id,
      ],
    );
  }

  if (upload) {
    await run(
      `INSERT INTO recipe_images (recipe_id, mime, data, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(recipe_id) DO UPDATE SET mime = excluded.mime, data = excluded.data, updated_at = excluded.updated_at`,
      [recipeId, upload.mime, upload.base64, new Date().toISOString()],
    );
  }

  const index = await getIngredientIndex();
  await run("DELETE FROM recipe_ingredients WHERE recipe_id = ?", [recipeId]);
  for (const [sort, item] of ingredientItems.entries()) {
    const resolved = resolveCanonical(item.name, index);
    if (!index.category.get(resolved.canonical)) {
      await run(
        "INSERT INTO ingredients (canonical, name, aliases, category) VALUES (?, ?, '[]', 'other') ON CONFLICT(canonical) DO NOTHING",
        [resolved.canonical, item.name],
      );
    }
    await run(
      `INSERT INTO recipe_ingredients (recipe_id, name, canonical, quantity, unit, note, optional, sort)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        recipeId,
        index.display.get(resolved.canonical) ?? item.name,
        resolved.canonical,
        item.quantity,
        item.unit,
        item.note,
        item.optional ? 1 : 0,
        sort,
      ],
    );
  }

  await run("DELETE FROM recipe_instructions WHERE recipe_id = ?", [recipeId]);
  for (const [indexStep, step] of stepItems.entries()) {
    await run("INSERT INTO recipe_instructions (recipe_id, step, text, timer_minutes) VALUES (?, ?, ?, ?)", [
      recipeId,
      indexStep + 1,
      step.text,
      step.timer,
    ]);
  }

  revalidatePath("/admin");
  revalidatePath("/recipes");
  revalidatePath(`/recipes/${slug}`);
  return success(existing ? "Recipe updated." : "Recipe created.", { link: `/recipes/${slug}` });
}

export async function deleteRecipeAction(recipeId: string): Promise<ActionState> {
  await ensureDb();
  const guard = await requireAdminUser();
  if (!guard.ok) return fail(guard.error);
  if (!recipeId) return fail("Invalid recipe.");
  const recipe = await one<{ id: string; name: string; slug: string }>(
    "SELECT id, name, slug FROM recipes WHERE id = ?",
    [recipeId],
  );
  if (!recipe) return fail("Recipe not found.");
  await run("DELETE FROM recipe_images WHERE recipe_id = ?", [recipeId]);
  await run("DELETE FROM recipes WHERE id = ?", [recipeId]);
  revalidatePath("/admin");
  revalidatePath("/recipes");
  revalidatePath(`/recipes/${recipe.slug}`);
  return success(`Deleted "${recipe.name}".`);
}

export async function setRecipePublishedAction(recipeId: string, published: boolean): Promise<ActionState> {
  await ensureDb();
  const guard = await requireAdminUser();
  if (!guard.ok) return fail(guard.error);
  if (typeof recipeId !== "string" || !recipeId) return fail("Invalid recipe.");
  const recipe = await one<{ id: string; name: string; slug: string }>(
    "SELECT id, name, slug FROM recipes WHERE id = ?",
    [recipeId],
  );
  if (!recipe) return fail("Recipe not found.");
  const next = published ? 1 : 0;
  await run("UPDATE recipes SET is_published = ? WHERE id = ?", [next, recipeId]);
  revalidatePath("/admin");
  revalidatePath("/recipes");
  revalidatePath(`/recipes/${recipe.slug}`);
  return success(
    next
      ? `"${recipe.name}" is published and now shows on the site.`
      : `"${recipe.name}" is unpublished and hidden from users.`,
  );
}

export async function saveCategoryAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const guard = await requireAdminUser();
  if (!guard.ok) return fail(guard.error);
  const name = field(formData, "name");
  const icon = field(formData, "icon") || "🍽️";
  if (name.length < 2) return fail("Category name is too short.");
  const slug = slugify(field(formData, "slug") || name);
  if (!slug) return fail("Could not build a category slug.");
  const sort = numericField(formData, "sort") ?? 99;
  await run(
    `INSERT INTO ingredient_categories (slug, name, icon, sort) VALUES (?, ?, ?, ?)
     ON CONFLICT(slug) DO UPDATE SET name = excluded.name, icon = excluded.icon, sort = excluded.sort`,
    [slug, name, icon.slice(0, 4), sort],
  );
  revalidatePath("/admin");
  revalidatePath("/kitchen");
  return success(`Category "${name}" saved.`);
}

export async function deleteCategoryAction(slug: string): Promise<ActionState> {
  const guard = await requireAdminUser();
  if (!guard.ok) return fail(guard.error);
  const used = await one<{ count: number }>("SELECT COUNT(*) AS count FROM ingredients WHERE category = ?", [slug]);
  if (Number(used?.count ?? 0) > 0) {
    return fail("This category is still used by ingredients. Move those ingredients first.");
  }
  await run("DELETE FROM ingredient_categories WHERE slug = ?", [slug]);
  revalidatePath("/admin");
  return success("Category deleted.");
}

export async function resolveFeedbackAction(id: string, status: string): Promise<ActionState> {
  const guard = await requireAdminUser();
  if (!guard.ok) return fail(guard.error);
  if (!["open", "resolved"].includes(status)) return fail("Invalid status.");
  await run("UPDATE user_feedback SET status = ? WHERE id = ?", [status, id]);
  revalidatePath("/admin");
  return success(status === "resolved" ? "Report marked resolved." : "Report reopened.");
}
