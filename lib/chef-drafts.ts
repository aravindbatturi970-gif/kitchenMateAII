/**
 * Chef Mode recipe drafts.
 *
 * The recipe library has 28 fixed dishes. This module adds a small set of
 * cooking blueprints. Each blueprint reads the user's ingredients, keeps only
 * the items that belong in that dish, and writes practical steps with real
 * quantities. The result behaves like a chef improvising from the pantry.
 */
import {
  compatibilityIssues,
  isClassicCombo,
  rolesOf,
  type PantryItem,
  type Role,
} from "./chef-ingredients";

export type DraftItem = {
  name: string;
  canonical: string;
  quantity: number;
  unit: string;
  optional?: boolean;
};

export type DraftStep = { text: string; minutes?: number | null };

export type Draft = {
  id: string;
  title: string;
  description: string;
  image: string;
  cuisine: string;
  mealTypes: string[];
  dietary: string;
  prepMinutes: number;
  cookMinutes: number;
  difficulty: string;
  servings: number;
  items: DraftItem[];
  steps: DraftStep[];
  tips: string[];
  optionalExtras: string[];
  classic: boolean;
};

class Basket {
  items: PantryItem[];
  map: Map<string, PantryItem>;

  constructor(items: PantryItem[]) {
    this.items = items;
    this.map = new Map(items.map((item) => [item.canonical, item]));
  }

  has(canonical: string): boolean {
    return this.map.has(canonical);
  }

  hasAny(...canonicals: string[]): boolean {
    return canonicals.some((canonical) => this.map.has(canonical));
  }

  get(canonical: string): PantryItem | null {
    return this.map.get(canonical) ?? null;
  }

  first(...canonicals: string[]): PantryItem | null {
    for (const canonical of canonicals) {
      const item = this.map.get(canonical);
      if (item) return item;
    }
    return null;
  }

  withRole(role: Role): PantryItem[] {
    return this.items.filter((item) => rolesOf(item.canonical, item.category).has(role));
  }

  mainVegetables(): PantryItem[] {
    const aromatics = new Set([
      "onion",
      "garlic",
      "ginger",
      "green chilli",
      "curry leaf",
      "coriander",
      "mint",
      "spring onion",
      "lemon",
      "tamarind",
    ]);
    return this.withRole("vegetable").filter((item) => !aromatics.has(item.canonical) && !rolesOf(item.canonical, item.category).has("sweet"));
  }

  proteins(): PantryItem[] {
    return this.withRole("protein");
  }
}

function amount(item: PantryItem, fallback: number, fallbackUnit?: string): { quantity: number; unit: string } {
  return {
    quantity: item.quantity && item.quantity > 0 ? item.quantity : fallback,
    unit: item.unit || fallbackUnit || "piece",
  };
}

function line(item: PantryItem, fallback: number, fallbackUnit?: string, optional = false): DraftItem {
  const { quantity, unit } = amount(item, fallback, fallbackUnit);
  return { name: item.label, canonical: item.canonical, quantity, unit, optional };
}

function basic(canonical: string, name: string, quantity: number, unit: string): DraftItem {
  return { name, canonical, quantity, unit };
}

function spicesFrom(basket: Basket, canonicals: string[]): DraftItem[] {
  const lines: DraftItem[] = [];
  for (const canonical of canonicals) {
    const item = basket.get(canonical);
    if (!item) continue;
    lines.push({ name: item.label, canonical, quantity: canonical === "bay leaf" ? 1 : 0.5, unit: canonical === "bay leaf" ? "piece" : "tsp" });
  }
  return lines;
}

const MEATS = ["chicken", "mutton", "fish", "prawn", "tuna"];
const SEAFOOD = ["fish", "prawn", "tuna"];

function dietOf(canonicals: string[]): string {
  if (canonicals.some((canonical) => MEATS.includes(canonical))) return "non-vegetarian";
  if (canonicals.includes("egg")) return "eggetarian";
  if (canonicals.some((canonical) => ["milk", "yogurt", "paneer", "cream", "butter", "ghee", "cheese", "milk powder", "condensed milk"].includes(canonical))) {
    return "vegetarian";
  }
  return "vegan";
}

function niceJoin(values: string[], max = 2): string {
  const unique = [...new Set(values.filter(Boolean))].slice(0, max);
  if (unique.length === 0) return "";
  if (unique.length === 1) return unique[0];
  return `${unique[0]} & ${unique[1]}`;
}

type Build = Omit<Draft, "dietary" | "classic"> & { classic?: boolean };

function finalize(build: Build | null): Draft | null {
  if (!build) return null;
  const required = build.items.filter((item) => !item.optional).map((item) => item.canonical);
  const safe = compatibilityIssues(required).every((issue) => !issue.hard);
  if (!safe) return null;
  const dietary = dietOf(required);
  return {
    ...build,
    dietary,
    classic: build.classic ?? isClassicCombo(required),
  };
}

/* --------------------------------- masala curry -------------------------------- */

const CURRY_NAMES: Record<string, string> = {
  "potato|onion|tomato": "Aloo Pyaz Tamatar Curry",
  "paneer|onion|tomato": "Paneer Masala",
  "paneer|capsicum|onion": "Paneer Capsicum Masala",
  "chicken|onion|tomato": "Chicken Masala Curry",
  "egg|onion|tomato": "Egg Masala Curry",
  "chickpea|onion|tomato": "Chana Masala",
  "kidney beans|onion|tomato": "Rajma Masala",
  "mushroom|onion|tomato": "Mushroom Masala",
  "tofu|onion|tomato": "Tofu Masala",
};

function curryName(canonicals: string[], mainLabel: string): string {
  const keys = Object.keys(CURRY_NAMES);
  for (const key of keys) {
    if (key.split("|").every((canonical) => canonicals.includes(canonical))) return CURRY_NAMES[key];
  }
  return `${mainLabel} Masala Curry`;
}

function draftCurry(basket: Basket): Draft | null {
  const protein = basket.first("paneer", "chicken", "mutton", "fish", "prawn", "tofu", "chickpea", "kidney beans", "egg");
  const veg = basket.mainVegetables()[0] ?? null;
  const main = protein ?? veg;
  if (!main) return null;
  if (!basket.hasAny("onion", "tomato", "garlic", "ginger")) return null;
  if (main.canonical === "egg" && !basket.hasAny("onion", "tomato")) return null;

  const items: DraftItem[] = [line(main, protein ? 300 : 3, protein ? "g" : "piece")];
  for (const canonical of ["onion", "tomato"]) {
    const item = basket.get(canonical);
    if (item) items.push(line(item, canonical === "onion" ? 1 : 2, "piece"));
  }
  for (const canonical of ["garlic", "ginger", "green chilli"]) {
    const item = basket.get(canonical);
    if (item) items.push(line(item, canonical === "green chilli" ? 2 : 3, canonical === "green chilli" ? "piece" : "clove"));
  }
  items.push(...spicesFrom(basket, ["turmeric", "red chilli powder", "coriander powder", "garam masala", "cumin seed"]));
  items.push(basic("salt", "Salt", 1, "tsp"), basic("cooking oil", "Cooking oil", 2, "tbsp"), basic("water", "Water", 200, "ml"));
  if (basket.has("coriander")) items.push(line(basket.get("coriander") as PantryItem, 0.25, "bunch", true));

  const isMeat = main.canonical === "chicken" || main.canonical === "mutton";
  const isFish = SEAFOOD.includes(main.canonical);
  const simmer = isMeat ? 20 : isFish ? 8 : 12;
  const mainLabel = main.label;
  const canonicals = items.map((item) => item.canonical);

  return finalize({
    id: `chef-curry-${main.canonical}`,
    title: curryName(canonicals, mainLabel),
    description: `${mainLabel} simmered in a home-style onion-tomato masala. Everything here comes from your kitchen, apart from salt, oil and water.`,
    image: protein ? (main.canonical === "paneer" ? "/images/recipes/paneer-butter-masala.jpg" : isFish ? "/images/recipes/fish-curry.jpg" : "/images/recipes/chicken-curry.jpg") : "/images/recipes/aloo-gobi.jpg",
    cuisine: "Indian",
    mealTypes: ["lunch", "dinner"],
    prepMinutes: 10,
    cookMinutes: 15 + simmer,
    difficulty: "easy",
    servings: 2,
    items,
    steps: [
      { text: `Prepare the ingredients: chop the onion, tomato and any vegetables. Cut the ${mainLabel.toLowerCase()} into even pieces so it cooks at the same rate.`, minutes: 8 },
      { text: "Heat the oil in a heavy pan on medium heat. Add cumin seeds if you have them and let them crackle for 20 seconds.", minutes: 1 },
      { text: "Add the onion and cook until it turns light golden, about 7 minutes. Stir often so it does not burn.", minutes: 7 },
      { text: "Add ginger, garlic and green chilli if using. Cook for 1 minute, then add the tomato and the ground spices.", minutes: 2 },
      { text: "Cook the masala until the tomato breaks down and the oil separates at the edges, about 6 minutes.", minutes: 6 },
      { text: `Add the ${mainLabel.toLowerCase()} and 200 ml water. Cover and simmer on low heat for ${simmer} minutes.${isMeat ? " Chicken and mutton must reach 74°C in the centre. Cut the thickest piece and check that the juices run clear." : ""}${isFish ? " Fish is done when it flakes with a fork. Do not stir it hard." : ""}`, minutes: simmer },
      { text: "Taste and adjust salt. Scatter coriander leaves on top and serve hot with rice or roti.", minutes: 1 },
    ],
    tips: [
      isMeat ? "Food safety: cook poultry and mutton to 74°C in the centre. Never serve it pink." : "Keep the heat medium so the masala cooks without burning.",
      basket.has("cream") || basket.has("butter") ? "A spoon of cream or butter at the end makes the gravy richer." : "If the gravy is too thick, add hot water a little at a time.",
    ],
    optionalExtras: [
      basket.has("garam masala") ? "" : "Garam masala (use cumin with black pepper)",
      basket.has("coriander") ? "" : "Coriander leaves (use mint or skip)",
    ].filter(Boolean),
  });
}

/* ----------------------------------- rice dishes -------------------------------- */

function draftPulao(basket: Basket): Draft | null {
  const rice = basket.first("basmati rice", "rice");
  if (!rice) return null;
  const protein = basket.first("chicken", "mutton", "prawn", "paneer", "chickpea", "egg");
  const vegs = basket.mainVegetables().slice(0, 3);
  if (!protein && vegs.length === 0) return null;

  const items: DraftItem[] = [line(rice, 200, "g")];
  if (protein) items.push(line(protein, 300, "g"));
  for (const veg of vegs) items.push(line(veg, 1, "piece"));
  for (const canonical of ["onion"]) {
    const item = basket.get(canonical);
    if (item) items.push(line(item, 1, "piece"));
  }
  items.push(...spicesFrom(basket, ["bay leaf", "cardamom", "cinnamon", "cumin seed", "turmeric", "garam masala", "biryani masala"]));
  items.push(basic("salt", "Salt", 1, "tsp"), basic("cooking oil", "Cooking oil", 2, "tbsp"), basic("water", "Water", 400, "ml"));
  if (basket.has("mint")) items.push(line(basket.get("mint") as PantryItem, 0.25, "bunch", true));

  const usedNames = [protein?.label, ...vegs.map((veg) => veg.label)].filter(Boolean) as string[];
  const title = protein ? `${protein.label} Pulao` : `${niceJoin(vegs.map((veg) => veg.label))} Pulao`;
  const isMeat = protein?.canonical === "chicken" || protein?.canonical === "mutton";
  const canonicals = items.map((item) => item.canonical);

  return finalize({
    id: `chef-pulao-${canonicals.filter((canonical) => !["salt", "cooking oil", "water"].includes(canonical)).join("-")}`,
    title,
    description: `One-pot ${title.toLowerCase()} cooked with ${niceJoin(usedNames, 3).toLowerCase()}. Fragrant, filling and made from the rice you already have.`,
    image: "/images/recipes/veg-biryani.jpg",
    cuisine: "Indian",
    mealTypes: ["lunch", "dinner"],
    prepMinutes: 15,
    cookMinutes: 25,
    difficulty: "medium",
    servings: 3,
    items,
    steps: [
      { text: "Rinse the rice in cold water three times, then soak it for 15 minutes. Drain well. This keeps the grains separate.", minutes: 15 },
      { text: "Heat the oil in a deep pan. Add bay leaf, cardamom, cinnamon and cumin if you have them. Fry for 30 seconds.", minutes: 1 },
      { text: "Add the onion and cook until golden, about 7 minutes.", minutes: 7 },
      { text: protein ? `Add the ${protein.label.toLowerCase()} and cook for 6 minutes until it changes colour on all sides.` : "Add the chopped vegetables and cook for 4 minutes.", minutes: protein ? 6 : 4 },
      { text: "Add the ground spices and salt. Stir for 1 minute, then add the drained rice and mix gently for 1 minute.", minutes: 2 },
      { text: "Pour in 400 ml water. Bring to a full boil, then cover and cook on the lowest heat for 15 minutes. Do not open the lid.", minutes: 15 },
      { text: "Turn off the heat and rest, covered, for 5 minutes. Fluff with a fork and serve.", minutes: 5 },
    ],
    tips: [
      "Water ratio is 1 part rice to 2 parts water for a soft pulao.",
      isMeat ? "Food safety: chicken and mutton must reach 74°C in the centre." : "Add a spoon of ghee or butter at the end for a richer finish.",
      rice.canonical === "rice" ? "Basmati gives the best texture. Any rice works, but reduce the water slightly for soft rice." : "Do not stir the rice while it cooks. Stirring breaks the grains.",
    ],
    optionalExtras: [
      basket.has("basmati rice") || rice.canonical === "basmati rice" ? "" : "Basmati rice (any rice works)",
      basket.has("mint") ? "" : "Mint leaves (use coriander)",
    ].filter(Boolean),
  });
}

function draftKhichdi(basket: Basket): Draft | null {
  const rice = basket.first("rice", "basmati rice");
  const dal = basket.first("moong dal", "toor dal", "chana dal");
  if (!rice || !dal) return null;
  const vegs = basket.mainVegetables().slice(0, 2);
  const items: DraftItem[] = [line(rice, 150, "g"), line(dal, 100, "g")];
  for (const veg of vegs) items.push(line(veg, 1, "piece"));
  items.push(...spicesFrom(basket, ["turmeric", "cumin seed", "asafoetida", "black pepper"]));
  items.push(basic("salt", "Salt", 1, "tsp"), basic("cooking oil", "Cooking oil", 1, "tbsp"), basic("water", "Water", 700, "ml"));
  if (basket.has("ghee")) items.push(line(basket.get("ghee") as PantryItem, 1, "tbsp", true));

  return finalize({
    id: `chef-khichdi-${dal.canonical}`,
    title: `${dal.label} Khichdi`,
    description: `Soft, easy ${dal.label.toLowerCase()} khichdi with rice${vegs.length ? ` and ${niceJoin(vegs.map((veg) => veg.label)).toLowerCase()}` : ""}. A gentle one-pot meal for any day.`,
    image: "/images/recipes/khichdi.jpg",
    cuisine: "Indian",
    mealTypes: ["lunch", "dinner"],
    prepMinutes: 8,
    cookMinutes: 25,
    difficulty: "easy",
    servings: 2,
    items,
    steps: [
      { text: "Rinse the rice and dal together until the water runs clear. Soak for 10 minutes if you have time.", minutes: 10 },
      { text: "Heat the oil in a pressure cooker or heavy pot. Add cumin seeds and asafoetida if using. Let them crackle.", minutes: 1 },
      { text: "Add the vegetables and stir for 2 minutes, then add turmeric and the drained rice and dal.", minutes: 3 },
      { text: "Add 700 ml water and salt. Pressure cook for 3 whistles, or cover and simmer for 25 minutes until soft.", minutes: 25 },
      { text: "Let the pressure drop by itself. Stir, check the salt, and serve with ghee, curd or pickle.", minutes: 2 },
    ],
    tips: [
      "Khichdi should be soft, not dry. Add hot water if it looks thick.",
      "Moong dal cooks fastest. Toor dal needs 5 extra minutes.",
    ],
    optionalExtras: ["Ghee (use butter)", "Asafoetida (skip it)"],
  });
}

function draftCurdRice(basket: Basket): Draft | null {
  const rice = basket.first("rice", "basmati rice");
  const yogurt = basket.get("yogurt");
  if (!rice || !yogurt) return null;
  const items: DraftItem[] = [line(rice, 150, "g"), line(yogurt, 200, "g")];
  for (const canonical of ["mustard seed", "curry leaf", "green chilli", "ginger"]) {
    const item = basket.get(canonical);
    if (item) items.push(line(item, canonical === "curry leaf" ? 1 : canonical === "mustard seed" ? 1 : 2, canonical === "curry leaf" ? "sprig" : canonical === "mustard seed" ? "tsp" : "piece"));
  }
  items.push(basic("salt", "Salt", 0.5, "tsp"), basic("cooking oil", "Cooking oil", 1, "tbsp"), basic("water", "Water", 400, "ml"));
  if (basket.has("coriander")) items.push(line(basket.get("coriander") as PantryItem, 0.25, "bunch", true));

  return finalize({
    id: "chef-curd-rice",
    title: "Curd Rice",
    description: "Cooling South Indian curd rice. Cook the rice soft, mix it with curd while warm, and finish with a mustard tempering.",
    image: "/images/recipes/khichdi.jpg",
    cuisine: "South Indian",
    mealTypes: ["lunch", "dinner"],
    prepMinutes: 5,
    cookMinutes: 20,
    difficulty: "easy",
    servings: 2,
    items,
    steps: [
      { text: "Cook the rice in 400 ml water until very soft, about 15 minutes. Spread it on a plate to cool for 10 minutes.", minutes: 25 },
      { text: "Mash the rice lightly with a spoon. Mix in the curd and salt while the rice is still slightly warm.", minutes: 2 },
      { text: "Heat the oil in a small pan. Add mustard seeds, curry leaves, green chilli and ginger. Fry for 1 minute.", minutes: 1 },
      { text: "Pour the tempering over the rice and mix. Scatter coriander leaves on top. Serve cool or at room temperature.", minutes: 1 },
    ],
    tips: ["Use fresh curd, not sour curd, for a clean taste.", "Add a splash of milk if the mixture becomes too thick."],
    optionalExtras: ["Pomegranate seeds (skip if you do not have them)"],
  });
}

function draftLemonRice(basket: Basket): Draft | null {
  const rice = basket.first("rice", "basmati rice");
  const lemon = basket.get("lemon");
  if (!rice || !lemon) return null;
  const items: DraftItem[] = [line(rice, 150, "g"), line(lemon, 1, "piece")];
  for (const canonical of ["mustard seed", "curry leaf", "green chilli"]) {
    const item = basket.get(canonical);
    if (item) items.push(line(item, canonical === "mustard seed" ? 1 : canonical === "curry leaf" ? 1 : 2, canonical === "mustard seed" ? "tsp" : canonical === "curry leaf" ? "sprig" : "piece"));
  }
  items.push(...spicesFrom(basket, ["turmeric"]));
  items.push(basic("salt", "Salt", 0.5, "tsp"), basic("cooking oil", "Cooking oil", 2, "tbsp"), basic("water", "Water", 350, "ml"));
  if (basket.has("peanut")) items.push(line(basket.get("peanut") as PantryItem, 30, "g", true));

  return finalize({
    id: "chef-lemon-rice",
    title: "Lemon Rice",
    description: "Bright lemon rice with a mustard tempering. Fast, cheap and good with curd or a plain side.",
    image: "/images/recipes/poha.jpg",
    cuisine: "South Indian",
    mealTypes: ["lunch", "dinner", "snacks"],
    prepMinutes: 5,
    cookMinutes: 18,
    difficulty: "easy",
    servings: 2,
    items,
    steps: [
      { text: "Cook the rice in 350 ml water until just done. Spread it on a wide plate to cool for 10 minutes.", minutes: 25 },
      { text: "Heat the oil. Add mustard seeds and curry leaves. When the seeds pop, add green chilli and turmeric.", minutes: 1 },
      { text: "Turn off the heat. Add the lemon juice and salt to the pan and stir.", minutes: 1 },
      { text: "Pour the lemon mixture over the cooled rice and mix gently with a fork.", minutes: 2 },
    ],
    tips: ["Cool the rice before adding lemon so it stays separate.", "Roasted peanuts add crunch if you have them."],
    optionalExtras: ["Roasted peanuts (use cashews)", "Sesame seeds (skip them)"],
  });
}

function draftTomatoRice(basket: Basket): Draft | null {
  const rice = basket.first("rice", "basmati rice");
  const tomato = basket.get("tomato");
  if (!rice || !tomato) return null;
  if (!basket.hasAny("onion", "garlic", "ginger", "cumin seed", "turmeric")) return null;
  const items: DraftItem[] = [line(rice, 150, "g"), line(tomato, 3, "piece")];
  const onion = basket.get("onion");
  if (onion) items.push(line(onion, 1, "piece"));
  const garlic = basket.get("garlic");
  if (garlic) items.push(line(garlic, 2, "clove"));
  items.push(...spicesFrom(basket, ["cumin seed", "turmeric", "red chilli powder", "garam masala"]));
  items.push(basic("salt", "Salt", 1, "tsp"), basic("cooking oil", "Cooking oil", 2, "tbsp"), basic("water", "Water", 400, "ml"));

  return finalize({
    id: "chef-tomato-rice",
    title: "Tomato Rice",
    description: "Tangy one-pot tomato rice cooked with the tomato you already have. A good use for ripe tomatoes.",
    image: "/images/recipes/rajma-chawal.jpg",
    cuisine: "Indian",
    mealTypes: ["lunch", "dinner"],
    prepMinutes: 8,
    cookMinutes: 22,
    difficulty: "easy",
    servings: 2,
    items,
    steps: [
      { text: "Rinse and soak the rice for 10 minutes. Drain. Chop the onion and tomato finely.", minutes: 10 },
      { text: "Heat the oil. Add cumin seeds, then the onion. Cook for 6 minutes until soft.", minutes: 6 },
      { text: "Add garlic and the spice powders. Stir for 30 seconds, then add the tomato and salt.", minutes: 2 },
      { text: "Cook the tomato until soft and the oil separates, about 6 minutes.", minutes: 6 },
      { text: "Add the rice and 400 ml water. Boil, then cover and cook on low heat for 14 minutes.", minutes: 14 },
      { text: "Rest for 5 minutes off the heat, fluff with a fork and serve.", minutes: 5 },
    ],
    tips: ["Very ripe tomatoes give the best flavour.", "A teaspoon of ghee at the end adds aroma."],
    optionalExtras: ["Ghee (use butter)", "Curry leaves (use coriander)"],
  });
}

/* ---------------------------------- breakfast ---------------------------------- */

function draftEggToast(basket: Basket): Draft | null {
  const bread = basket.get("bread");
  const egg = basket.get("egg");
  if (!bread || !egg) return null;
  const items: DraftItem[] = [line(bread, 4, "slice"), line(egg, 2, "piece")];
  if (basket.has("butter")) items.push(line(basket.get("butter") as PantryItem, 2, "tbsp"));
  else items.push(basic("cooking oil", "Cooking oil", 1, "tbsp"));
  if (basket.has("cheese")) items.push(line(basket.get("cheese") as PantryItem, 30, "g", true));
  items.push(...spicesFrom(basket, ["black pepper"]));
  items.push(basic("salt", "Salt", 0.25, "tsp"));

  return finalize({
    id: "chef-egg-toast",
    title: basket.has("butter") ? "Butter Egg Toast" : "Egg Toast",
    description: "Crisp buttered toast with a soft cooked egg. Ready in ten minutes and good for any meal.",
    image: "/images/recipes/egg-bhurji.jpg",
    cuisine: "Continental",
    mealTypes: ["breakfast", "snacks"],
    prepMinutes: 3,
    cookMinutes: 7,
    difficulty: "easy",
    servings: 2,
    items,
    steps: [
      { text: "Toast the bread slices until golden and crisp.", minutes: 3 },
      { text: "Heat half the butter or oil in a non-stick pan on medium-low heat.", minutes: 1 },
      { text: "Crack the eggs into the pan. Cook for 3 minutes until the white is fully set. For a firm yolk, cook 4 minutes and cover the pan.", minutes: 3 },
      { text: "Season with salt and pepper. Place the egg on the toast and add cheese on top while hot.", minutes: 1 },
    ],
    tips: ["Eggs are safe when both the white and yolk are set. Avoid runny eggs for young children, pregnant women and elderly people."],
    optionalExtras: ["A pinch of red chilli flakes (use black pepper)", "Coriander leaves (skip)"],
  });
}

function draftFrenchToast(basket: Basket): Draft | null {
  const bread = basket.get("bread");
  const egg = basket.get("egg");
  const milk = basket.get("milk");
  if (!bread || !egg || !milk) return null;
  const items: DraftItem[] = [line(bread, 4, "slice"), line(egg, 2, "piece"), line(milk, 100, "ml")];
  if (basket.has("sugar")) items.push(line(basket.get("sugar") as PantryItem, 2, "tsp"));
  if (basket.has("butter")) items.push(line(basket.get("butter") as PantryItem, 1, "tbsp"));
  else items.push(basic("cooking oil", "Cooking oil", 1, "tbsp"));
  if (basket.has("cinnamon")) items.push(line(basket.get("cinnamon") as PantryItem, 0.25, "tsp", true));
  items.push(basic("salt", "Salt", 0.1, "tsp"));

  return finalize({
    id: "chef-french-toast",
    title: "French Toast",
    description: "Golden bread soaked in an egg and milk batter, then pan-fried. A quick sweet breakfast from basic ingredients.",
    image: "/images/recipes/egg-bhurji.jpg",
    cuisine: "Continental",
    mealTypes: ["breakfast"],
    prepMinutes: 5,
    cookMinutes: 8,
    difficulty: "easy",
    servings: 2,
    items,
    steps: [
      { text: "Whisk the egg, milk, sugar, salt and cinnamon in a wide bowl.", minutes: 2 },
      { text: "Soak each bread slice in the mixture for 10 seconds on each side. Do not let it fall apart.", minutes: 3 },
      { text: "Heat the butter in a non-stick pan on medium heat. Fry the slices for 2 to 3 minutes per side until golden.", minutes: 6 },
      { text: "Serve hot. The centre must be set, with no wet egg.", minutes: 1 },
    ],
    tips: ["Medium heat is important. High heat burns the outside before the egg sets."],
    optionalExtras: ["Banana slices on top (use any fruit)", "Honey (use sugar)"],
  });
}

function draftOmelette(basket: Basket): Draft | null {
  const egg = basket.get("egg");
  if (!egg) return null;
  if (!basket.hasAny("onion", "tomato", "green chilli", "coriander", "capsicum", "cheese")) return null;
  const items: DraftItem[] = [line(egg, 3, "piece")];
  for (const canonical of ["onion", "tomato", "capsicum", "green chilli", "coriander", "cheese"]) {
    const item = basket.get(canonical);
    if (!item) continue;
    items.push(line(item, canonical === "coriander" ? 0.25 : canonical === "cheese" ? 30 : 1, canonical === "coriander" ? "bunch" : canonical === "cheese" ? "g" : "piece"));
  }
  items.push(basic("cooking oil", "Cooking oil", 1, "tbsp"), basic("salt", "Salt", 0.25, "tsp"));
  items.push(...spicesFrom(basket, ["black pepper"]));

  return finalize({
    id: "chef-omelette",
    title: "Masala Omelette",
    description: "A soft masala omelette with onion, tomato and chilli. A fast, high-protein breakfast.",
    image: "/images/recipes/egg-bhurji.jpg",
    cuisine: "Indian",
    mealTypes: ["breakfast"],
    prepMinutes: 5,
    cookMinutes: 6,
    difficulty: "easy",
    servings: 2,
    items,
    steps: [
      { text: "Chop the onion, tomato, capsicum and chilli very small. Grate the cheese if using.", minutes: 4 },
      { text: "Beat the eggs with salt and pepper until smooth. Mix in the chopped vegetables.", minutes: 1 },
      { text: "Heat the oil in a non-stick pan on medium heat. Pour in the egg mixture and spread it evenly.", minutes: 1 },
      { text: "Cook for 2 to 3 minutes until the edges set. Fold in half, cover and cook 1 more minute so the centre sets.", minutes: 3 },
    ],
    tips: ["Cook eggs until fully set for food safety.", "A lid on the pan helps the top set without burning the base."],
    optionalExtras: ["Cheese (use paneer)", "Coriander leaves (skip)"],
  });
}

function draftPoha(basket: Basket): Draft | null {
  const poha = basket.get("flattened rice");
  if (!poha) return null;
  if (!basket.hasAny("onion", "potato", "lemon", "mustard seed")) return null;
  const items: DraftItem[] = [line(poha, 200, "g")];
  for (const canonical of ["onion", "potato"]) {
    const item = basket.get(canonical);
    if (item) items.push(line(item, 1, "piece"));
  }
  if (basket.has("lemon")) items.push(line(basket.get("lemon") as PantryItem, 1, "piece"));
  items.push(...spicesFrom(basket, ["mustard seed", "turmeric"]));
  items.push(basic("salt", "Salt", 1, "tsp"), basic("cooking oil", "Cooking oil", 2, "tbsp"), basic("water", "Water", 100, "ml"));
  if (basket.has("peanut")) items.push(line(basket.get("peanut") as PantryItem, 30, "g", true));

  return finalize({
    id: "chef-poha",
    title: basket.has("potato") ? "Aloo Poha" : "Kanda Poha",
    description: "Fluffy flattened rice with onion and a bright squeeze of lemon. A 15-minute breakfast.",
    image: "/images/recipes/poha.jpg",
    cuisine: "Indian",
    mealTypes: ["breakfast", "snacks"],
    prepMinutes: 5,
    cookMinutes: 10,
    difficulty: "easy",
    servings: 2,
    items,
    steps: [
      { text: "Put the flattened rice in a sieve and rinse under running water for 30 seconds. Leave it to soften for 5 minutes.", minutes: 5 },
      { text: "Heat the oil. Add mustard seeds and let them pop. Add onion and potato and cook for 6 minutes.", minutes: 6 },
      { text: "Add turmeric and salt, then the softened poha. Mix gently with a spatula.", minutes: 2 },
      { text: "Cover and cook on low heat for 3 minutes. Turn off the heat and squeeze lemon on top.", minutes: 3 },
    ],
    tips: ["Do not soak the poha in water. Rinse and rest is enough, or it turns mushy."],
    optionalExtras: ["Roasted peanuts (use cashews)", "Coriander leaves (skip)"],
  });
}

function draftUpma(basket: Basket): Draft | null {
  const semolina = basket.get("semolina");
  if (!semolina) return null;
  const vegs = basket.mainVegetables().slice(0, 2);
  if (!basket.hasAny("onion", "green chilli", "mustard seed", "curry leaf")) return null;
  const items: DraftItem[] = [line(semolina, 150, "g"), basic("water", "Water", 450, "ml")];
  for (const canonical of ["onion"]) {
    const item = basket.get(canonical);
    if (item) items.push(line(item, 1, "piece"));
  }
  for (const veg of vegs) items.push(line(veg, 1, "piece"));
  for (const canonical of ["green chilli", "curry leaf"]) {
    const item = basket.get(canonical);
    if (item) items.push(line(item, canonical === "green chilli" ? 2 : 1, canonical === "green chilli" ? "piece" : "sprig"));
  }
  items.push(...spicesFrom(basket, ["mustard seed"]));
  items.push(basic("salt", "Salt", 1, "tsp"), basic("cooking oil", "Cooking oil", 2, "tbsp"));

  return finalize({
    id: "chef-upma",
    title: "Rava Upma",
    description: "Soft semolina upma with vegetables and a mustard tempering. Quick and filling.",
    image: "/images/recipes/upma.jpg",
    cuisine: "South Indian",
    mealTypes: ["breakfast", "snacks"],
    prepMinutes: 5,
    cookMinutes: 12,
    difficulty: "easy",
    servings: 2,
    items,
    steps: [
      { text: "Dry roast the semolina in a pan on low heat for 3 minutes until it smells nutty. Set it aside.", minutes: 3 },
      { text: "Heat the oil in the same pan. Add mustard seeds and curry leaves. Add onion, chilli and vegetables and cook 4 minutes.", minutes: 4 },
      { text: "Boil 450 ml water with salt in a separate pan.", minutes: 3 },
      { text: "Add the roasted semolina to the vegetables and stir for 1 minute. Pour in the hot water slowly while stirring.", minutes: 2 },
      { text: "Cover and cook on low heat for 3 minutes. Fluff with a fork and serve hot.", minutes: 3 },
    ],
    tips: ["Pour hot water, not cold, to keep the upma smooth.", "Break up lumps quickly with a whisk."],
    optionalExtras: ["Cashews (use peanuts)", "Lemon juice at the end (skip)"],
  });
}

/* --------------------------------- bread & wraps -------------------------------- */

function draftSandwich(basket: Basket): Draft | null {
  const bread = basket.get("bread");
  if (!bread) return null;
  const filling = basket.first("paneer", "cheese", "egg", "chicken", "tuna");
  const vegs = basket.mainVegetables().slice(0, 2);
  if (!filling && vegs.length === 0) return null;
  if (basket.has("egg") && !filling && !basket.has("tomato") && !basket.has("onion")) {
    // Keep the sandwich useful even with only egg and bread.
  }
  const items: DraftItem[] = [line(bread, 4, "slice")];
  if (filling) items.push(line(filling, filling.canonical === "cheese" ? 50 : filling.canonical === "egg" ? 2 : 150, filling.canonical === "cheese" ? "g" : filling.canonical === "egg" ? "piece" : "g"));
  for (const veg of vegs) items.push(line(veg, 1, "piece"));
  for (const canonical of ["onion", "tomato", "lettuce"]) {
    const item = basket.get(canonical);
    if (item) items.push(line(item, 1, "piece"));
  }
  if (basket.has("butter")) items.push(line(basket.get("butter") as PantryItem, 1, "tbsp"));
  else items.push(basic("cooking oil", "Cooking oil", 1, "tsp"));
  const sauce = basket.first("tomato ketchup", "mayonnaise", "yogurt");
  if (sauce) items.push(line(sauce, 2, "tbsp", true));
  items.push(basic("salt", "Salt", 0.25, "tsp"));
  items.push(...spicesFrom(basket, ["black pepper", "chaat masala"]));

  const fillLabel = filling ? filling.label : niceJoin(vegs.map((veg) => veg.label));
  const title = `${fillLabel} Sandwich`;

  return finalize({
    id: `chef-sandwich-${(filling?.canonical ?? vegs.map((veg) => veg.canonical).join("-"))}`,
    title,
    description: `A hot ${title.toLowerCase()} with ${fillLabel.toLowerCase()} and a crisp, toasted bread shell. A 15-minute meal.`,
    image: "/images/recipes/egg-bhurji.jpg",
    cuisine: "Continental",
    mealTypes: ["breakfast", "snacks"],
    prepMinutes: 6,
    cookMinutes: 6,
    difficulty: "easy",
    servings: 2,
    items,
    steps: [
      { text: "Slice the vegetables thinly. Grate the cheese or crumble the paneer.", minutes: 4 },
      { text: "Mix the filling with salt, pepper and any sauce you have.", minutes: 1 },
      { text: "Butter the bread on the outside. Fill two slices and close the sandwich.", minutes: 2 },
      { text: filling?.canonical === "egg" ? "Cook the egg fully in a pan first, then add it to the sandwich." : "Heat a pan on medium heat and toast the sandwich for 2 to 3 minutes per side, pressing gently.", minutes: filling?.canonical === "egg" ? 4 : 5 },
      { text: filling?.canonical === "chicken" ? "Food safety: cook chicken to 74°C before it goes into the sandwich." : "Cut in half and serve while the bread is crisp.", minutes: 1 },
    ],
    tips: ["A dry pan works best. Too much butter makes the bread soft.", "Keep raw onion in a separate layer so the bread does not get wet."],
    optionalExtras: ["Cheese slice (use paneer)", "Tomato ketchup (use curd with salt)"],
  });
}

function draftWrap(basket: Basket): Draft | null {
  const base = basket.first("chapati", "bread");
  if (!base) return null;
  const filling = basket.first("paneer", "chicken", "egg", "chickpea", "cheese");
  const vegs = basket.mainVegetables().slice(0, 2);
  if (!filling && vegs.length === 0) return null;
  const items: DraftItem[] = [line(base, 2, base.canonical === "bread" ? "slice" : "piece")];
  if (filling) items.push(line(filling, filling.canonical === "egg" ? 2 : 150, filling.canonical === "egg" ? "piece" : "g"));
  for (const veg of vegs) items.push(line(veg, 1, "piece"));
  items.push(...spicesFrom(basket, ["chaat masala", "black pepper"]));
  items.push(basic("salt", "Salt", 0.25, "tsp"), basic("cooking oil", "Cooking oil", 1, "tbsp"));
  if (basket.has("yogurt")) items.push(line(basket.get("yogurt") as PantryItem, 4, "tbsp", true));

  const fillLabel = filling ? filling.label : niceJoin(vegs.map((veg) => veg.label));

  return finalize({
    id: `chef-wrap-${filling?.canonical ?? vegs.map((veg) => veg.canonical).join("-")}`,
    title: `${fillLabel} Wrap`,
    description: `A quick ${titleCase(fillLabel)} wrap in a warm roti or bread, with a fresh vegetable filling.`,
    image: "/images/recipes/aloo-paratha.jpg",
    cuisine: "Indian",
    mealTypes: ["lunch", "snacks"],
    prepMinutes: 8,
    cookMinutes: 7,
    difficulty: "easy",
    servings: 2,
    items,
    steps: [
      { text: "Warm the roti or bread on a dry pan for 30 seconds on each side.", minutes: 2 },
      { text: filling?.canonical === "chicken" ? "Cook the chicken with salt and spices until it reaches 74°C in the centre, about 8 minutes." : filling?.canonical === "egg" ? "Beat and cook the eggs fully into a flat omelette." : "Pan-fry the paneer or chickpeas with salt and spices for 4 minutes.", minutes: 8 },
      { text: "Slice the vegetables thinly and mix them with salt and chaat masala.", minutes: 2 },
      { text: "Place the filling in the centre, add curd or sauce, fold the sides and roll tightly.", minutes: 2 },
    ],
    tips: ["Keep the filling dry so the wrap does not tear.", "Wrap in foil or paper for a lunch box."],
    optionalExtras: ["Mint chutney (use curd with mint)", "Onion rings (skip)"],
  });
}

function titleCase(value: string): string {
  return value
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function draftBreadUpma(basket: Basket): Draft | null {
  const bread = basket.get("bread");
  if (!bread) return null;
  if (!basket.hasAny("onion", "tomato", "mustard seed")) return null;
  const items: DraftItem[] = [line(bread, 6, "slice")];
  for (const canonical of ["onion", "tomato"]) {
    const item = basket.get(canonical);
    if (item) items.push(line(item, 1, "piece"));
  }
  for (const canonical of ["green chilli", "curry leaf"]) {
    const item = basket.get(canonical);
    if (item) items.push(line(item, canonical === "green chilli" ? 2 : 1, canonical === "green chilli" ? "piece" : "sprig"));
  }
  items.push(...spicesFrom(basket, ["mustard seed", "turmeric"]));
  items.push(basic("salt", "Salt", 0.5, "tsp"), basic("cooking oil", "Cooking oil", 2, "tbsp"));

  return finalize({
    id: "chef-bread-upma",
    title: "Bread Upma",
    description: "Leftover bread turned into a spicy, soft upma with onion and tomato. A good way to use stale bread.",
    image: "/images/recipes/upma.jpg",
    cuisine: "Indian",
    mealTypes: ["breakfast", "snacks"],
    prepMinutes: 5,
    cookMinutes: 8,
    difficulty: "easy",
    servings: 2,
    items,
    steps: [
      { text: "Cut the bread into 2 cm cubes. Stale bread works best.", minutes: 3 },
      { text: "Heat the oil. Add mustard seeds, curry leaves and green chilli. Let the seeds pop.", minutes: 1 },
      { text: "Add onion and cook for 4 minutes. Add tomato, turmeric and salt and cook 3 more minutes.", minutes: 7 },
      { text: "Add the bread cubes and toss for 2 minutes until coated. Sprinkle 2 tablespoons of water, cover and cook 2 minutes.", minutes: 3 },
    ],
    tips: ["Do not add too much water, or the bread turns to paste."],
    optionalExtras: ["Lemon juice (use vinegar)", "Coriander leaves (skip)"],
  });
}

/* ------------------------------------ pasta ----------------------------------- */

function draftPasta(basket: Basket): Draft | null {
  const pasta = basket.get("pasta");
  if (!pasta) return null;
  const sauce = basket.first("tomato puree", "tomato", "cream", "cheese", "cheese");
  const vegs = basket.mainVegetables().slice(0, 2);
  if (!sauce && vegs.length === 0 && !basket.has("garlic") && !basket.has("olive oil")) return null;
  const items: DraftItem[] = [line(pasta, 200, "g"), basic("water", "Water", 1000, "ml")];
  if (sauce) items.push(line(sauce, sauce.canonical === "tomato" ? 3 : sauce.canonical === "tomato puree" ? 200 : 100, sauce.canonical === "tomato" ? "piece" : sauce.canonical === "tomato puree" ? "g" : "ml"));
  for (const veg of vegs) items.push(line(veg, 1, "piece"));
  for (const canonical of ["garlic", "onion", "olive oil"]) {
    const item = basket.get(canonical);
    if (item) items.push(line(item, canonical === "garlic" ? 3 : canonical === "olive oil" ? 2 : 1, canonical === "garlic" ? "clove" : canonical === "olive oil" ? "tbsp" : "piece"));
  }
  if (!basket.has("olive oil")) items.push(basic("cooking oil", "Cooking oil", 2, "tbsp"));
  items.push(basic("salt", "Salt", 1, "tsp"));
  items.push(...spicesFrom(basket, ["black pepper", "oregano", "red chilli powder"]));

  const sauceLabel = sauce ? (sauce.canonical === "cream" ? "Creamy" : "Tomato") : "Garlic";
  const vegLabel = vegs.length ? ` with ${niceJoin(vegs.map((veg) => veg.label)).toLowerCase()}` : "";

  return finalize({
    id: "chef-pasta",
    title: `${sauceLabel} Pasta${vegs.length ? ` with ${niceJoin(vegs.map((veg) => veg.label))}` : ""}`,
    description: `A simple ${sauceLabel.toLowerCase()} pasta${vegLabel}. Boil, sauce and toss in under 25 minutes.`,
    image: "/images/recipes/pasta-tomato.jpg",
    cuisine: "Italian",
    mealTypes: ["lunch", "dinner"],
    prepMinutes: 5,
    cookMinutes: 18,
    difficulty: "easy",
    servings: 2,
    items,
    steps: [
      { text: "Boil 1 litre of water with 1 teaspoon of salt. Add the pasta and cook for 9 to 11 minutes until al dente. Keep 100 ml of the cooking water.", minutes: 11 },
      { text: "Meanwhile, heat the oil in a wide pan. Add garlic and onion and cook on low heat for 2 minutes. Do not brown the garlic.", minutes: 3 },
      { text: "Add the tomato or cream and the vegetables. Cook for 8 minutes until the sauce thickens.", minutes: 8 },
      { text: "Add the drained pasta and a splash of the cooking water. Toss for 2 minutes so the sauce coats every piece.", minutes: 2 },
      { text: "Taste for salt, add pepper or oregano and serve hot.", minutes: 1 },
    ],
    tips: ["Salty pasta water seasons the dish from the inside.", "The starchy cooking water helps the sauce stick to the pasta."],
    optionalExtras: ["Cheese on top (use paneer)", "Oregano (use black pepper)"],
  });
}

function draftNoodles(basket: Basket): Draft | null {
  const noodles = basket.get("noodles");
  if (!noodles) return null;
  const protein = basket.first("egg", "chicken", "paneer", "tofu", "prawn");
  const vegs = basket.mainVegetables().slice(0, 3);
  if (!protein && vegs.length === 0) return null;
  const items: DraftItem[] = [line(noodles, 200, "g"), basic("water", "Water", 1000, "ml")];
  if (protein) items.push(line(protein, protein.canonical === "egg" ? 2 : 150, protein.canonical === "egg" ? "piece" : "g"));
  for (const veg of vegs) items.push(line(veg, 1, "piece"));
  if (basket.has("soy sauce")) items.push(line(basket.get("soy sauce") as PantryItem, 2, "tbsp"));
  if (basket.has("garlic")) items.push(line(basket.get("garlic") as PantryItem, 3, "clove"));
  if (basket.has("vinegar")) items.push(line(basket.get("vinegar") as PantryItem, 1, "tsp", true));
  items.push(basic("cooking oil", "Cooking oil", 2, "tbsp"), basic("salt", "Salt", 0.5, "tsp"));
  items.push(...spicesFrom(basket, ["black pepper", "red chilli powder"]));

  return finalize({
    id: "chef-noodles",
    title: protein ? `${protein.label} Hakka Noodles` : "Veg Hakka Noodles",
    description: `Stir-fried noodles with ${niceJoin([...(protein ? [protein.label] : []), ...vegs.map((veg) => veg.label)], 3).toLowerCase()}. Cooked on high heat for a smoky finish.`,
    image: "/images/recipes/veg-noodles.jpg",
    cuisine: "Chinese",
    mealTypes: ["lunch", "dinner", "snacks"],
    prepMinutes: 8,
    cookMinutes: 10,
    difficulty: "easy",
    servings: 2,
    items,
    steps: [
      { text: "Boil the noodles in salted water for 3 minutes, or as the packet says. Drain and rinse with cold water so they do not stick.", minutes: 4 },
      { text: "Slice all vegetables into thin strips. Keep them ready before you start the pan.", minutes: 4 },
      { text: "Heat the oil in a wok or wide pan on high heat. Add garlic and stir for 20 seconds.", minutes: 1 },
      { text: protein ? `Add the ${protein.label.toLowerCase()} and cook until done.${protein.canonical === "chicken" ? " Chicken must reach 74°C in the centre." : protein.canonical === "egg" ? " Scramble the egg fully." : ""}` : "Add the vegetables and stir-fry for 3 minutes. They should stay crisp.", minutes: 4 },
      { text: "Add the noodles, soy sauce, salt and pepper. Toss for 2 minutes on high heat.", minutes: 2 },
    ],
    tips: ["Cook noodles just before serving. They become sticky when they sit.", "Do not crowd the pan. Cook in two batches if your pan is small."],
    optionalExtras: ["Spring onion greens (use coriander)", "Vinegar (use lemon)"],
  });
}

function draftFriedRice(basket: Basket): Draft | null {
  const rice = basket.first("rice", "basmati rice");
  if (!rice) return null;
  const egg = basket.get("egg");
  const protein = basket.first("chicken", "prawn", "paneer", "tofu");
  const vegs = basket.mainVegetables().slice(0, 3);
  if (!egg && !protein && vegs.length === 0) return null;
  const items: DraftItem[] = [line(rice, 200, "g")];
  if (egg) items.push(line(egg, 2, "piece"));
  if (protein) items.push(line(protein, 150, "g"));
  for (const veg of vegs) items.push(line(veg, 1, "piece"));
  if (basket.has("soy sauce")) items.push(line(basket.get("soy sauce") as PantryItem, 2, "tbsp"));
  if (basket.has("garlic")) items.push(line(basket.get("garlic") as PantryItem, 3, "clove"));
  items.push(basic("cooking oil", "Cooking oil", 2, "tbsp"), basic("salt", "Salt", 0.5, "tsp"), basic("water", "Water", 400, "ml"));
  items.push(...spicesFrom(basket, ["black pepper", "red chilli powder"]));

  const label = egg ? "Egg Fried Rice" : protein ? `${protein.label} Fried Rice` : "Vegetable Fried Rice";

  return finalize({
    id: `chef-fried-rice-${egg ? "egg" : protein?.canonical ?? "veg"}`,
    title: label,
    description: `${label} made with cold cooked rice, quick vegetables and a hot pan. A good use for leftover rice.`,
    image: "/images/recipes/veg-fried-rice.jpg",
    cuisine: "Chinese",
    mealTypes: ["lunch", "dinner"],
    prepMinutes: 8,
    cookMinutes: 10,
    difficulty: "easy",
    servings: 2,
    items,
    steps: [
      { text: "Cook the rice in 400 ml water and spread it on a tray to cool. Cold rice fries better than hot rice.", minutes: 20 },
      { text: "Chop the vegetables small. Beat the eggs if using.", minutes: 4 },
      { text: "Heat 1 tablespoon of oil on high heat. Scramble the eggs and remove them.", minutes: 2 },
      { text: "Add the remaining oil, garlic and vegetables. Stir-fry for 3 minutes.", minutes: 3 },
      { text: protein ? `Add the ${protein.label.toLowerCase()} and cook until done.${protein.canonical === "chicken" ? " It must reach 74°C." : ""}` : "Add the rice and mix well, breaking up lumps.", minutes: 4 },
      { text: "Add soy sauce, salt and pepper. Return the egg, toss for 1 minute and serve.", minutes: 1 },
    ],
    tips: ["Use day-old rice for the best texture.", "Keep the heat high and move the food constantly."],
    optionalExtras: ["Spring onion (use coriander)", "Vinegar (use lemon)"],
  });
}

/* ---------------------------------- soups & salads ----------------------------- */

function draftSoup(basket: Basket): Draft | null {
  const vegs = basket.mainVegetables();
  if (vegs.length === 0) return null;
  const tomato = basket.get("tomato");
  const creamy = basket.has("cream") || basket.has("milk") || basket.has("butter");
  const items: DraftItem[] = [];
  for (const veg of vegs.slice(0, 3)) items.push(line(veg, 1, "piece"));
  if (basket.has("onion")) items.push(line(basket.get("onion") as PantryItem, 1, "piece"));
  if (basket.has("garlic")) items.push(line(basket.get("garlic") as PantryItem, 2, "clove"));
  if (basket.has("stock")) items.push(line(basket.get("stock") as PantryItem, 500, "ml"));
  items.push(basic("water", "Water", 500, "ml"), basic("salt", "Salt", 0.5, "tsp"), basic("cooking oil", "Cooking oil", 1, "tbsp"));
  items.push(...spicesFrom(basket, ["black pepper", "oregano"]));
  if (creamy) {
    const cream = basket.first("cream", "milk");
    if (cream) items.push(line(cream, 50, "ml", true));
  }

  const label = tomato ? "Tomato & Vegetable Soup" : `${niceJoin(vegs.map((veg) => veg.label))} Soup`;

  return finalize({
    id: `chef-soup-${vegs.map((veg) => veg.canonical).slice(0, 2).join("-")}`,
    title: label,
    description: `A smooth, warming ${label.toLowerCase()} made by simmering your vegetables and blending them.`,
    image: "/images/recipes/salad-bowl.jpg",
    cuisine: "Continental",
    mealTypes: ["dinner", "snacks"],
    prepMinutes: 8,
    cookMinutes: 20,
    difficulty: "easy",
    servings: 2,
    items,
    steps: [
      { text: "Chop all vegetables into similar-sized pieces so they cook evenly.", minutes: 6 },
      { text: "Heat the oil in a deep pot. Add onion and garlic and cook for 3 minutes.", minutes: 3 },
      { text: "Add the vegetables and cook for 5 minutes, stirring now and then.", minutes: 5 },
      { text: "Add water or stock and salt. Cover and simmer for 15 minutes until everything is soft.", minutes: 15 },
      { text: "Blend until smooth. Add pepper, taste for salt, and stir in cream or milk if you have it. Serve hot.", minutes: 3 },
    ],
    tips: ["Let the soup cool for 2 minutes before blending. Hot liquid can splash.", "Add a little hot water if the soup is too thick."],
    optionalExtras: ["Cream (use milk or butter)", "Bread croutons (toast any bread)"],
  });
}

function draftSalad(basket: Basket): Draft | null {
  const vegs = basket.mainVegetables();
  const fruits = basket.withRole("fruit").filter((item) => item.canonical !== "lemon");
  if (vegs.length === 0 && fruits.length === 0) return null;
  if (!basket.hasAny("lemon", "vinegar", "yogurt", "olive oil", "cooking oil")) return null;
  const items: DraftItem[] = [];
  for (const veg of vegs.slice(0, 3)) items.push(line(veg, 1, "piece"));
  for (const fruit of fruits.slice(0, 2)) items.push(line(fruit, 1, "piece"));
  const dressing = basket.first("lemon", "vinegar");
  if (dressing) items.push(line(dressing, dressing.canonical === "lemon" ? 1 : 2, dressing.canonical === "lemon" ? "piece" : "tsp"));
  const oil = basket.first("olive oil", "cooking oil");
  if (oil) items.push(line(oil, 1, "tbsp"));
  if (basket.has("yogurt")) items.push(line(basket.get("yogurt") as PantryItem, 100, "g", true));
  items.push(basic("salt", "Salt", 0.5, "tsp"));
  items.push(...spicesFrom(basket, ["black pepper", "chaat masala"]));
  if (basket.has("coriander")) items.push(line(basket.get("coriander") as PantryItem, 0.25, "bunch", true));

  const label = fruits.length && vegs.length ? "Mixed Garden Salad" : fruits.length ? "Fruit Salad" : `${niceJoin(vegs.map((veg) => veg.label))} Salad`;

  return finalize({
    id: `chef-salad-${[...vegs, ...fruits].map((item) => item.canonical).slice(0, 2).join("-")}`,
    title: label,
    description: `A fresh ${label.toLowerCase()} with a simple lemon dressing. No cooking needed.`,
    image: "/images/recipes/salad-bowl.jpg",
    cuisine: "Continental",
    mealTypes: ["lunch", "snacks"],
    prepMinutes: 10,
    cookMinutes: 0,
    difficulty: "easy",
    servings: 2,
    items,
    steps: [
      { text: "Wash all vegetables and fruit well. Cut them into bite-sized pieces.", minutes: 8 },
      { text: "Whisk the lemon juice or vinegar with the oil, salt and pepper in a small bowl.", minutes: 2 },
      { text: "Toss everything together just before serving so the salad stays crisp.", minutes: 1 },
    ],
    tips: ["Add salt at the last moment. Salt draws water out of vegetables.", "Keep the salad cold until serving."],
    optionalExtras: ["Roasted peanuts (use cashews)", "Mint leaves (use coriander)"],
  });
}

function draftRaita(basket: Basket): Draft | null {
  const yogurt = basket.get("yogurt");
  if (!yogurt) return null;
  const veg = basket.mainVegetables()[0] ?? null;
  const fruit = basket.withRole("fruit").find((item) => item.canonical !== "lemon") ?? null;
  const add = veg ?? fruit;
  if (!add) return null;
  const items: DraftItem[] = [line(yogurt, 200, "g"), line(add, 1, "piece")];
  items.push(basic("salt", "Salt", 0.25, "tsp"));
  items.push(...spicesFrom(basket, ["cumin seed", "black pepper", "chaat masala"]));
  if (basket.has("coriander")) items.push(line(basket.get("coriander") as PantryItem, 0.25, "bunch", true));

  return finalize({
    id: `chef-raita-${add.canonical}`,
    title: `${add.label} Raita`,
    description: `Cool ${add.label.toLowerCase()} raita with curd. A fresh side dish for any spicy meal.`,
    image: "/images/recipes/salad-bowl.jpg",
    cuisine: "Indian",
    mealTypes: ["lunch", "dinner", "snacks"],
    prepMinutes: 8,
    cookMinutes: 0,
    difficulty: "easy",
    servings: 2,
    items,
    steps: [
      { text: "Whisk the curd with salt until smooth. Add 2 tablespoons of water if it is too thick.", minutes: 2 },
      { text: `Grate or finely chop the ${add.label.toLowerCase()} and squeeze out extra water.`, minutes: 5 },
      { text: "Mix it into the curd. Add roasted cumin or chaat masala and coriander. Chill for 10 minutes before serving.", minutes: 3 },
    ],
    tips: ["Use fresh curd. Sour curd changes the taste.", "Grate cucumber and squeeze it dry so the raita does not become watery."],
    optionalExtras: ["Mint leaves (use coriander)", "Pomegranate (skip)"],
  });
}

/* --------------------------------- sweets & drinks ----------------------------- */

function draftKheer(basket: Basket): Draft | null {
  const base = basket.first("rice", "vermicelli", "semolina", "oats");
  const milk = basket.first("milk", "condensed milk");
  const sweet = basket.first("sugar", "jaggery", "honey");
  if (!base || !milk || !sweet) return null;
  if (base.canonical === "semolina") {
    return finalize({
      id: "chef-rava-kesari",
      title: "Rava Kesari",
      description: "Sweet semolina halwa with ghee and sugar. A quick Indian dessert for festivals or a treat.",
      image: "/images/recipes/dessert-halwa.jpg",
      cuisine: "South Indian",
      mealTypes: ["desserts", "snacks"],
      prepMinutes: 5,
      cookMinutes: 15,
      difficulty: "easy",
      servings: 3,
      items: [
        line(base, 100, "g"),
        line(sweet, 100, "g"),
        basic("water", "Water", 300, "ml"),
        basic("cooking oil", "Cooking oil", 2, "tbsp"),
        ...spicesFrom(basket, ["cardamom"]),
        ...(basket.has("ghee") ? [line(basket.get("ghee") as PantryItem, 2, "tbsp")] : []),
        ...(basket.has("cashew") ? [line(basket.get("cashew") as PantryItem, 20, "g", true)] : []),
      ],
      steps: [
        { text: "Heat 1 tablespoon of ghee or oil in a pan. Fry cashews if you have them and set them aside.", minutes: 2 },
        { text: "Roast the semolina in the same pan on low heat for 4 minutes until it smells nutty.", minutes: 4 },
        { text: "Boil 300 ml water with the sugar and cardamom in another pan.", minutes: 3 },
        { text: "Pour the hot syrup into the semolina slowly and stir fast to avoid lumps. Cover and cook 3 minutes.", minutes: 3 },
        { text: "Add the remaining ghee, mix and serve warm, topped with the cashews.", minutes: 1 },
      ],
      tips: ["Use hot syrup. Cold water makes lumps.", "Stir constantly once the water goes in."],
      optionalExtras: ["Cashews (use almonds)", "Saffron (use a pinch of turmeric)"],
    });
  }

  const title = base.canonical === "vermicelli" ? "Semiya Payasam" : base.canonical === "oats" ? "Oats Kheer" : "Rice Kheer";
  const items: DraftItem[] = [line(base, base.canonical === "rice" ? 60 : 100, "g"), line(milk, 700, "ml"), line(sweet, 60, "g"), basic("water", "Water", 200, "ml")];
  if (basket.has("cardamom")) items.push(line(basket.get("cardamom") as PantryItem, 3, "piece", true));
  if (basket.has("cashew")) items.push(line(basket.get("cashew") as PantryItem, 20, "g", true));
  if (basket.has("almond")) items.push(line(basket.get("almond") as PantryItem, 15, "g", true));

  return finalize({
    id: `chef-kheer-${base.canonical}`,
    title,
    description: `${title} made by simmering ${base.label.toLowerCase()} in milk until thick and sweet. Serve warm or chilled.`,
    image: "/images/recipes/kheer.jpg",
    cuisine: "Indian",
    mealTypes: ["desserts"],
    prepMinutes: 5,
    cookMinutes: 35,
    difficulty: "easy",
    servings: 3,
    items,
    steps: [
      { text: "Rinse the rice or vermicelli. Soak rice for 15 minutes if you have time.", minutes: 15 },
      { text: "Bring the milk to a boil in a heavy pan on medium heat. Stir so it does not stick.", minutes: 5 },
      { text: `Add the ${base.label.toLowerCase()} and 200 ml water. Simmer on low heat for 25 minutes, stirring every few minutes.`, minutes: 25 },
      { text: "Add the sugar or jaggery and cook 5 more minutes until the kheer thickens. Add cardamom.", minutes: 5 },
      { text: "Garnish with chopped nuts and serve warm, or chill for 2 hours.", minutes: 1 },
    ],
    tips: ["Keep the heat low after the milk boils. High heat scorches the milk.", "The kheer thickens as it cools. Add a little milk before serving if needed."],
    optionalExtras: ["Cardamom (use cinnamon)", "Cashews (use almonds)"],
  });
}

function draftSmoothie(basket: Basket): Draft | null {
  const fruits = basket.withRole("fruit").filter((item) => item.canonical !== "lemon");
  if (fruits.length === 0) return null;
  const dairy = basket.first("milk", "yogurt", "cream");
  if (!dairy) return null;
  const fruit = fruits[0];
  const items: DraftItem[] = [line(fruit, 2, "piece"), line(dairy, dairy.canonical === "yogurt" ? 150 : 250, dairy.canonical === "yogurt" ? "g" : "ml")];
  if (basket.has("oats")) items.push(line(basket.get("oats") as PantryItem, 40, "g"));
  if (basket.has("honey")) items.push(line(basket.get("honey") as PantryItem, 1, "tbsp"));
  if (basket.has("sugar")) items.push(line(basket.get("sugar") as PantryItem, 1, "tsp", true));
  if (basket.has("chocolate")) items.push(line(basket.get("chocolate") as PantryItem, 20, "g", true));
  items.push(basic("water", "Water", 100, "ml"));

  const title = basket.has("chocolate")
    ? "Chocolate Banana Smoothie"
    : basket.has("oats")
      ? `${fruit.label} Oats Smoothie`
      : fruit.canonical === "banana"
        ? "Banana Milkshake"
        : `${fruit.label} Smoothie`;

  return finalize({
    id: `chef-smoothie-${fruit.canonical}`,
    title,
    description: `A thick ${title.toLowerCase()} blended from ${fruit.label.toLowerCase()}, ${dairy.label.toLowerCase()}${basket.has("oats") ? " and oats" : ""}. Breakfast in five minutes.`,
    image: "/images/recipes/smoothie.jpg",
    cuisine: "Continental",
    mealTypes: ["breakfast", "snacks"],
    prepMinutes: 5,
    cookMinutes: 0,
    difficulty: "easy",
    servings: 2,
    items,
    steps: [
      { text: "Peel and slice the fruit. Cut banana into thick rounds.", minutes: 3 },
      { text: "Put the fruit, milk or curd, oats and 100 ml cold water in a blender.", minutes: 1 },
      { text: "Blend for 45 to 60 seconds until smooth. Add honey or sugar and blend 5 more seconds.", minutes: 1 },
      { text: "Pour into glasses and serve cold. Add ice if you like a thinner drink.", minutes: 1 },
    ],
    tips: ["Use a ripe banana for natural sweetness.", "Drink it fresh. The texture changes after 30 minutes."],
    optionalExtras: ["Chia seeds or almonds (use peanuts)", "Honey (use sugar)"],
  });
}

function draftChocolateDessert(basket: Basket): Draft | null {
  const chocolate = basket.first("chocolate", "cocoa powder");
  if (!chocolate) return null;
  const flour = basket.first("maida", "wheat flour");
  const milk = basket.get("milk");
  const butter = basket.first("butter", "cooking oil");
  const sugar = basket.get("sugar");

  if (flour && sugar && (milk || butter)) {
    const items: DraftItem[] = [
      line(flour, 4, "tbsp"),
      line(chocolate, 2, "tbsp"),
      line(sugar, 2, "tbsp"),
      basic("baking soda", "Baking soda", 0.25, "tsp"),
    ];
    if (milk) items.push(line(milk, 4, "tbsp"));
    if (butter) items.push(line(butter, 2, "tbsp"));
    items.push(basic("water", "Water", 2, "tbsp"));

    return finalize({
      id: "chef-chocolate-mug-cake",
      title: "Chocolate Mug Cake",
      description: "A single-serving chocolate cake cooked in a mug in the microwave. Ready in five minutes and no oven needed.",
      image: "/images/recipes/dessert-halwa.jpg",
      cuisine: "Continental",
      mealTypes: ["desserts", "snacks"],
      prepMinutes: 4,
      cookMinutes: 2,
      difficulty: "easy",
      servings: 1,
      items,
      steps: [
        { text: "Mix the flour, cocoa or grated chocolate, sugar and baking soda in a large mug.", minutes: 2 },
        { text: "Add the milk, melted butter or oil and 2 tablespoons of water. Stir until there are no dry lumps.", minutes: 2 },
        { text: "Microwave on high for 60 to 90 seconds. Stop when the top looks set but still moist.", minutes: 2 },
        { text: "Rest for 1 minute before eating. The centre must be hot, not wet with raw batter.", minutes: 1 },
      ],
      tips: ["Do not overcook. Ten extra seconds makes the cake rubbery.", "Use a mug that is at least half empty so the cake can rise."],
      optionalExtras: ["Vanilla essence (skip it)", "Chocolate chips on top (use grated chocolate)"],
    });
  }

  if (milk && sugar) {
    const items: DraftItem[] = [line(chocolate, 30, "g"), line(milk, 300, "ml"), line(sugar, 1, "tbsp"), basic("water", "Water", 30, "ml")];
    return finalize({
      id: "chef-hot-chocolate",
      title: "Hot Chocolate",
      description: "Warm, thick hot chocolate from milk and chocolate. A two-minute treat on a cold evening.",
      image: "/images/recipes/dessert-halwa.jpg",
      cuisine: "Continental",
      mealTypes: ["desserts", "snacks"],
      prepMinutes: 2,
      cookMinutes: 5,
      difficulty: "easy",
      servings: 2,
      items,
      steps: [
        { text: "Heat the milk in a small pan on medium heat until small bubbles appear at the edge. Do not boil it hard.", minutes: 4 },
        { text: "Add the chopped chocolate or cocoa and sugar. Whisk for 1 minute until smooth.", minutes: 2 },
        { text: "Pour into mugs and serve hot.", minutes: 1 },
      ],
      tips: ["Low heat keeps the milk from splitting.", "Add a pinch of salt to bring out the chocolate flavour."],
      optionalExtras: ["Cinnamon (skip)", "Whipped cream (use milk)"],
    });
  }

  return null;
}

/* ---------------------------------- grill & sides ------------------------------- */

function draftGrill(basket: Basket): Draft | null {
  const protein = basket.first("fish", "prawn", "chicken", "mutton", "tuna", "paneer", "tofu");
  if (!protein) return null;
  if (!basket.hasAny("lemon", "yogurt", "red chilli powder", "turmeric", "black pepper", "garam masala")) return null;
  const items: DraftItem[] = [line(protein, 300, "g")];
  const marinade = basket.first("yogurt", "lemon");
  if (marinade) items.push(line(marinade, marinade.canonical === "lemon" ? 1 : 100, marinade.canonical === "lemon" ? "piece" : "g"));
  items.push(...spicesFrom(basket, ["turmeric", "red chilli powder", "garam masala", "black pepper"]));
  if (basket.has("garlic")) items.push(line(basket.get("garlic") as PantryItem, 3, "clove"));
  items.push(basic("salt", "Salt", 0.75, "tsp"), basic("cooking oil", "Cooking oil", 2, "tbsp"));

  const label = protein.canonical === "paneer" || protein.canonical === "tofu" ? `${protein.label} Tikka` : `Pan-fried ${protein.label}`;

  return finalize({
    id: `chef-grill-${protein.canonical}`,
    title: label,
    description: `A quick ${label.toLowerCase()} with a yoghurt or lemon marinade. Serve with rice, roti or a salad.`,
    image: protein.canonical === "fish" || protein.canonical === "prawn" || protein.canonical === "tuna" ? "/images/recipes/fish-curry.jpg" : "/images/recipes/chicken-curry.jpg",
    cuisine: "Indian",
    mealTypes: ["lunch", "dinner", "snacks"],
    prepMinutes: 15,
    cookMinutes: 12,
    difficulty: "easy",
    servings: 2,
    items,
    steps: [
      { text: "Mix the curd or lemon with the spices, garlic and salt. Add the pieces and coat well. Rest for 15 minutes.", minutes: 15 },
      { text: "Heat a heavy pan or grill on medium-high heat. Brush with oil.", minutes: 2 },
      { text: `Cook the ${protein.label.toLowerCase()} for 4 to 6 minutes per side.${protein.canonical === "chicken" ? " Chicken must reach 74°C in the centre." : protein.canonical === "fish" || protein.canonical === "tuna" ? " Fish is ready when it flakes easily and is opaque in the centre." : protein.canonical === "prawn" ? " Prawns turn pink and firm. Do not overcook them." : ""}`, minutes: 10 },
      { text: "Rest for 2 minutes, squeeze lemon on top and serve.", minutes: 2 },
    ],
    tips: [
      "Do not move the pieces while they sear. A good crust needs contact with the pan.",
      "Food safety: chicken 74°C, fish 63°C or until it flakes, prawns until pink and firm.",
    ],
    optionalExtras: ["Mint chutney (use curd with coriander)", "Onion rings (skip)"],
  });
}

function draftChutney(basket: Basket): Draft | null {
  const base = basket.first("peanut", "coconut", "mint", "coriander", "tomato");
  if (!base) return null;
  if (!basket.hasAny("green chilli", "garlic", "tamarind", "lemon", "onion")) return null;
  const items: DraftItem[] = [line(base, base.canonical === "peanut" ? 100 : base.canonical === "coconut" ? 100 : 1, base.canonical === "peanut" || base.canonical === "coconut" ? "g" : base.canonical === "tomato" ? "piece" : "bunch")];
  for (const canonical of ["green chilli", "garlic", "onion", "tamarind", "lemon"]) {
    const item = basket.get(canonical);
    if (!item) continue;
    items.push(line(item, canonical === "green chilli" ? 2 : canonical === "tamarind" ? 1 : canonical === "lemon" ? 1 : 2, canonical === "tamarind" || canonical === "lemon" ? "tsp" : canonical === "green chilli" ? "piece" : "piece"));
  }
  items.push(basic("salt", "Salt", 0.5, "tsp"), basic("cooking oil", "Cooking oil", 1, "tsp"), basic("water", "Water", 50, "ml"));
  if (basket.has("mustard seed")) items.push(line(basket.get("mustard seed") as PantryItem, 1, "tsp", true));

  const label = base.canonical === "peanut" ? "Peanut Chutney" : base.canonical === "coconut" ? "Coconut Chutney" : `${base.label} Chutney`;

  return finalize({
    id: `chef-chutney-${base.canonical}`,
    title: label,
    description: `${label} ground fresh in a blender. A sharp side for idli, dosa, roti or rice.`,
    image: "/images/recipes/sprout-chaat.jpg",
    cuisine: "South Indian",
    mealTypes: ["breakfast", "snacks"],
    prepMinutes: 8,
    cookMinutes: 3,
    difficulty: "easy",
    servings: 4,
    items,
    steps: [
      { text: base.canonical === "peanut" ? "Dry roast the peanuts on low heat for 4 minutes until they smell nutty. Rub off the skins if you like." : base.canonical === "coconut" ? "Grate the fresh coconut." : "Wash the leaves well and chop roughly.", minutes: 5 },
      { text: "Put the base, chilli, garlic and tamarind or lemon in a blender with salt and 50 ml water.", minutes: 2 },
      { text: "Grind to a thick paste. Add water one spoon at a time until you get the texture you want.", minutes: 2 },
      { text: "Heat the oil, add mustard seeds if using, and pour over the chutney. Serve fresh.", minutes: 2 },
    ],
    tips: ["Taste before adding more chilli. The heat grows after grinding.", "Keep it in the fridge for up to 3 days."],
    optionalExtras: ["Curry leaves (use coriander)", "Mustard seeds (skip the tempering)"],
  });
}

function draftPancake(basket: Basket): Draft | null {
  const flour = basket.first("maida", "wheat flour");
  const milk = basket.get("milk");
  const egg = basket.get("egg");
  if (!flour || !milk || !egg) return null;
  const items: DraftItem[] = [line(flour, 150, "g"), line(milk, 200, "ml"), line(egg, 1, "piece")];
  if (basket.has("sugar")) items.push(line(basket.get("sugar") as PantryItem, 1, "tbsp"));
  if (basket.has("baking powder")) items.push(line(basket.get("baking powder") as PantryItem, 1, "tsp"));
  if (basket.has("butter")) items.push(line(basket.get("butter") as PantryItem, 1, "tbsp"));
  else items.push(basic("cooking oil", "Cooking oil", 1, "tbsp"));
  items.push(basic("salt", "Salt", 0.25, "tsp"), basic("water", "Water", 30, "ml"));

  return finalize({
    id: "chef-pancake",
    title: "Simple Pancakes",
    description: "Soft pancakes from flour, milk and egg. Serve with fruit, honey or jam.",
    image: "/images/recipes/dessert-halwa.jpg",
    cuisine: "Continental",
    mealTypes: ["breakfast", "desserts"],
    prepMinutes: 10,
    cookMinutes: 10,
    difficulty: "easy",
    servings: 2,
    items,
    steps: [
      { text: "Whisk the flour, sugar, baking powder and salt in a bowl.", minutes: 2 },
      { text: "Beat in the egg, then the milk, until the batter is smooth and thick. Rest it for 10 minutes.", minutes: 10 },
      { text: "Heat a non-stick pan on medium heat and brush it with butter or oil.", minutes: 1 },
      { text: "Pour a small ladle of batter. Cook for 2 minutes until bubbles form, then flip and cook 1 more minute.", minutes: 9 },
      { text: "Serve warm with fruit, honey or jam. The centre must be fully set.", minutes: 1 },
    ],
    tips: ["Medium heat, not high, so the pancake cooks through without burning.", "Resting the batter gives softer pancakes."],
    optionalExtras: ["Banana slices (use any fruit)", "Honey (use sugar)"],
  });
}

/* ------------------------------------ chilla ---------------------------------- */

function draftChilla(basket: Basket): Draft | null {
  const gramFlour = basket.get("gram flour");
  if (!gramFlour) return null;
  const veg = basket.mainVegetables()[0] ?? basket.get("onion");
  if (!veg) return null;
  const items: DraftItem[] = [line(gramFlour, 150, "g"), line(veg, 1, "piece"), basic("water", "Water", 200, "ml")];
  for (const canonical of ["onion", "green chilli", "coriander"]) {
    const item = basket.get(canonical);
    if (!item) continue;
    items.push(line(item, canonical === "coriander" ? 0.25 : canonical === "green chilli" ? 2 : 1, canonical === "coriander" ? "bunch" : "piece"));
  }
  items.push(basic("salt", "Salt", 0.5, "tsp"), basic("cooking oil", "Cooking oil", 2, "tsp"));
  items.push(...spicesFrom(basket, ["turmeric", "red chilli powder"]));

  return finalize({
    id: "chef-chilla",
    title: `${veg.label} Chilla`,
    description: `A savoury gram-flour pancake with grated ${veg.label.toLowerCase()}. High in protein and cooked in minutes.`,
    image: "/images/recipes/besan-chilla.jpg",
    cuisine: "North Indian",
    mealTypes: ["breakfast", "snacks"],
    prepMinutes: 8,
    cookMinutes: 8,
    difficulty: "easy",
    servings: 2,
    items,
    steps: [
      { text: "Mix the gram flour, salt, spices and 200 ml water into a smooth, pourable batter. Rest for 10 minutes.", minutes: 10 },
      { text: `Grate or finely chop the ${veg.label.toLowerCase()} and add it to the batter with coriander.`, minutes: 4 },
      { text: "Heat a non-stick pan on medium heat and spread a little oil.", minutes: 1 },
      { text: "Pour a ladle of batter and spread it thin. Cook 2 to 3 minutes, flip and cook 2 minutes more.", minutes: 6 },
      { text: "Serve hot with curd, chutney or ketchup.", minutes: 1 },
    ],
    tips: ["A thin batter gives crisp edges. A thick batter gives a soft chilla.", "Let the batter rest so the flour hydrates fully."],
    optionalExtras: ["Curd on the side (use ketchup)", "Mint chutney (use coriander)"],
  });
}

function draftToast(basket: Basket): Draft | null {
  const bread = basket.get("bread");
  if (!bread) return null;
  const fat = basket.first("butter", "ghee");
  if (!fat) return null;
  const items: DraftItem[] = [line(bread, 4, "slice"), line(fat, 2, "tbsp")];
  if (basket.has("sugar")) items.push(line(basket.get("sugar") as PantryItem, 1, "tsp"));
  if (basket.has("cinnamon")) items.push(line(basket.get("cinnamon") as PantryItem, 0.25, "tsp", true));
  if (basket.has("jam")) items.push(line(basket.get("jam") as PantryItem, 2, "tbsp", true));

  const title = basket.has("sugar") ? "Cinnamon Sugar Toast" : "Buttered Toast";

  return finalize({
    id: "chef-buttered-toast",
    title,
    description: "Hot toast with melted butter and a light sprinkle of sugar or jam. A two-minute snack.",
    image: "/images/recipes/toast.jpg",
    cuisine: "Continental",
    mealTypes: ["breakfast", "snacks"],
    prepMinutes: 2,
    cookMinutes: 3,
    difficulty: "easy",
    servings: 2,
    items,
    steps: [
      { text: "Toast the bread slices until golden and crisp.", minutes: 3 },
      { text: "Spread the butter or ghee while the toast is hot so it melts.", minutes: 1 },
      { text: "Sprinkle sugar and cinnamon, or add jam, and serve at once.", minutes: 1 },
    ],
    tips: ["Toast on medium heat so the middle dries out instead of burning."],
    optionalExtras: ["Jam (use honey)", "Cinnamon (skip it)"],
  });
}

function draftPorridge(basket: Basket): Draft | null {
  if (basket.hasAny("sugar", "jaggery", "honey")) return null;
  const base = basket.first("oats", "rice", "semolina");
  const milk = basket.get("milk");
  if (!base || !milk) return null;
  const items: DraftItem[] = [line(base, base.canonical === "rice" ? 60 : 80, "g"), line(milk, 500, "ml"), basic("water", "Water", 200, "ml"), basic("salt", "Salt", 0.1, "tsp")];

  return finalize({
    id: `chef-porridge-${base.canonical}`,
    title: `${base.label} Porridge`,
    description: `Soft ${base.label.toLowerCase()} cooked in milk. A gentle breakfast. Add fruit or honey if you have it.`,
    image: "/images/recipes/kheer.jpg",
    cuisine: "Continental",
    mealTypes: ["breakfast"],
    prepMinutes: 3,
    cookMinutes: base.canonical === "oats" ? 8 : 25,
    difficulty: "easy",
    servings: 2,
    items,
    steps: [
      { text: "Put the milk and 200 ml water in a heavy pan and bring it to a gentle simmer.", minutes: 5 },
      { text: `Add the ${base.label.toLowerCase()} and a small pinch of salt. Stir once.`, minutes: 1 },
      { text: base.canonical === "oats" ? "Cook on low heat for 8 minutes, stirring now and then, until soft and creamy." : "Cook on low heat for 25 minutes, stirring often, until the grains are soft.", minutes: base.canonical === "oats" ? 8 : 25 },
      { text: "Take it off the heat. Add hot milk if it is too thick. Serve warm.", minutes: 1 },
    ],
    tips: ["Stir the base of the pan so the milk does not scorch.", "For a sweet version, add a spoon of sugar or honey at the end."],
    optionalExtras: ["Banana slices (use any fruit)", "Honey (use sugar)"],
  });
}

/* ------------------------------------ main ------------------------------------ */

export function buildDrafts(items: PantryItem[]): Draft[] {
  const basket = new Basket(items);
  const builders = [
    draftCurry,
    draftPulao,
    draftKhichdi,
    draftCurdRice,
    draftLemonRice,
    draftTomatoRice,
    draftEggToast,
    draftFrenchToast,
    draftOmelette,
    draftPoha,
    draftUpma,
    draftSandwich,
    draftWrap,
    draftBreadUpma,
    draftPasta,
    draftNoodles,
    draftFriedRice,
    draftSoup,
    draftSalad,
    draftRaita,
    draftKheer,
    draftSmoothie,
    draftChocolateDessert,
    draftGrill,
    draftChutney,
    draftPancake,
    draftChilla,
    draftToast,
    draftPorridge,
  ];

  const drafts: Draft[] = [];
  const seen = new Set<string>();
  for (const builder of builders) {
    let draft: Draft | null = null;
    try {
      draft = builder(basket);
    } catch {
      draft = null;
    }
    if (!draft) continue;
    const key = draft.title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    drafts.push(draft);
  }
  return drafts;
}
