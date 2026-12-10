/**
 * Chef Mode quality checks.
 *
 * Runs real ingredient combinations through the recommendation engine and
 * checks the result rules. It prints measured numbers only. Nothing here is
 * hard-coded to pass: a failure is printed as a failure.
 *
 * Run with: bun scripts/qa-recommend.ts
 */
import { randomUUID } from "node:crypto";

type Combo = { text: string; category: string; expect?: (titles: string[], used: string[][]) => boolean; expectLabel?: string };

const single = [
  "rice",
  "tomato",
  "onion",
  "potato",
  "egg",
  "milk",
  "banana",
  "chicken",
  "paneer",
  "spinach",
  "chocolate",
  "bread",
  "curd",
  "oats",
  "capsicum",
  "lemon",
  "carrot",
  "mushroom",
  "fish",
  "toor dal",
];

const pairs = [
  "rice, tomato",
  "rice, egg",
  "rice, milk",
  "rice, dal",
  "bread, egg",
  "bread, butter",
  "bread, paneer",
  "milk, banana",
  "milk, oats",
  "potato, onion",
  "tomato, onion",
  "paneer, onion",
  "chicken, onion",
  "spinach, paneer",
  "curd, cucumber",
  "pasta, tomato",
  "noodles, capsicum",
  "fish, lemon",
  "chickpeas, onion",
  "sugar, milk",
];

const triples = [
  "rice, milk, sugar",
  "potato, onion, tomato",
  "egg, bread, butter",
  "banana, milk, oats",
  "chicken, rice, onion",
  "paneer, capsicum, onion",
  "rice, tomato, onion",
  "rice, curd, salt",
  "wheat flour, potato, ghee",
  "gram flour, onion, coriander",
  "semolina, onion, carrot",
  "poha, onion, lemon",
  "oats, milk, banana",
  "pasta, tomato, cheese",
  "noodles, carrot, soy sauce",
  "chicken, curd, garlic",
  "fish, turmeric, lemon",
  "egg, onion, tomato",
  "chocolate, milk, sugar",
  "bread, cheese, tomato",
];

const medium = [
  "rice, chicken, onion, tomato, ginger, garlic, turmeric",
  "rice, carrot, green peas, onion, ghee, cumin seed",
  "paneer, capsicum, onion, tomato, cream, garam masala",
  "potato, cauliflower, onion, ginger, turmeric, coriander",
  "wheat flour, potato, onion, green chilli, coriander",
  "semolina, onion, carrot, green peas, mustard seed, lemon",
  "poha, onion, potato, peanut, lemon, turmeric",
  "pasta, tomato, garlic, olive oil, cheese, oregano",
  "noodles, capsicum, carrot, cabbage, soy sauce, garlic",
  "egg, bread, milk, butter, sugar, cinnamon",
  "chicken, yogurt, garlic, ginger, red chilli powder, garam masala",
  "fish, tamarind, curry leaf, mustard seed, red chilli powder",
  "chickpeas, onion, tomato, chole masala, ginger, coriander",
  "kidney beans, onion, tomato, garlic, garam masala, rice",
  "toor dal, tomato, onion, sambar powder, curry leaf, mustard seed",
  "oats, milk, banana, honey, almond, cinnamon",
  "spinach, paneer, onion, tomato, garlic, cream",
  "rice, moong dal, carrot, green peas, ghee, cumin seed",
  "bread, paneer, capsicum, tomato, ketchup, butter",
  "banana, curd, oats, honey, strawberry, milk",
];

const large = [
  "rice, chicken, onion, tomato, ginger, garlic, turmeric, red chilli powder, coriander powder, garam masala, yogurt, coriander, mint, bay leaf, cardamom, cinnamon, salt, cooking oil",
  "wheat flour, potato, onion, tomato, green chilli, coriander, cumin seed, turmeric, ghee, curd, ginger, garlic, carrot, green peas, salt, cooking oil, water",
  "rice, toor dal, moong dal, onion, tomato, carrot, green peas, drumstick, tamarind, sambar powder, curry leaf, mustard seed, turmeric, coriander, ghee, salt, water",
  "paneer, capsicum, onion, tomato, cream, butter, garam masala, turmeric, red chilli powder, ginger, garlic, coriander, cumin seed, salt, cooking oil, water",
  "bread, egg, milk, butter, sugar, banana, chocolate, cocoa powder, oats, honey, cinnamon, vanilla essence, salt, cooking oil, water, strawberry, almond",
];

const unusual = [
  "chocolate, fish",
  "banana, garlic",
  "paneer, strawberry",
  "curd, chocolate",
  "milk, lemon",
  "pasta, banana",
  "egg, mango",
  "rice, chocolate",
  "chicken, banana",
  "bread, garlic",
  "chocolate, onion",
  "watermelon, paneer",
  "avocado, rice",
  "tuna, curd",
  "jam, fish",
];

const misspelled = [
  "panner, onon, tomatoe",
  "chikken, rice, garlik",
  "potatoe, onion, tomoto",
  "bananna, milk, oat",
  "spanich, paneer",
  "capsicm, onion",
  "chocolat, milk",
  "bred, egg, buter",
  "yogrt, cucmber",
  "cabage, carot, potato",
];

const regional = [
  "pyaaz, tamatar, aloo",
  "doodh, chawal, cheeni",
  "anda, atta, makkhan",
  "besan, palak, pyaz",
  "haldi, jeera, dhania powder",
  "ullipaya, bangaladumpa, tomato",
  "biyyam, paalu, panchadara",
  "guddu, bread, venna",
  "kothimeera, mirchi, pasupu",
  "senagapindi, onion, curry leaves",
];

const quantities = [
  "2 kg rice, 500g chicken, 1 litre milk",
  "3 onions, 4 tomatoes, 2 potatoes",
  "200 g paneer, 1 capsicum, 2 tbsp butter",
  "half kg potato, quarter kg onion, 500 ml curd",
  "1 dozen eggs, 400g bread, 100g butter",
  "2 cups rice, 1 cup toor dal, 1 tsp turmeric",
  "1 bunch spinach, 200g paneer, 2 green chilli",
  "500ml milk, 2 bananas, 50g oats",
];

const repeated = [
  "onion, onion, onions",
  "rice, rice, rice, tomato",
  "paneer, Paneer, PANEER",
  "milk, doodh, milk",
  "potato, aloo, potato, aloo",
];

function buildCombos(): Combo[] {
  const combos: Combo[] = [];
  for (const text of single) combos.push({ text, category: "single" });
  for (const text of pairs) combos.push({ text, category: "two" });
  for (const text of triples) combos.push({ text, category: "three" });
  for (const text of medium) combos.push({ text, category: "5-10" });
  for (const text of large) combos.push({ text, category: "15-20" });
  for (const text of unusual) combos.push({ text, category: "unusual" });
  for (const text of misspelled) combos.push({ text, category: "misspelled" });
  for (const text of regional) combos.push({ text, category: "regional" });
  for (const text of quantities) combos.push({ text, category: "quantities" });
  for (const text of repeated) combos.push({ text, category: "repeated" });

  // Deterministic random combinations.
  const pool = [
    "rice",
    "milk",
    "banana",
    "egg",
    "bread",
    "paneer",
    "potato",
    "onion",
    "tomato",
    "chicken",
    "oats",
    "chocolate",
    "curd",
    "carrot",
    "pasta",
    "spinach",
    "lemon",
    "coconut",
    "peanut",
    "semolina",
  ];
  for (let seed = 0; seed < 12; seed += 1) {
    const picked = new Set<string>();
    for (let step = 0; step < 4; step += 1) {
      picked.add(pool[(seed * 7 + step * 3) % pool.length]);
    }
    combos.push({ text: [...picked].join(", "), category: "random" });
  }

  combos.push({
    text: "rice, milk, sugar",
    category: "requirement",
    expect: (titles) => titles.some((title) => /kheer|payasam|kesari/i.test(title)),
    expectLabel: "rice pudding dish",
  });
  combos.push({
    text: "potato, onion, tomato",
    category: "requirement",
    expect: (titles) => titles.some((title) => /aloo|potato|curry/i.test(title)),
    expectLabel: "potato curry",
  });
  combos.push({
    text: "egg, bread, butter",
    category: "requirement",
    expect: (titles) => titles.some((title) => /toast|sandwich|egg/i.test(title)),
    expectLabel: "egg toast",
  });
  combos.push({
    text: "banana, milk, oats",
    category: "requirement",
    expect: (titles) => titles.some((title) => /smoothie|milkshake|kheer/i.test(title)),
    expectLabel: "banana smoothie",
  });
  combos.push({
    text: "chicken, rice, onion, tomato",
    category: "requirement",
    expect: (titles) => titles.some((title) => /chicken/i.test(title) && /rice|pulao|biryani|curry/i.test(title)),
    expectLabel: "chicken rice dish",
  });
  combos.push({
    text: "paneer, capsicum, onion",
    category: "requirement",
    expect: (titles) => titles.some((title) => /paneer/i.test(title)),
    expectLabel: "paneer dish",
  });

  combos.push({ text: "", category: "empty" });
  combos.push({ text: "   ,  , ", category: "empty" });
  return combos;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? Math.round((sorted[middle - 1] + sorted[middle]) / 2) : sorted[middle];
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[index];
}

async function main() {
  const { recommendForPantry } = await import("../lib/chef");
  const { compatibilityIssues, resolveChefIngredient, loadChefCatalogue } = await import("../lib/chef-ingredients");

  const combos = buildCombos();
  const timings: number[] = [];
  const failures: string[] = [];
  let checks = 0;
  let passed = 0;
  let covered = 0;
  let multiInputCombos = 0;
  let singleInputCombos = 0;
  let singleCovered = 0;
  let duplicateTitles = 0;
  let unsafeDish = 0;
  let badPercent = 0;
  let badSteps = 0;
  let irrelevant = 0;

  const catalogue = await loadChefCatalogue();

  // Alias checks for misspelled and regional names.
  const aliasCases: Array<[string, string]> = [
    ["panner", "paneer"],
    ["chikken", "chicken"],
    ["tomatoe", "tomato"],
    ["bananna", "banana"],
    ["spanich", "spinach"],
    ["capsicm", "capsicum"],
    ["pyaaz", "onion"],
    ["tamatar", "tomato"],
    ["doodh", "milk"],
    ["chawal", "rice"],
    ["anda", "egg"],
    ["besan", "gram flour"],
    ["ullipaya", "onion"],
    ["biyyam", "rice"],
    ["paalu", "milk"],
    ["guddu", "egg"],
    ["pasupu", "turmeric"],
    ["senagapindi", "gram flour"],
  ];
  for (const [input, expected] of aliasCases) {
    checks += 1;
    const resolved = resolveChefIngredient(input, catalogue);
    if (resolved.canonical === expected) passed += 1;
    else failures.push(`Alias "${input}" resolved to "${resolved.canonical}", expected "${expected}"`);
  }

  // Empty input must not invent recipes.
  {
    checks += 1;
    const empty = await recommendForPantry({ text: "", diet: null });
    if (empty.total === 0 && empty.parsed.length === 0) passed += 1;
    else failures.push("Empty input returned recipes");
  }

  for (const combo of combos) {
    const started = Date.now();
    const result = await recommendForPantry({ text: combo.text, diet: "non-vegetarian" });
    timings.push(Date.now() - started);

    checks += 1;
    const all = result.groups.flatMap((group) => group.items);
    const titles = all.map((item) => item.title.toLowerCase());
    const uniqueTitles = new Set(titles);
    if (uniqueTitles.size === titles.length) passed += 1;
    else {
      duplicateTitles += 1;
      failures.push(`[${combo.category}] duplicate recipe titles for "${combo.text}"`);
    }

    // Every result must use at least one real input ingredient.
    checks += 1;
    const badUse = all.filter((item) => item.usedIngredients.length === 0);
    if (badUse.length === 0) passed += 1;
    else {
      irrelevant += badUse.length;
      failures.push(`[${combo.category}] ${badUse.length} result(s) use none of the input for "${combo.text}"`);
    }

    // No result may show 100% while an essential ingredient is missing.
    checks += 1;
    const percentProblem = all.filter((item) => item.missing.some((line) => line.essential) && item.matchPercent >= 100);
    if (percentProblem.length === 0) passed += 1;
    else {
      badPercent += percentProblem.length;
      failures.push(`[${combo.category}] 100% shown with an essential ingredient missing for "${combo.text}"`);
    }

    // Steps must be present and readable.
    checks += 1;
    const stepProblem = all.filter(
      (item) => item.steps.length < 3 || item.steps.some((step) => step.text.trim().length < 15),
    );
    if (stepProblem.length === 0) passed += 1;
    else {
      badSteps += stepProblem.length;
      failures.push(`[${combo.category}] weak steps in ${stepProblem.length} result(s) for "${combo.text}"`);
    }

    // No single dish may contain a hard taste clash.
    checks += 1;
    const unsafe = all.filter((item) => compatibilityIssues(item.usedCanonicals).some((issue) => issue.hard));
    if (unsafe.length === 0) passed += 1;
    else {
      unsafeDish += unsafe.length;
      failures.push(`[${combo.category}] unsafe pairing in "${unsafe[0].title}" for "${combo.text}"`);
    }

    // Relevance proxy. For 2+ inputs, at least one dish must use 2+ of them.
    // Single-ingredient input needs a dish that uses that ingredient.
    const inputCount = result.parsed.length;
    if (inputCount >= 2) {
      multiInputCombos += 1;
      if (all.some((item) => item.usedIngredients.length >= 2)) covered += 1;
    } else if (inputCount === 1) {
      singleInputCombos += 1;
      if (all.some((item) => item.usedIngredients.length === 1)) singleCovered += 1;
    }

    if (combo.expect) {
      checks += 1;
      if (combo.expect(all.map((item) => item.title), all.map((item) => item.usedIngredients))) passed += 1;
      else failures.push(`[${combo.category}] expected ${combo.expectLabel ?? "a dish"} for "${combo.text}" but got: ${all.map((item) => item.title).join(", ") || "none"}`);
    }
  }

  // Repeated ingredients must merge into one parsed item.
  {
    checks += 1;
    const repeatedResult = await recommendForPantry({ text: "onion, onion, onions", diet: "non-vegetarian" });
    if (repeatedResult.parsed.length === 1 && repeatedResult.duplicates.length >= 1) passed += 1;
    else failures.push(`Repeated onion parsed as ${repeatedResult.parsed.length} items with ${repeatedResult.duplicates.length} duplicates`);
  }

  // Quantity parsing must keep the number and the unit.
  {
    checks += 1;
    const quantityResult = await recommendForPantry({ text: "2 kg rice, 500g chicken", diet: "non-vegetarian" });
    const rice = quantityResult.parsed.find((item) => item.canonical === "rice");
    const chicken = quantityResult.parsed.find((item) => item.canonical === "chicken");
    if (rice?.quantity === 2 && rice.unit === "kg" && chicken?.quantity === 500 && chicken.unit === "g") passed += 1;
    else failures.push(`Quantity parse failed: rice=${rice?.quantity}${rice?.unit}, chicken=${chicken?.quantity}${chicken?.unit}`);
  }

  // Diet and meal filters must actually remove dishes.
  {
    checks += 1;
    const vegOnly = await recommendForPantry({ text: "chicken, rice, onion, tomato", diet: "non-vegetarian", filters: { diet: "vegetarian" } });
    const items = vegOnly.groups.flatMap((group) => group.items);
    if (items.every((item) => item.dietary === "vegetarian" || item.dietary === "vegan")) passed += 1;
    else failures.push(`Vegetarian filter let through: ${items.filter((item) => item.dietary !== "vegetarian" && item.dietary !== "vegan").map((item) => item.title).join(", ")}`);
  }
  {
    checks += 1;
    const veganOnly = await recommendForPantry({ text: "paneer, milk, banana", diet: "non-vegetarian", filters: { diet: "vegan" } });
    const items = veganOnly.groups.flatMap((group) => group.items);
    if (items.every((item) => item.dietary === "vegan")) passed += 1;
    else failures.push(`Vegan filter let through: ${items.filter((item) => item.dietary !== "vegan").map((item) => item.title).join(", ")}`);
  }
  {
    checks += 1;
    const quickOnly = await recommendForPantry({ text: "rice, potato, onion, tomato", diet: "non-vegetarian", filters: { quick: true } });
    const items = quickOnly.groups.flatMap((group) => group.items);
    if (items.length > 0 && items.every((item) => item.prepMinutes + item.cookMinutes <= 30)) passed += 1;
    else failures.push(`Quick filter returned ${items.filter((item) => item.prepMinutes + item.cookMinutes > 30).length} dish(es) over 30 minutes`);
  }
  {
    checks += 1;
    const desserts = await recommendForPantry({ text: "rice, milk, sugar", diet: "non-vegetarian", filters: { meal: "desserts" } });
    const items = desserts.groups.flatMap((group) => group.items);
    if (items.length > 0 && items.every((item) => item.dessert)) passed += 1;
    else failures.push(`Dessert filter returned ${items.length} item(s), ${items.filter((item) => !item.dessert).length} not dessert`);
  }
  {
    checks += 1;
    const healthy = await recommendForPantry({ text: "rice, vegetables, chicken, curd", diet: "non-vegetarian", filters: { healthy: true } });
    const items = healthy.groups.flatMap((group) => group.items);
    if (items.every((item) => item.light)) passed += 1;
    else failures.push(`Healthy filter let through ${items.filter((item) => !item.light).length} heavy dish(es)`);
  }

  // Library recipe never shows 100% with an essential item missing.
  {
    checks += 1;
    const biryani = await recommendForPantry({ text: "rice, chicken, onion, tomato", diet: "non-vegetarian" });
    const biryaniLike = biryani.groups.flatMap((group) => group.items).find((item) => /biryani|pulao/i.test(item.title) && item.missing.length > 0);
    if (!biryaniLike || biryaniLike.matchPercent < 100) passed += 1;
    else failures.push(`"${biryaniLike?.title}" shows 100% while missing ${biryaniLike?.missing.map((line) => line.name).join(", ")}`);
  }

  const coveragePercent = multiInputCombos === 0 ? 0 : Math.round((covered / multiInputCombos) * 100);
  const passPercent = checks === 0 ? 0 : Math.round((passed / checks) * 100);

  console.log("");
  console.log("Chef Mode quality report");
  console.log("========================");
  console.log(`Combinations tested : ${combos.length}`);
  console.log(`Rule checks         : ${checks}`);
  console.log(`Checks passed       : ${passed} (${passPercent}%)`);
  console.log(`Checks failed       : ${checks - passed}`);
  console.log(`2+ input combos    : ${multiInputCombos}`);
  console.log(`Combination coverage: ${covered}/${multiInputCombos} (${coveragePercent}%) returned a dish using 2+ of the inputs`);
  console.log(`Single ingredient   : ${singleCovered}/${singleInputCombos} returned at least one dish using it`);
  console.log(`Duplicate titles    : ${duplicateTitles}`);
  console.log(`Results using no input: ${irrelevant}`);
  console.log(`Unsafe pairings     : ${unsafeDish}`);
  console.log(`Dish steps too weak : ${badSteps}`);
  console.log(`Bad percentage      : ${badPercent}`);
  console.log(`Median engine time  : ${median(timings)} ms`);
  console.log(`95th percentile     : ${percentile(timings, 95)} ms`);
  console.log(`Slowest combination : ${Math.max(...timings)} ms`);

  if (failures.length > 0) {
    console.log("");
    console.log("Failures");
    console.log("--------");
    for (const failure of failures) console.log(`- ${failure}`);
  } else {
    console.log("");
    console.log("All checks passed.");
  }

  // A unique run marker keeps repeated runs visible in logs.
  console.log(`Run: ${randomUUID()}`);

  if (checks - passed > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
