/**
 * Ingredient understanding for Chef Mode.
 *
 * This module turns loose text ("2 boiled aloo, paneer 200g, chocolat")
 * into canonical kitchen ingredients. It uses the existing `ingredients`
 * table (which already carries Hindi and Telugu aliases) plus a small
 * overlay for ingredients the catalogue does not have yet. The database
 * is only read, never written.
 */
import { all } from "./db";
import { normaliseText } from "./matching";

export type ChefEntry = {
  canonical: string;
  name: string;
  aliases: string[];
  category: string;
  allergen: string | null;
  staple: boolean;
};

export type ChefCatalogue = {
  entries: Map<string, ChefEntry>;
  byKey: Map<string, string>;
  keys: string[];
  loadedAt: number;
};

const EXTRA_INGREDIENTS: ChefEntry[] = [
  {
    canonical: "chocolate",
    name: "Chocolate",
    aliases: ["dark chocolate", "milk chocolate", "chocolate chips", "cooking chocolate", "chocolate bar"],
    category: "baking",
    allergen: "milk",
    staple: false,
  },
  {
    canonical: "tofu",
    name: "Tofu",
    aliases: ["bean curd", "soya paneer"],
    category: "other",
    allergen: "soy",
    staple: false,
  },
  {
    canonical: "broccoli",
    name: "Broccoli",
    aliases: ["brocoli"],
    category: "vegetables",
    allergen: null,
    staple: false,
  },
  {
    canonical: "zucchini",
    name: "Zucchini",
    aliases: ["courgette"],
    category: "vegetables",
    allergen: null,
    staple: false,
  },
  {
    canonical: "lettuce",
    name: "Lettuce",
    aliases: ["salad leaves", "iceberg"],
    category: "vegetables",
    allergen: null,
    staple: false,
  },
  {
    canonical: "pineapple",
    name: "Pineapple",
    aliases: ["ananas"],
    category: "fruits",
    allergen: null,
    staple: false,
  },
  {
    canonical: "grapes",
    name: "Grapes",
    aliases: ["angoor", "draksha"],
    category: "fruits",
    allergen: null,
    staple: false,
  },
  {
    canonical: "watermelon",
    name: "Watermelon",
    aliases: ["tarbooz", "puchakaya"],
    category: "fruits",
    allergen: null,
    staple: false,
  },
  {
    canonical: "avocado",
    name: "Avocado",
    aliases: ["butter fruit"],
    category: "fruits",
    allergen: null,
    staple: false,
  },
  {
    canonical: "tuna",
    name: "Tuna",
    aliases: ["canned tuna", "tuna fish"],
    category: "meat-seafood",
    allergen: "seafood",
    staple: false,
  },
  {
    canonical: "mayonnaise",
    name: "Mayonnaise",
    aliases: ["mayo"],
    category: "oils-sauces",
    allergen: "eggs",
    staple: false,
  },
  {
    canonical: "tomato puree",
    name: "Tomato puree",
    aliases: ["tomato paste", "passata"],
    category: "oils-sauces",
    allergen: null,
    staple: false,
  },
  {
    canonical: "peanut butter",
    name: "Peanut butter",
    aliases: ["peanut spread"],
    category: "oils-sauces",
    allergen: "peanuts",
    staple: false,
  },
  {
    canonical: "jam",
    name: "Jam",
    aliases: ["fruit jam", "fruit preserve"],
    category: "oils-sauces",
    allergen: null,
    staple: false,
  },
  {
    canonical: "condensed milk",
    name: "Condensed milk",
    aliases: ["milkmaid"],
    category: "dairy",
    allergen: "milk",
    staple: false,
  },
  {
    canonical: "chapati",
    name: "Chapati",
    aliases: ["roti", "leftover roti", "leftover chapati", "phulka"],
    category: "grains",
    allergen: "wheat",
    staple: false,
  },
  {
    canonical: "cornflakes",
    name: "Cornflakes",
    aliases: ["corn flakes"],
    category: "grains",
    allergen: null,
    staple: false,
  },
  {
    canonical: "granola",
    name: "Granola",
    aliases: ["muesli"],
    category: "grains",
    allergen: null,
    staple: false,
  },
  {
    canonical: "stock",
    name: "Stock",
    aliases: ["vegetable stock", "broth", "stock cube"],
    category: "oils-sauces",
    allergen: null,
    staple: false,
  },
];

/** Extra words for ingredients that are already in the catalogue. */
const ALIAS_OVERLAY: Record<string, string[]> = {
  rice: ["annam", "leftover rice", "plain rice", "steamed rice", "rice leftovers"],
  milk: ["paalu", "pal"],
  egg: ["guddu", "kodi guddu", "boiled egg", "half boiled egg"],
  paneer: ["panneer", "panner", "paner", "fresh paneer"],
  chicken: ["leftover chicken", "cooked chicken", "chicken breast", "chicken thigh", "chikken", "chiken"],
  potato: ["boiled potato", "alu", "bataka", "potatoe"],
  yogurt: ["curds", "thick curd", "sour curd", "yogrt"],
  "wheat flour": ["chapati flour", "atta flour"],
  "flattened rice": ["poha" ],
  semolina: ["sooji rava"],
  "cooking oil": ["sunflower oil", "groundnut oil"],
  "green chilli": ["chilli", "chilies", "chillies", "hari mirchi"],
  coriander: ["kothimeera", "cilantro leaves"],
  onion: ["pyaz", "pyaaz", "ulli"],
  tomato: ["tomatoes", "tamatar", "tomatoe", "tomoto"],
  bread: ["bread loaf", "white bread", "brown bread", "sandwich bread", "bred"],
  sugar: ["white sugar", "cheeni"],
  "basmati rice": ["basmati chawal"],
  "kidney beans": ["rajma beans"],
  chickpea: ["chole", "kabuli chana"],
  "toor dal": ["toor dal", "tur dal", "pigeon peas"],
  "moong dal": ["mung dal", "green gram dal"],
  "gram flour": ["chickpea flour", "besan flour"],
  oats: ["quaker oats"],
  "sweet corn": ["corn kernels", "sweetcorn"],
  "soy sauce": ["soya sauce", "dark soy"],
  "coconut milk": ["thick coconut milk"],
  dates: ["khajur", "khajoor"],
  spinach: ["spanich", "spinich"],
  garlic: ["garlik"],
  capsicum: ["capsicm"],
  butter: ["buter"],
  carrot: ["carot"],
  cabbage: ["cabage"],
  mushroom: ["mushrom", "mushruum"],
  lemon: ["lemonn"],
  banana: ["bananna"],
  chocolate: ["chocolat"],
  cucumber: ["cucmber"],
};

const EXTRA_ALIASES_ONLY: Record<string, string> = {
  "chocolate bar": "chocolate",
  "chocolate chips": "chocolate",
  "semiya": "vermicelli",
  "sevai": "vermicelli",
  "misal": "moong sprouts",
  "dalia": "wheat flour",
  "cornflakes": "cornflakes",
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
  half: 0.5,
  quarter: 0.25,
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
  pcs: "piece",
  pc: "piece",
  slice: "slice",
  slices: "slice",
  can: "can",
  cans: "can",
  bottle: "bottle",
  bottles: "bottle",
  loaf: "loaf",
  pinch: "pinch",
};

const NOISE = new Set([
  "fresh",
  "freshly",
  "raw",
  "ripe",
  "overripe",
  "boiled",
  "cooked",
  "leftover",
  "chopped",
  "sliced",
  "diced",
  "grated",
  "ground",
  "whole",
  "large",
  "small",
  "medium",
  "big",
  "tiny",
  "some",
  "few",
  "a",
  "an",
  "the",
  "of",
  "my",
  "plain",
  "thick",
  "thin",
  "cut",
  "into",
  "cubes",
  "boneless",
  "skinless",
  "organic",
]);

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
  frozen: "g",
  other: "piece",
};

export function defaultUnitFor(category: string): string {
  return DEFAULT_UNITS[category] ?? "piece";
}

const globalForChef = globalThis as unknown as { __kmChefCatalogue?: ChefCatalogue };

function addKeys(map: Map<string, string>, keys: string[], canonical: string) {
  for (const key of keys) {
    const normalized = normaliseText(key);
    if (!normalized) continue;
    map.set(normalized, canonical);
    if (!normalized.endsWith("s")) map.set(`${normalized}s`, canonical);
    if (normalized.endsWith("es")) map.set(normalized.slice(0, -2), canonical);
    if (normalized.endsWith("s") && normalized.length > 4) map.set(normalized.slice(0, -1), canonical);
  }
}

export async function loadChefCatalogue(): Promise<ChefCatalogue> {
  const cached = globalForChef.__kmChefCatalogue;
  if (cached && Date.now() - cached.loadedAt < 60_000) return cached;

  const rows = await all<{
    canonical: string;
    name: string;
    aliases: string;
    category: string;
    allergen: string | null;
    is_staple: number;
  }>("SELECT canonical, name, aliases, category, allergen, is_staple FROM ingredients");

  const entries = new Map<string, ChefEntry>();
  for (const row of rows) {
    let aliases: string[] = [];
    try {
      const parsed = JSON.parse(row.aliases);
      if (Array.isArray(parsed)) aliases = parsed.map(String);
    } catch {
      aliases = [];
    }
    entries.set(row.canonical, {
      canonical: row.canonical,
      name: row.name,
      aliases,
      category: row.category,
      allergen: row.allergen,
      staple: Boolean(row.is_staple),
    });
  }

  // Extra ingredients are added only when the catalogue does not have them.
  for (const entry of EXTRA_INGREDIENTS) {
    if (!entries.has(entry.canonical)) entries.set(entry.canonical, entry);
  }

  // New aliases are attached to existing entries.
  for (const [canonical, aliases] of Object.entries(ALIAS_OVERLAY)) {
    const entry = entries.get(canonical);
    if (!entry) continue;
    entry.aliases = [...new Set([...entry.aliases, ...aliases])];
  }

  const byKey = new Map<string, string>();
  for (const entry of entries.values()) {
    addKeys(byKey, [entry.canonical, entry.name, ...entry.aliases], entry.canonical);
  }
  for (const [alias, canonical] of Object.entries(EXTRA_ALIASES_ONLY)) {
    if (entries.has(canonical)) byKey.set(normaliseText(alias), canonical);
  }

  const keys = [...byKey.keys()];
  const catalogue: ChefCatalogue = { entries, byKey, keys, loadedAt: Date.now() };
  globalForChef.__kmChefCatalogue = catalogue;
  return catalogue;
}

/** Edit distance with a transposition step, so "spanich" matches "spinach". */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const rows = a.length + 1;
  const cols = b.length + 1;
  const grid: number[][] = Array.from({ length: rows }, () => new Array<number>(cols).fill(0));
  for (let i = 0; i < rows; i += 1) grid[i][0] = i;
  for (let j = 0; j < cols; j += 1) grid[0][j] = j;

  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      grid[i][j] = Math.min(grid[i - 1][j] + 1, grid[i][j - 1] + 1, grid[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        grid[i][j] = Math.min(grid[i][j], grid[i - 2][j - 2] + 1);
      }
    }
  }
  return grid[a.length][b.length];
}

export type ResolvedIngredient = {
  canonical: string;
  matched: boolean;
  confidence: "exact" | "alias" | "fuzzy" | "unknown";
  entry: ChefEntry | null;
};

function buildEntryForUnknown(phrase: string, catalogue: ChefCatalogue): ChefEntry {
  return {
    canonical: normaliseText(phrase) || "unknown",
    name: phrase.replace(/\b\w/g, (char) => char.toUpperCase()),
    aliases: [],
    category: "other",
    allergen: null,
    staple: false,
  };
}

export function resolveChefIngredient(raw: string, catalogue: ChefCatalogue): ResolvedIngredient {
  const cleaned = normaliseText(raw);
  if (!cleaned) {
    return { canonical: "", matched: false, confidence: "unknown", entry: null };
  }

  const directKey = catalogue.byKey.get(cleaned);
  if (directKey) {
    return {
      canonical: directKey,
      matched: true,
      confidence: cleaned === directKey ? "exact" : "alias",
      entry: catalogue.entries.get(directKey) ?? null,
    };
  }

  const tokens = cleaned.split(" ").filter((token) => token && !NOISE.has(token));
  if (tokens.length === 0) tokens.push(...cleaned.split(" "));

  // Longest phrase first: "red chilli powder" before "chilli".
  for (let start = 0; start < tokens.length; start += 1) {
    const phrase = tokens.slice(start).join(" ");
    const key = catalogue.byKey.get(phrase);
    if (key) {
      return { canonical: key, matched: true, confidence: "alias", entry: catalogue.entries.get(key) ?? null };
    }
  }
  for (let end = tokens.length; end > 0; end -= 1) {
    const phrase = tokens.slice(0, end).join(" ");
    const key = catalogue.byKey.get(phrase);
    if (key) {
      return { canonical: key, matched: true, confidence: "alias", entry: catalogue.entries.get(key) ?? null };
    }
  }

  // Fuzzy match for misspellings. Only words long enough to be safe.
  let best: { key: string; distance: number } | null = null;
  for (const token of tokens) {
    if (token.length < 4) continue;
    for (const key of catalogue.keys) {
      if (Math.abs(key.length - token.length) > 2) continue;
      if (key.includes(" ")) continue;
      const distance = levenshtein(token, key);
      const allowed = token.length >= 8 ? 2 : 1;
      if (distance > allowed) continue;
      if (!best || distance < best.distance) best = { key, distance };
    }
  }
  if (best) {
    const canonical = catalogue.byKey.get(best.key);
    if (canonical) {
      return {
        canonical,
        matched: true,
        confidence: best.distance === 0 ? "exact" : "fuzzy",
        entry: catalogue.entries.get(canonical) ?? null,
      };
    }
  }

  const phrase = tokens.join(" ") || cleaned;
  return {
    canonical: normaliseText(phrase),
    matched: false,
    confidence: "unknown",
    entry: buildEntryForUnknown(phrase, catalogue),
  };
}

export type PantryItem = {
  raw: string;
  label: string;
  canonical: string;
  matched: boolean;
  confidence: string;
  quantity: number | null;
  unit: string;
  category: string;
  allergen: string | null;
};

export type ParseResult = {
  items: PantryItem[];
  duplicates: string[];
  unresolved: string[];
};

const SEGMENT_SPLIT = /[,;\n|]|\s+\+\s+|\s+and\s+|\s*&\s*/gi;

function stripQuantity(segment: string): { quantity: number | null; unit: string; phrase: string } {
  let text = segment.trim().toLowerCase();
  let quantity: number | null = null;
  let unit = "";

  // "500g rice", "2 kg chicken", "1.5 litre milk"
  const compact = text.match(/^(\d+(?:\.\d+)?)\s*(kg|kgs|g|gm|gms|gram|grams|ml|l|litre|liter|litres|liters|tsp|tbsp|cups?|pieces?|pcs?|packets?|cans?)\b\.?\s*(?:of\s+)?/);
  if (compact) {
    quantity = Number(compact[1]);
    unit = UNIT_WORDS[compact[2]] ?? compact[2];
    text = text.slice(compact[0].length);
  } else {
    const spaced = text.match(/^(\d+(?:\.\d+)?)\s+(?:of\s+)?/);
    if (spaced) {
      quantity = Number(spaced[1]);
      text = text.slice(spaced[0].length);
      const nextUnit = text.split(/\s+/)[0];
      if (UNIT_WORDS[nextUnit]) {
        unit = UNIT_WORDS[nextUnit];
        text = text.slice(nextUnit.length).trim();
      }
    }
  }

  if (quantity === null) {
    const words = text.split(/\s+/);
    const first = words[0];
    if (first && NUMBER_WORDS[first] !== undefined) {
      quantity = NUMBER_WORDS[first];
      text = words.slice(1).join(" ");
      const nextUnit = text.split(/\s+/)[0];
      if (UNIT_WORDS[nextUnit]) {
        unit = UNIT_WORDS[nextUnit];
        text = text.slice(nextUnit.length).trim();
      }
    }
  }

  return { quantity, unit, phrase: text.trim() };
}

export function parseIngredients(text: string, catalogue: ChefCatalogue): ParseResult {
  const cleaned = text
    .replace(/^(i have|we have|i've got|i got|there are|there is|add|use)\s+/i, "")
    .replace(/\bin my kitchen\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return { items: [], duplicates: [], unresolved: [] };

  const segments = cleaned
    .split(SEGMENT_SPLIT)
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 1);

  const items: PantryItem[] = [];
  const duplicates: string[] = [];
  const unresolved: string[] = [];
  const byCanonical = new Map<string, PantryItem>();

  for (const segment of segments) {
    const { quantity, unit, phrase } = stripQuantity(segment);
    if (!phrase) continue;
    const resolved = resolveChefIngredient(phrase, catalogue);
    if (!resolved.matched) unresolved.push(segment);

    const entry = resolved.entry;
    const category = entry?.category ?? "other";
    const item: PantryItem = {
      raw: segment,
      label: entry?.name ?? phrase.replace(/\b\w/g, (char) => char.toUpperCase()),
      canonical: resolved.canonical,
      matched: resolved.matched,
      confidence: resolved.confidence,
      quantity: quantity ?? null,
      unit: unit || defaultUnitFor(category),
      category,
      allergen: entry?.allergen ?? null,
    };

    const existing = byCanonical.get(item.canonical);
    if (existing) {
      duplicates.push(item.label);
      if (existing.quantity !== null && item.quantity !== null && existing.unit === item.unit) {
        existing.quantity += item.quantity;
      }
      continue;
    }
    byCanonical.set(item.canonical, item);
    items.push(item);
  }

  return { items, duplicates, unresolved };
}

export type Role =
  | "base"
  | "protein"
  | "vegetable"
  | "aromatic"
  | "dairy"
  | "fruit"
  | "sweet"
  | "spice"
  | "fat"
  | "sauce"
  | "nut"
  | "baking"
  | "other";

const ROLE_SETS: Record<Exclude<Role, "other">, string[]> = {
  base: [
    "rice",
    "basmati rice",
    "bread",
    "pasta",
    "noodles",
    "wheat flour",
    "semolina",
    "vermicelli",
    "flattened rice",
    "oats",
    "maida",
    "gram flour",
    "dosa batter",
    "idli batter",
    "chapati",
    "cornflakes",
    "granola",
  ],
  protein: [
    "egg",
    "chicken",
    "mutton",
    "fish",
    "prawn",
    "paneer",
    "tofu",
    "tuna",
    "chickpea",
    "kidney beans",
    "toor dal",
    "moong dal",
    "chana dal",
    "urad dal",
    "moong sprouts",
  ],
  vegetable: [],
  aromatic: ["onion", "garlic", "ginger", "green chilli", "curry leaf", "coriander", "mint", "spring onion"],
  dairy: ["milk", "yogurt", "paneer", "cream", "butter", "ghee", "cheese", "milk powder", "condensed milk"],
  fruit: ["banana", "apple", "mango", "orange", "strawberry", "coconut", "pineapple", "grapes", "watermelon", "avocado", "lemon"],
  sweet: ["sugar", "jaggery", "honey", "chocolate", "cocoa powder", "vanilla essence"],
  spice: [
    "salt",
    "turmeric",
    "red chilli powder",
    "coriander powder",
    "cumin seed",
    "mustard seed",
    "garam masala",
    "asafoetida",
    "fenugreek seed",
    "bay leaf",
    "cardamom",
    "cinnamon",
    "clove",
    "black pepper",
    "tamarind",
    "saffron",
    "chaat masala",
    "sambar powder",
    "chole masala",
    "biryani masala",
    "oregano",
  ],
  fat: ["cooking oil", "olive oil", "butter", "ghee"],
  sauce: [
    "soy sauce",
    "vinegar",
    "tomato ketchup",
    "coconut milk",
    "honey",
    "jaggery",
    "stock",
    "mayonnaise",
    "tomato puree",
    "peanut butter",
    "jam",
  ],
  nut: ["peanut", "cashew", "almond", "sesame seed", "peanut butter"],
  baking: ["baking soda", "baking powder", "cocoa powder", "vanilla essence", "corn flour", "maida", "chocolate"],
};

export function rolesOf(canonical: string, category: string): Set<Role> {
  const roles = new Set<Role>();
  for (const [role, canonicals] of Object.entries(ROLE_SETS) as Array<[Exclude<Role, "other">, string[]]>) {
    if (canonicals.includes(canonical)) roles.add(role);
  }
  if (category === "vegetables") roles.add("vegetable");
  if (category === "fruits") roles.add("fruit");
  if (category === "spices") roles.add("spice");
  if (category === "dairy") roles.add("dairy");
  if (category === "nuts-seeds") roles.add("nut");
  if (category === "pulses-lentils") roles.add("protein");
  if (category === "meat-seafood" || category === "eggs") roles.add("protein");
  if (category === "oils-sauces") roles.add("sauce");
  if (category === "baking") roles.add("baking");
  if (roles.size === 0) roles.add("other");
  return roles;
}

const SEAFOOD = ["fish", "prawn", "tuna"];
const DAIRY_LIQUID = ["milk", "yogurt", "cream"];

export type CompatibilityIssue = { a: string; b: string; note: string; hard: boolean };

/** Known taste problems. These are taste rules, not medical advice. */
export function compatibilityIssues(canonicals: string[]): CompatibilityIssue[] {
  const set = new Set(canonicals);
  const issues: CompatibilityIssue[] = [];

  const clash = (a: string, b: string, note: string, hard = true) => {
    const left = set.has(a);
    const right = set.has(b);
    if (left && right) {
      if (issues.some((issue) => (issue.a === b && issue.b === a) || (issue.a === a && issue.b === b))) return;
      issues.push({ a, b, note, hard });
    }
  };

  for (const seafood of SEAFOOD) {
    clash("chocolate", seafood, "Chocolate and seafood clash in taste. Cook them as separate dishes.");
    for (const dairy of DAIRY_LIQUID) {
      clash(dairy, seafood, "Dairy and seafood do not sit well in one dish. Keep them separate.");
    }
    clash("banana", seafood, "Banana and seafood do not taste good together.");
    clash("jam", seafood, "Sweet jam and seafood do not belong in the same dish.");
  }
  clash("chocolate", "onion", "Chocolate with raw onion is a poor pairing. Use the chocolate in a sweet dish.");
  clash("chocolate", "garlic", "Chocolate with garlic is a poor pairing. Use the chocolate in a sweet dish.");
  clash("banana", "garlic", "Banana and garlic do not go well together.");
  clash("banana", "onion", "Banana and onion are better in separate dishes.");
  clash("vinegar", "milk", "Acid curdles milk. If you use both, add vinegar off the heat.", false);
  clash("lemon", "milk", "Lemon curdles milk. Add lemon only after the milk dish is off the heat.", false);

  return issues;
}

export function combinationIsSafe(canonicals: string[]): boolean {
  return compatibilityIssues(canonicals).every((issue) => !issue.hard);
}

/** Common pairings a home cook already knows. */
export const CLASSIC_COMBOS: Array<{ name: string; canonicals: string[] }> = [
  { name: "Rice kheer", canonicals: ["rice", "milk", "sugar"] },
  { name: "Potato onion tomato curry", canonicals: ["potato", "onion", "tomato"] },
  { name: "Egg toast", canonicals: ["egg", "bread", "butter"] },
  { name: "Banana oats smoothie", canonicals: ["banana", "milk", "oats"] },
  { name: "Chicken rice", canonicals: ["chicken", "rice", "onion"] },
  { name: "Paneer capsicum masala", canonicals: ["paneer", "capsicum", "onion"] },
  { name: "Tomato rice", canonicals: ["rice", "tomato", "onion"] },
  { name: "Curd rice", canonicals: ["rice", "yogurt"] },
  { name: "Aloo paratha", canonicals: ["wheat flour", "potato"] },
  { name: "Vegetable pulao", canonicals: ["rice", "carrot", "green peas"] },
  { name: "Egg fried rice", canonicals: ["rice", "egg", "soy sauce"] },
  { name: "Cucumber salad", canonicals: ["cucumber", "tomato", "lemon"] },
];

export function isClassicCombo(canonicals: string[]): boolean {
  const set = new Set(canonicals);
  return CLASSIC_COMBOS.some((combo) => combo.canonicals.every((canonical) => set.has(canonical)));
}

/** Basic things a home kitchen is assumed to have. They never count as missing. */
export const PANTRY_BASICS = ["salt", "cooking oil", "water"];

export function assumedBasics(extra: string[] = []): string[] {
  return [...new Set([...PANTRY_BASICS, ...extra])];
}

/** Substitutes for a missing ingredient, used in the report for library recipes. */
const SUBSTITUTES: Record<string, string> = {
  "basmati rice": "any rice you have (sona masoori or regular rice)",
  rice: "basmati rice or flattened rice",
  "biryani masala": "garam masala with a pinch of turmeric and red chilli",
  "garam masala": "any curry powder, or cumin with black pepper",
  "sambar powder": "red chilli powder with coriander powder and a little fenugreek",
  "chole masala": "garam masala with a little red chilli powder",
  tamarind: "lemon juice added at the end",
  yogurt: "milk with a little lemon juice, rested for 10 minutes",
  curd: "yogurt",
  cream: "full-fat milk simmered down, or a spoon of butter",
  paneer: "firm tofu, or scrambled egg in a pinch",
  "milk powder": "dried milk powder can be skipped; use extra milk",
  mint: "coriander leaves",
  coriander: "parsley or curry leaves",
  "curry leaf": "a pinch of dried fenugreek leaves",
  "green chilli": "a pinch of red chilli powder",
  mustard: "cumin seeds",
  "mustard seed": "cumin seeds",
  semolina: "coarse rice flour or crushed vermicelli",
  bread: "chapati or a plain bun",
  butter: "cooking oil or ghee",
  ghee: "butter or cooking oil",
  cheese: "paneer, or skip it",
  oats: "crushed cornflakes or flattened rice",
  "dosa batter": "a thin rice-flour batter rested for 20 minutes",
  "idli batter": "dosa batter",
  vermicelli: "thin noodles or rice",
  "flattened rice": "cooked rice dried on a cloth, or oats in a pinch",
  "wheat flour": "refined flour (maida)",
  maida: "wheat flour",
  egg: "a spoon of corn flour mixed with water (binding only)",
  chicken: "paneer or mushroom for a vegetarian version",
  fish: "paneer for a vegetarian version",
  prawn: "fish or paneer",
  cashew: "peanuts or skip",
  almond: "cashews or skip",
  peanut: "cashews or skip",
  saffron: "a pinch of turmeric for colour",
  cardamom: "cinnamon",
  sugar: "jaggery or honey",
  jaggery: "sugar",
  honey: "sugar",
  chocolate: "cocoa powder with a little sugar and butter",
  "cocoa powder": "grated chocolate",
  lemon: "a little vinegar",
  "soy sauce": "salt with a pinch of sugar",
  "olive oil": "any cooking oil",
  "cooking oil": "any neutral oil or ghee",
  tomato: "tomato puree or a spoon of tomato ketchup",
  onion: "spring onion or a pinch of asafoetida",
  garlic: "a pinch of asafoetida",
  ginger: "a pinch of dry ginger powder",
  potato: "sweet potato or raw banana",
  spinach: "any leafy greens",
  capsicum: "carrot and green peas",
  carrot: "green peas or beans",
  "green peas": "carrot or beans",
  "coconut milk": "milk with a spoon of grated coconut",
  "black pepper": "a pinch of red chilli powder",
  water: "any stock",
  "tomato ketchup": "tomato puree with a pinch of sugar",
};

export function substituteFor(canonical: string): string | null {
  return SUBSTITUTES[canonical] ?? null;
}
