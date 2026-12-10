import { all } from "./db";
import { parseJsonList } from "./constants";

export type InventoryRow = {
  id: string;
  name: string;
  canonical: string;
  category: string;
  quantity: number | string;
  unit: string;
  expiry_date: string | null;
  purchase_date?: string | null;
  location?: string | null;
  notes?: string | null;
  created_at?: string;
};

export type RecipeRow = {
  id: string;
  slug: string;
  name: string;
  description: string;
  image: string;
  cuisine: string;
  meal_types: string;
  dietary: string;
  prep_minutes: number;
  cook_minutes: number;
  difficulty: string;
  servings: number;
  calories: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  fibre: number | null;
  allergens: string;
  tips: string;
  substitutions: string;
  cost_band: string;
  est_cost_per_serving: number | null;
  is_published: number;
};

export type RecipeIngredientRow = {
  id: number;
  recipe_id: string;
  name: string;
  canonical: string;
  quantity: number | string;
  unit: string;
  note: string | null;
  optional: number;
  sort: number;
};

export type InstructionRow = { recipe_id: string; step: number; text: string; timer_minutes: number | null };

export type IngredientStatus = "available" | "low" | "missing" | "staple" | "optional";

export type MatchLine = {
  name: string;
  canonical: string;
  quantity: number;
  unit: string;
  status: IngredientStatus;
  available: number;
  note?: string;
  optional: boolean;
};

export type MatchResult = {
  lines: MatchLine[];
  requiredCount: number;
  availableCount: number;
  missing: MatchLine[];
  low: MatchLine[];
  missingCount: number;
  canCook: boolean;
  ratio: number;
  usesExpiring: number;
  blockedByAllergen: boolean;
  blockedByDiet: boolean;
  dietBlockReason?: string;
};

const MASS: Record<string, number> = {
  g: 1,
  gm: 1,
  gms: 1,
  gram: 1,
  grams: 1,
  kg: 1000,
  kgs: 1000,
  kilogram: 1000,
  kilograms: 1000,
  mg: 0.001,
};

const VOLUME: Record<string, number> = {
  ml: 1,
  millilitre: 1,
  milliliter: 1,
  l: 1000,
  lt: 1000,
  litre: 1000,
  liter: 1000,
  litres: 1000,
  liters: 1000,
  tsp: 5,
  teaspoon: 5,
  teaspoons: 5,
  tbsp: 15,
  tablespoon: 15,
  tablespoons: 15,
  cup: 240,
  cups: 240,
};

const COUNT = new Set([
  "piece",
  "pieces",
  "pc",
  "pcs",
  "clove",
  "cloves",
  "bunch",
  "bunches",
  "sprig",
  "sprigs",
  "slice",
  "slices",
  "pinch",
  "pinches",
  "can",
  "cans",
  "packet",
  "packets",
  "pack",
  "dozen",
]);

export function normalizeUnit(unit: string): string {
  return unit.trim().toLowerCase().replace(/\./g, "");
}

export function unitFamily(unit: string): "mass" | "volume" | "count" | "unknown" {
  const normalized = normalizeUnit(unit);
  if (MASS[normalized] !== undefined) return "mass";
  if (VOLUME[normalized] !== undefined) return "volume";
  if (COUNT.has(normalized)) return "count";
  return "unknown";
}

export function convertQuantity(quantity: number, fromUnit: string, toUnit: string): number | null {
  const from = normalizeUnit(fromUnit);
  const to = normalizeUnit(toUnit);
  if (from === to) return quantity;
  const family = unitFamily(from);
  if (family !== unitFamily(to)) return null;
  if (family === "mass") return (quantity * MASS[from]) / MASS[to];
  if (family === "volume") return (quantity * VOLUME[from]) / VOLUME[to];
  if (family === "count") return quantity;
  return null;
}

export function normaliseText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export type AliasIndex = {
  byKey: Map<string, string>;
  display: Map<string, string>;
  category: Map<string, string>;
  allergen: Map<string, string | null>;
  staples: Set<string>;
};

const globalForIndex = globalThis as unknown as { __kmIndex?: { at: number; value: AliasIndex } };

export async function getIngredientIndex(): Promise<AliasIndex> {
  const cached = globalForIndex.__kmIndex;
  if (cached && Date.now() - cached.at < 60_000) return cached.value;

  const rows = await all<{
    canonical: string;
    name: string;
    aliases: string;
    category: string;
    allergen: string | null;
    is_staple: number;
  }>("SELECT canonical, name, aliases, category, allergen, is_staple FROM ingredients");

  const index: AliasIndex = {
    byKey: new Map(),
    display: new Map(),
    category: new Map(),
    allergen: new Map(),
    staples: new Set(),
  };

  for (const row of rows) {
    const canonical = row.canonical;
    index.display.set(canonical, row.name);
    index.category.set(canonical, row.category);
    index.allergen.set(canonical, row.allergen);
    if (row.is_staple) index.staples.add(canonical);
    const keys = new Set<string>([canonical, row.name, ...parseJsonList<string>(row.aliases)]);
    for (const key of keys) {
      const normalized = normaliseText(key);
      if (!normalized) continue;
      index.byKey.set(normalized, canonical);
      // simple plural forms
      if (!normalized.endsWith("s")) index.byKey.set(`${normalized}s`, canonical);
      if (normalized.endsWith("es") && normalized.length > 5) {
        index.byKey.set(normalized.slice(0, -2), canonical);
      }
      if (normalized.endsWith("s") && normalized.length > 4) {
        index.byKey.set(normalized.slice(0, -1), canonical);
      }
    }
  }

  globalForIndex.__kmIndex = { at: Date.now(), value: index };
  return index;
}

export function resolveCanonical(raw: string, index: AliasIndex): { canonical: string; matched: boolean } {
  const normalized = normaliseText(raw);
  if (!normalized) return { canonical: normalized, matched: false };
  const direct = index.byKey.get(normalized);
  if (direct) return { canonical: direct, matched: true };
  if (normalized.endsWith("s")) {
    const singular = index.byKey.get(normalized.slice(0, -1));
    if (singular) return { canonical: singular, matched: true };
  }
  const words = normalized.split(" ").filter((word) => !["fresh", "dried", "chopped", "ground", "whole", "large", "small", "medium"].includes(word));
  const joined = words.join(" ");
  const loose = index.byKey.get(joined);
  if (loose) return { canonical: loose, matched: true };
  return { canonical: normalized, matched: false };
}

export function displayName(canonical: string, index?: AliasIndex): string {
  const name = index?.display.get(canonical) ?? canonical;
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export function isExpired(expiry: string | null | undefined, today = new Date()): boolean {
  if (!expiry) return false;
  const todayIso = today.toISOString().slice(0, 10);
  return expiry.slice(0, 10) < todayIso;
}

export function daysUntilExpiry(expiry: string | null | undefined, today = new Date()): number | null {
  if (!expiry) return null;
  const todayIso = today.toISOString().slice(0, 10);
  const to = Date.parse(`${expiry.slice(0, 10)}T00:00:00Z`);
  const from = Date.parse(`${todayIso}T00:00:00Z`);
  if (Number.isNaN(to)) return null;
  return Math.round((to - from) / 864e5);
}

export function dietAllows(userDiet: string, recipeDiet: string): { allowed: boolean; reason?: string } {
  const diet = (userDiet || "non-vegetarian").toLowerCase();
  const recipe = (recipeDiet || "non-vegetarian").toLowerCase();
  if (diet === "vegan") {
    return recipe === "vegan"
      ? { allowed: true }
      : { allowed: false, reason: "Recipe is not vegan" };
  }
  if (diet === "vegetarian") {
    return recipe === "vegetarian" || recipe === "vegan"
      ? { allowed: true }
      : { allowed: false, reason: "Recipe contains non-vegetarian ingredients" };
  }
  if (diet === "eggetarian") {
    return ["vegetarian", "vegan", "eggetarian"].includes(recipe)
      ? { allowed: true }
      : { allowed: false, reason: "Recipe contains meat or seafood" };
  }
  return { allowed: true };
}

const NON_VEG_CANONICALS = new Set(["chicken", "mutton", "fish", "prawn"]);

export function allergenConflicts(recipeAllergens: string[], userAllergens: string[]): string[] {
  const normalized = userAllergens.map((item) => normaliseText(item)).filter(Boolean);
  return recipeAllergens.filter((allergen) => normalized.includes(normaliseText(allergen)));
}

export type MatchOptions = {
  pantryStaples: string[];
  userAllergens?: string[];
  userDiet?: string;
  today?: Date;
  expireWindowDays?: number;
};

export function matchRecipe(
  recipe: RecipeRow,
  ingredients: RecipeIngredientRow[],
  inventory: InventoryRow[],
  options: MatchOptions,
): MatchResult {
  const indexCache = options.pantryStaples.map((staple) => normaliseText(staple));
  const palette = new Set<string>();
  for (const staple of options.pantryStaples) palette.add(normaliseText(staple));

  const today = options.today ?? new Date();
  const usable = inventory.filter((item) => !isExpired(item.expiry_date, today));

  const byCanonical = new Map<string, InventoryRow[]>();
  for (const item of usable) {
    const list = byCanonical.get(item.canonical) ?? [];
    list.push(item);
    byCanonical.set(item.canonical, list);
  }

  const requiredLines: MatchLine[] = [];

  for (const ingredient of ingredients) {
    const quantity = Number(ingredient.quantity) || 0;
    const optional = Boolean(ingredient.optional);
    const stocks = byCanonical.get(ingredient.canonical) ?? [];
    const staple = palette.has(normaliseText(ingredient.canonical)) || palette.has(normaliseText(ingredient.name));

    if (staple) {
      const line: MatchLine = {
        name: ingredient.name,
        canonical: ingredient.canonical,
        quantity,
        unit: ingredient.unit,
        status: "staple",
        available: quantity,
        optional,
        note: "Confirmed pantry staple",
      };
      if (!optional) requiredLines.push(line);
      continue;
    }

    if (stocks.length === 0) {
      const line: MatchLine = {
        name: ingredient.name,
        canonical: ingredient.canonical,
        quantity,
        unit: ingredient.unit,
        status: "missing",
        available: 0,
        optional,
      };
      if (!optional) requiredLines.push(line);
      continue;
    }

    let sameFamily = 0;
    let anyFamily = 0;
    let hasComparable = false;
    for (const stock of stocks) {
      const stockQty = Number(stock.quantity) || 0;
      anyFamily += stockQty;
      const converted = convertQuantity(stockQty, stock.unit, ingredient.unit);
      if (converted !== null) {
        sameFamily += converted;
        hasComparable = true;
      }
    }
    if (!hasComparable && unitFamily(ingredient.unit) === "count") {
      // A countable recipe item (e.g. 1 cauliflower) can be satisfied by a pack in any unit.
      sameFamily = 1;
      hasComparable = true;
    }

    if (!hasComparable) {
      const line: MatchLine = {
        name: ingredient.name,
        canonical: ingredient.canonical,
        quantity,
        unit: ingredient.unit,
        status: "available",
        available: anyFamily,
        optional,
        note: `In stock in ${stocks[0].unit}. Quantities are not directly comparable — check before cooking.`,
      };
      if (!optional) requiredLines.push(line);
      continue;
    }

    const status: IngredientStatus = sameFamily >= quantity - 1e-9 ? "available" : "low";
    const line: MatchLine = {
      name: ingredient.name,
      canonical: ingredient.canonical,
      quantity,
      unit: ingredient.unit,
      status,
      available: Math.round(sameFamily * 100) / 100,
      optional,
      note: status === "low" ? `You have ${Math.round(sameFamily * 100) / 100} ${ingredient.unit}` : undefined,
    };
    if (!optional) requiredLines.push(line);
  }

  const missing = requiredLines.filter((line) => line.status === "missing");
  const low = requiredLines.filter((line) => line.status === "low");
  const availableCount = requiredLines.filter(
    (line) => line.status === "available" || line.status === "staple",
  ).length;
  const requiredCount = requiredLines.length;
  const missingCount = missing.length + low.length;

  const expireWindow = options.expireWindowDays ?? 5;
  let usesExpiring = 0;
  for (const line of requiredLines) {
    const stocks = byCanonical.get(line.canonical) ?? [];
    for (const stock of stocks) {
      const days = daysUntilExpiry(stock.expiry_date, today);
      if (days !== null && days <= expireWindow) {
        usesExpiring += 1;
        break;
      }
    }
  }

  const diet = dietAllows(options.userDiet ?? "non-vegetarian", recipe.dietary);
  let blockedByDiet = !diet.allowed;
  let dietBlockReason = diet.reason;
  if (!blockedByDiet) {
    const hasNonVeg = ingredients.some((ingredient) => NON_VEG_CANONICALS.has(ingredient.canonical));
    if ((options.userDiet === "vegetarian" || options.userDiet === "vegan") && hasNonVeg) {
      blockedByDiet = true;
      dietBlockReason = "Recipe contains meat, fish or seafood";
    }
    if (options.userDiet === "eggetarian" && hasNonVeg) {
      blockedByDiet = true;
      dietBlockReason = "Recipe contains meat, fish or seafood";
    }
    if (options.userDiet === "vegan" && ingredients.some((i) => ["paneer", "milk", "yogurt", "cream", "butter", "ghee", "cheese", "egg"].includes(i.canonical))) {
      blockedByDiet = true;
      dietBlockReason = "Recipe contains dairy or eggs";
    }
  }

  const conflicts = allergenConflicts(parseJsonList<string>(recipe.allergens), options.userAllergens ?? []);

  return {
    lines: requiredLines,
    requiredCount,
    availableCount,
    missing,
    low,
    missingCount,
    canCook: requiredCount > 0 && missingCount === 0,
    ratio: requiredCount === 0 ? 0 : availableCount / requiredCount,
    usesExpiring,
    blockedByAllergen: conflicts.length > 0,
    blockedByDiet,
    dietBlockReason,
  };
}

export function cookNowScore(match: MatchResult, recipe: RecipeRow): number {
  const totalMinutes = recipe.prep_minutes + recipe.cook_minutes;
  return match.usesExpiring * 12 - totalMinutes * 0.15;
}

export function almostReadyScore(match: MatchResult, recipe: RecipeRow): number {
  const totalMinutes = recipe.prep_minutes + recipe.cook_minutes;
  return -match.missingCount * 20 + match.usesExpiring * 8 - totalMinutes * 0.05;
}

export type ParsedIngredient = {
  raw: string;
  name: string;
  canonical: string;
  matched: boolean;
  quantity: number;
  unit: string;
  category: string;
};

const NUMBER_WORDS: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  half: 0.5,
  dozen: 12,
  couple: 2,
  few: 3,
  some: 1,
};

const UNIT_WORDS: Record<string, string> = {
  g: "g",
  gm: "g",
  gms: "g",
  gram: "g",
  grams: "g",
  kg: "kg",
  kgs: "kg",
  kilo: "kg",
  kilos: "kg",
  kilogram: "kg",
  kilograms: "kg",
  ml: "ml",
  millilitre: "ml",
  milliliter: "ml",
  l: "l",
  litre: "l",
  liter: "l",
  litres: "l",
  liters: "l",
  tsp: "tsp",
  teaspoon: "tsp",
  teaspoons: "tsp",
  tbsp: "tbsp",
  tablespoon: "tbsp",
  tablespoons: "tbsp",
  cup: "cup",
  cups: "cup",
  packet: "packet",
  packets: "packet",
  pack: "packet",
  bunch: "bunch",
  bunches: "bunch",
  sprig: "sprig",
  sprigs: "sprig",
  clove: "clove",
  cloves: "clove",
  piece: "piece",
  pieces: "piece",
  slice: "slice",
  slices: "slice",
  can: "can",
  cans: "can",
};

const DEFAULT_UNITS: Record<string, string> = {
  vegetables: "piece",
  fruits: "piece",
  eggs: "piece",
  "rice-cereals": "g",
  grains: "g",
  "pulses-lentils": "g",
  dairy: "ml",
  "meat-seafood": "g",
  spices: "tsp",
  "oils-sauces": "tbsp",
  "nuts-seeds": "g",
  baking: "g",
};

const SEGMENT_SPLIT = /,|;|\band\b|\n|\.(?=\s|$)/gi;

export function parseIngredientText(input: string, index: AliasIndex): ParsedIngredient[] {
  const cleaned = input
    .replace(/^(i have|we have|there are|there is|add|i've got|got)\s+/i, "")
    .replace(/\bin my kitchen\b/gi, "")
    .trim();
  const segments = cleaned
    .split(SEGMENT_SPLIT)
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 1);

  const results: ParsedIngredient[] = [];
  for (const segment of segments) {
    const tokens = segment
      .toLowerCase()
      .replace(/[^a-z0-9.\s-]/g, " ")
      .replace(/-/g, " ")
      .split(/\s+/)
      .filter(Boolean);
    if (tokens.length === 0) continue;

    let quantity: number | null = null;
    let unit = "";
    let cursor = 0;

    if (tokens[cursor]) {
      const numeric = Number(tokens[cursor]);
      if (Number.isFinite(numeric)) {
        quantity = numeric;
        cursor += 1;
      } else if (NUMBER_WORDS[tokens[cursor]] !== undefined) {
        quantity = NUMBER_WORDS[tokens[cursor]];
        cursor += 1;
      }
    }

    if (tokens[cursor] && UNIT_WORDS[tokens[cursor]]) {
      unit = UNIT_WORDS[tokens[cursor]];
      cursor += 1;
    } else if (tokens[cursor] === "of") {
      cursor += 1;
    }

    const phrase = tokens.slice(cursor).join(" ").replace(/^(of|some)\s+/, "").trim();
    if (!phrase) continue;
    const { canonical, matched } = resolveCanonical(phrase, index);
    const category = index.category.get(canonical) ?? "other";
    results.push({
      raw: segment,
      name: matched ? index.display.get(canonical) ?? phrase : phrase.replace(/\b\w/g, (c) => c.toUpperCase()),
      canonical,
      matched,
      quantity: quantity ?? 1,
      unit: unit || DEFAULT_UNITS[category] || "piece",
      category,
    });
  }
  return results;
}

export function inventoryTotals(inventory: InventoryRow[]) {
  const today = new Date();
  const expired = inventory.filter((item) => isExpired(item.expiry_date, today));
  const expiringSoon = inventory.filter((item) => {
    const days = daysUntilExpiry(item.expiry_date, today);
    return days !== null && days >= 0 && days <= 5;
  });
  const lowStock = inventory.filter((item) => Number(item.quantity) <= 1);
  return { expired, expiringSoon, lowStock };
}
