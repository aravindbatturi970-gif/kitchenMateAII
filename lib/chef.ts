/**
 * Chef Mode recommendation engine.
 *
 * It scores the existing recipe library against the ingredients the user
 * typed, then adds practical chef drafts for gaps the library cannot cover.
 * Results are split into four groups: best match, excellent alternatives,
 * creative ideas and smaller subset suggestions.
 */
import { loadRecipes, type RecipeRecord } from "./data";
import {
  assumedBasics,
  compatibilityIssues,
  isClassicCombo,
  loadChefCatalogue,
  parseIngredients,
  substituteFor,
  type PantryItem,
} from "./chef-ingredients";
import { buildDrafts, type Draft, type DraftItem } from "./chef-drafts";
import { allergenConflicts, dietAllows, normaliseText } from "./matching";
import { formatQuantity } from "./constants";

export type RecommendationSource = "library" | "chef";
export type RecommendationGroupKey = "best" | "alternative" | "creative" | "subset";

export type Recommendation = {
  key: string;
  source: RecommendationSource;
  slug: string | null;
  title: string;
  description: string;
  image: string;
  cuisine: string;
  mealTypes: string[];
  dietary: string;
  dessert: boolean;
  light: boolean;
  prepMinutes: number;
  cookMinutes: number;
  difficulty: string;
  servings: number;
  calories: number | null;
  matchPercent: number;
  usedIngredients: string[];
  usedCanonicals: string[];
  available: string[];
  missing: Array<{ name: string; essential: boolean; substitute: string | null }>;
  optional: string[];
  pantryBasics: string[];
  steps: Array<{ text: string; minutes: number | null }>;
  tips: string[];
  note: string | null;
};

export type RecommendationGroup = {
  key: RecommendationGroupKey;
  title: string;
  description: string;
  items: Recommendation[];
};

export type ChefFilters = {
  diet?: string | null;
  meal?: string | null;
  quick?: boolean;
  healthy?: boolean;
};

export type ChefResult = {
  parsed: PantryItem[];
  unresolved: string[];
  duplicates: string[];
  groups: RecommendationGroup[];
  total: number;
  considered: number;
  unused: string[];
  chefNote: string | null;
  filters: ChefFilters;
};

const GROUP_META: Record<RecommendationGroupKey, { title: string; description: string }> = {
  best: {
    title: "A · Best match",
    description: "You can cook these almost entirely with the ingredients you typed.",
  },
  alternative: {
    title: "B · Excellent alternatives",
    description: "These use most of your ingredients. Only a few extra things are needed.",
  },
  creative: {
    title: "C · Chef's creative ideas",
    description: "Practical dishes built from your unusual combinations. Not every ingredient belongs in the same pan.",
  },
  subset: {
    title: "D · Smaller ideas",
    description: "Simple dishes that use one or two of your ingredients on their own.",
  },
};

const AROMATICS = new Set(["onion", "garlic", "ginger", "green chilli", "curry leaf", "coriander", "mint", "spring onion", "lemon"]);

function essential(canonical: string, category: string): boolean {
  if (AROMATICS.has(canonical)) return false;
  if (["spices", "oils-sauces", "nuts-seeds", "baking"].includes(category)) return false;
  return true;
}

function totalMinutes(recipe: { prepMinutes: number; cookMinutes: number }): number {
  return recipe.prepMinutes + recipe.cookMinutes;
}

const LIGHT_PREFIXES = ["chef-soup", "chef-salad", "chef-raita", "chef-grill", "chef-chutney", "chef-khichdi", "chef-chilla", "chef-smoothie"];

function draftCalories(id: string): number | null {
  const map: Array<[string, number]> = [
    ["chef-curry", 330],
    ["chef-pulao", 480],
    ["chef-khichdi", 360],
    ["chef-curd-rice", 310],
    ["chef-lemon-rice", 340],
    ["chef-tomato-rice", 350],
    ["chef-egg-toast", 290],
    ["chef-french-toast", 360],
    ["chef-omelette", 260],
    ["chef-poha", 320],
    ["chef-upma", 330],
    ["chef-sandwich", 350],
    ["chef-wrap", 340],
    ["chef-bread-upma", 330],
    ["chef-pasta", 430],
    ["chef-noodles", 420],
    ["chef-fried-rice", 440],
    ["chef-soup", 160],
    ["chef-salad", 150],
    ["chef-raita", 140],
    ["chef-kheer", 300],
    ["chef-rava-kesari", 380],
    ["chef-smoothie", 230],
    ["chef-chocolate-mug-cake", 400],
    ["chef-hot-chocolate", 220],
    ["chef-grill", 300],
    ["chef-chutney", 180],
    ["chef-pancake", 320],
    ["chef-chilla", 260],
  ];
  for (const [prefix, calories] of map) {
    if (id.startsWith(prefix)) return calories;
  }
  return null;
}

function isLight(id: string, calories: number | null): boolean {
  if (LIGHT_PREFIXES.some((prefix) => id.startsWith(prefix))) return true;
  return calories !== null && calories <= 400;
}

function isDessert(title: string, mealTypes: string[], id: string): boolean {
  if (mealTypes.includes("desserts")) return true;
  if (id.startsWith("chef-kheer") || id.startsWith("chef-hot-chocolate") || id.startsWith("chef-chocolate") || id.startsWith("chef-rava-kesari")) return true;
  const text = title.toLowerCase();
  return ["kheer", "halwa", "jamun", "payasam", "kesari", "mug cake", "hot chocolate", "pancake", "smoothie"].some((word) => text.includes(word));
}

function pantryLabels(pantry: PantryItem[], canonicals: Set<string>): string[] {
  return pantry.filter((item) => canonicals.has(item.canonical)).map((item) => item.label);
}

function libraryRecommendation(
  record: RecipeRecord,
  pantry: PantryItem[],
  availableCanonicals: Set<string>,
  labelsByCanonical: Map<string, string>,
): Recommendation | null {
  const required = record.ingredients.filter((ingredient) => !ingredient.optional);
  if (required.length === 0) return null;

  let weightTotal = 0;
  let weightAvailable = 0;
  let essentialMissing = 0;
  const available: string[] = [];
  const missing: Recommendation["missing"] = [];
  const used: string[] = [];
  const usedCanonicals: string[] = [];

  const substituteMap = new Map<string, string>();
  for (const substitution of record.substitutions) {
    if (substitution?.from) substituteMap.set(normaliseText(substitution.from), substitution.to);
  }

  for (const ingredient of required) {
    const isAvailable = availableCanonicals.has(ingredient.canonical);
    const important = essential(ingredient.canonical, ingredientCategory(ingredient.canonical, ingredient.unit));
    const weight = important ? 3 : 1;
    weightTotal += weight;
    if (isAvailable) {
      weightAvailable += weight;
      available.push(ingredient.name);
      const label = labelsByCanonical.get(ingredient.canonical);
      if (label && !used.includes(label)) used.push(label);
      if (labelsByCanonical.has(ingredient.canonical) && !usedCanonicals.includes(ingredient.canonical)) {
        usedCanonicals.push(ingredient.canonical);
      }
    } else {
      if (important) essentialMissing += 1;
      missing.push({
        name: ingredient.name,
        essential: important,
        substitute:
          substituteMap.get(normaliseText(ingredient.name)) ??
          substituteMap.get(normaliseText(ingredient.canonical)) ??
          substituteFor(ingredient.canonical),
      });
    }
  }

  for (const ingredient of record.ingredients.filter((row) => Boolean(row.optional))) {
    const label = labelsByCanonical.get(ingredient.canonical);
    if (label && !used.includes(label)) used.push(label);
    if (labelsByCanonical.has(ingredient.canonical) && !usedCanonicals.includes(ingredient.canonical)) {
      usedCanonicals.push(ingredient.canonical);
    }
  }

  if (used.length === 0) return null;

  let percent = weightTotal === 0 ? 0 : Math.round((weightAvailable / weightTotal) * 100);
  if (essentialMissing > 0) percent = Math.min(percent, 96);
  percent = Math.max(0, Math.min(100, percent));

  const optional = record.ingredients
    .filter((ingredient) => Boolean(ingredient.optional) && !availableCanonicals.has(ingredient.canonical))
    .map((ingredient) => ingredient.name);

  const calories = record.recipe.calories === null ? null : Number(record.recipe.calories);
  const dessert = isDessert(record.recipe.name, record.mealTypes, record.recipe.slug);

  return {
    key: `library:${record.recipe.id}`,
    source: "library",
    slug: record.recipe.slug,
    title: record.recipe.name,
    description: record.recipe.description,
    image: record.recipe.image,
    cuisine: record.recipe.cuisine,
    mealTypes: record.mealTypes,
    dietary: record.recipe.dietary,
    dessert,
    light: calories !== null && calories <= 430,
    prepMinutes: record.recipe.prep_minutes,
    cookMinutes: record.recipe.cook_minutes,
    difficulty: record.recipe.difficulty,
    servings: record.recipe.servings,
    calories,
    matchPercent: percent,
    usedIngredients: used,
    usedCanonicals,
    available,
    missing,
    optional,
    pantryBasics: ["Salt", "Cooking oil", "Water"],
    steps: record.instructions.map((step) => ({ text: step.text, minutes: step.timer_minutes === null ? null : Number(step.timer_minutes) })),
    tips: record.tips,
    note:
      essentialMissing > 0 && used.length >= 2
        ? `${essentialMissing} essential ingredient${essentialMissing === 1 ? " is" : "s are"} missing. Check the substitutes before you start.`
        : null,
  };
}

/** Guess the category from the recipe line when the catalogue entry is absent. */
function ingredientCategory(canonical: string, unit: string): string {
  if (["tsp", "tbsp"].includes(unit) || canonical.includes("masala") || canonical.includes("powder") || canonical.includes("seed")) return "spices";
  if (unit === "ml") return "dairy";
  if (["salt", "water", "cooking oil", "sugar", "honey"].includes(canonical)) return "spices";
  return "other";
}

function draftRecommendation(draft: Draft, pantry: PantryItem[], availableCanonicals: Set<string>, labelsByCanonical: Map<string, string>): Recommendation {
  const basics = new Set(assumedBasics());
  const required = draft.items.filter((item) => !item.optional);
  const available: string[] = [];
  const missing: Recommendation["missing"] = [];
  const used: string[] = [];
  const usedCanonicals: string[] = [];

  for (const item of required) {
    const isAvailable = availableCanonicals.has(item.canonical) || basics.has(item.canonical);
    if (isAvailable) {
      available.push(item.name);
      const label = labelsByCanonical.get(item.canonical);
      if (label && !used.includes(label)) used.push(label);
      if (labelsByCanonical.has(item.canonical) && !usedCanonicals.includes(item.canonical)) {
        usedCanonicals.push(item.canonical);
      }
    } else {
      const important = !["spices", "oils-sauces", "nuts-seeds", "baking"].includes(categoryOfLine(item));
      missing.push({ name: item.name, essential: important, substitute: substituteFor(item.canonical) });
    }
  }
  for (const item of draft.items.filter((row) => Boolean(row.optional))) {
    const label = labelsByCanonical.get(item.canonical);
    if (label && !used.includes(label)) used.push(label);
    if (labelsByCanonical.has(item.canonical) && !usedCanonicals.includes(item.canonical)) {
      usedCanonicals.push(item.canonical);
    }
  }

  const requiredCount = required.length || 1;
  let percent = Math.round((available.length / requiredCount) * 100);
  if (missing.some((line) => line.essential)) percent = Math.min(percent, 96);
  const calories = draftCalories(draft.id);

  return {
    key: `chef:${draft.id}`,
    source: "chef",
    slug: null,
    title: draft.title,
    description: draft.description,
    image: draft.image,
    cuisine: draft.cuisine,
    mealTypes: draft.mealTypes,
    dietary: draft.dietary,
    dessert: isDessert(draft.title, draft.mealTypes, draft.id),
    light: isLight(draft.id, calories),
    prepMinutes: draft.prepMinutes,
    cookMinutes: draft.cookMinutes,
    difficulty: draft.difficulty,
    servings: draft.servings,
    calories,
    matchPercent: Math.max(0, Math.min(100, percent)),
    usedIngredients: used,
    usedCanonicals,
    available,
    missing,
    optional: draft.optionalExtras,
    pantryBasics: ["Salt", "Cooking oil", "Water"],
    steps: draft.steps.map((step) => ({ text: step.text, minutes: step.minutes ?? null })),
    tips: draft.tips,
    note: draft.classic
      ? null
      : "A chef-style combination. Taste as you cook and adjust the spices to your family's preference.",
  };
}

function categoryOfLine(item: DraftItem): string {
  const canonical = item.canonical;
  if (["salt", "cooking oil", "water", "sugar", "honey"].includes(canonical)) return "spices";
  if (["tsp", "tbsp"].includes(item.unit)) return "spices";
  if (canonical.includes("masala") || canonical.includes("powder") || canonical.includes("seed")) return "spices";
  if (["butter", "ghee", "cream", "cheese"].includes(canonical)) return "dairy";
  return "other";
}

function applyFilters(recipe: Recommendation, filters: ChefFilters): boolean {
  if (filters.diet) {
    const dietRule = dietAllows(filters.diet, recipe.dietary);
    if (!dietRule.allowed) return false;
  }
  if (filters.meal) {
    if (filters.meal === "desserts") {
      if (!recipe.dessert) return false;
    } else if (!recipe.mealTypes.includes(filters.meal)) {
      return false;
    }
  }
  if (filters.quick && totalMinutes(recipe) > 30) return false;
  if (filters.healthy && !recipe.light) return false;
  return true;
}

function sortByMatch(a: Recommendation, b: Recommendation): number {
  if (b.matchPercent !== a.matchPercent) return b.matchPercent - a.matchPercent;
  if (b.usedIngredients.length !== a.usedIngredients.length) return b.usedIngredients.length - a.usedIngredients.length;
  return totalMinutes(a) - totalMinutes(b);
}

export async function recommendForPantry(input: {
  text: string;
  diet?: string | null;
  allergies?: string[];
  pantryStaples?: string[];
  filters?: ChefFilters;
}): Promise<ChefResult> {
  const filters = input.filters ?? {};
  const catalogue = await loadChefCatalogue();
  const parsedResult = parseIngredients(input.text ?? "", catalogue);
  const pantry = parsedResult.items;
  const labelsByCanonical = new Map(pantry.map((item) => [item.canonical, item.label]));

  const availableCanonicals = new Set<string>([
    ...pantry.map((item) => item.canonical),
    ...assumedBasics(),
    ...(input.pantryStaples ?? []).map((staple) => normaliseText(staple)),
  ]);

  const groups: Record<RecommendationGroupKey, Recommendation[]> = {
    best: [],
    alternative: [],
    creative: [],
    subset: [],
  };

  if (pantry.length === 0) {
    return {
      parsed: [],
      unresolved: [],
      duplicates: [],
      groups: (Object.keys(GROUP_META) as RecommendationGroupKey[]).map((key) => ({ key, ...GROUP_META[key], items: [] })),
      total: 0,
      considered: 0,
      unused: [],
      chefNote: null,
      filters,
    };
  }

  const records = await loadRecipes();
  const libraryTitles = new Set(records.map((record) => record.recipe.name.toLowerCase()));
  const seenTitles = new Set<string>();
  const library: Recommendation[] = [];

  for (const record of records) {
    if (allergenConflicts(record.allergens, input.allergies ?? []).length > 0) continue;
    const recipe = libraryRecommendation(record, pantry, availableCanonicals, labelsByCanonical);
    if (!recipe) continue;
    if (!applyFilters(recipe, filters)) continue;
    library.push(recipe);
    seenTitles.add(recipe.title.toLowerCase());
  }

  library.sort(sortByMatch);
  for (const recipe of library) {
    // With several inputs, a recipe that shares one minor item is noise, not a dish idea.
    if (pantry.length >= 2 && recipe.matchPercent < 25 && recipe.usedIngredients.length < 2) continue;
    if (recipe.matchPercent >= 84) groups.best.push(recipe);
    else if (recipe.matchPercent >= 55) groups.alternative.push(recipe);
    else groups.subset.push(recipe);
  }

  const drafts = buildDrafts(pantry);
  for (const draft of drafts) {
    if (libraryTitles.has(draft.title.toLowerCase())) continue;
    const recipe = draftRecommendation(draft, pantry, availableCanonicals, labelsByCanonical);
    if (recipe.missing.some((line) => line.essential)) continue;
    if (!applyFilters(recipe, filters)) continue;
    if (recipe.usedIngredients.length === 0) continue;
    const titleKey = recipe.title.toLowerCase();
    if (seenTitles.has(titleKey)) continue;
    seenTitles.add(titleKey);

    const usesMany = recipe.usedIngredients.length >= 2;
    if (draft.classic && usesMany) groups.best.push(recipe);
    else if (usesMany) groups.creative.push(recipe);
    else groups.subset.push(recipe);
  }

  groups.best.sort((a, b) => {
    if (a.source !== b.source) return a.source === "library" ? -1 : 1;
    return sortByMatch(a, b);
  });
  groups.creative.sort((a, b) => {
    if (b.usedIngredients.length !== a.usedIngredients.length) return b.usedIngredients.length - a.usedIngredients.length;
    if (a.source !== b.source) return a.source === "library" ? -1 : 1;
    return totalMinutes(a) - totalMinutes(b);
  });
  groups.alternative.sort(sortByMatch);
  groups.subset.sort(sortByMatch);

  const limits: Record<RecommendationGroupKey, number> = { best: 8, alternative: 8, creative: 8, subset: 8 };
  for (const key of Object.keys(groups) as RecommendationGroupKey[]) {
    groups[key] = groups[key].slice(0, limits[key]);
  }

  const usedCanonicals = new Set<string>();
  for (const key of Object.keys(groups) as RecommendationGroupKey[]) {
    for (const recipe of groups[key]) {
      for (const canonical of recipe.usedCanonicals) usedCanonicals.add(canonical);
    }
  }
  const unused = pantry.filter((item) => !usedCanonicals.has(item.canonical)).map((item) => item.label);

  const issues = compatibilityIssues(pantry.map((item) => item.canonical));
  const clashNotes = issues.filter((issue) => issue.hard).map((issue) => issue.note);
  const chefNote =
    clashNotes.length > 0
      ? `${clashNotes[0]} The chef kept those items in separate dishes below.`
      : unused.length > 0
        ? `Not every ingredient fits one dish. ${unused.join(", ")} ${unused.length === 1 ? "is" : "are"} kept for other meals.`
        : null;

  const total = (Object.keys(groups) as RecommendationGroupKey[]).reduce((count, key) => count + groups[key].length, 0);

  return {
    parsed: pantry,
    unresolved: parsedResult.unresolved,
    duplicates: parsedResult.duplicates,
    groups: (Object.keys(GROUP_META) as RecommendationGroupKey[]).map((key) => ({ key, ...GROUP_META[key], items: groups[key] })),
    total,
    considered: library.length + drafts.length,
    unused,
    chefNote,
    filters,
  };
}

export function describePantry(pantry: PantryItem[]): string {
  return pantry
    .map((item) => (item.quantity === null ? item.label : `${formatQuantity(item.quantity)} ${item.unit} ${item.label}`))
    .join(", ");
}
