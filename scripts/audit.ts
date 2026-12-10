import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import path from "node:path";

type Result = { name: string; ok: boolean; detail: string };
const results: Result[] = [];

function check(name: string, ok: boolean, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
}

function close(value: number, expected: number, tolerance = 0.01) {
  return Math.abs(value - expected) <= tolerance;
}

async function main() {
  const [{ all, ensureDb, one, run }, { hashPassword }, data, matching] = await Promise.all([
    import("../lib/db"),
    import("../lib/password"),
    import("../lib/data"),
    import("../lib/matching"),
  ]);
  await ensureDb();

  const recipes = await data.loadRecipes();
  check("Recipe library is seeded", recipes.length >= 20, `${recipes.length} recipes`);

  const catalogue = await all<{ canonical: string }>("SELECT canonical FROM ingredients");
  const canonicals = new Set(catalogue.map((row) => row.canonical));
  const unresolved = recipes.flatMap((record) =>
    record.ingredients.filter((ingredient) => !canonicals.has(ingredient.canonical)).map((ingredient) => `${record.recipe.slug}:${ingredient.canonical}`),
  );
  check("Every recipe ingredient maps to the catalogue", unresolved.length === 0, unresolved.slice(0, 5).join(", "));

  const brokenImages = recipes.filter((record) => {
    if (!record.recipe.image.startsWith("/")) return true;
    return !existsSync(path.join(process.cwd(), "public", record.recipe.image.replace(/^\//, "")));
  });
  check(
    "Every recipe image file exists",
    brokenImages.length === 0,
    brokenImages.map((record) => `${record.recipe.slug} → ${record.recipe.image}`).slice(0, 8).join(", "),
  );

  const incomplete = recipes.filter(
    (record) => record.ingredients.length === 0 || record.instructions.length === 0 || record.recipe.prep_minutes + record.recipe.cook_minutes <= 0,
  );
  check("Recipes have ingredients, steps and times", incomplete.length === 0, incomplete.map((record) => record.recipe.slug).join(", "));

  const index = await matching.getIngredientIndex();
  const aliasChecks = [
    ["curd", "yogurt"],
    ["dahi", "yogurt"],
    ["bell peppers", "capsicum"],
    ["lady finger", "okra"],
    ["palak", "spinach"],
    ["coriander", "coriander"],
    ["rajma", "kidney beans"],
    ["besan", "gram flour"],
    ["poha", "flattened rice"],
  ];
  for (const [input, expected] of aliasChecks) {
    const resolved = matching.resolveCanonical(input, index).canonical;
    check(`Alias "${input}" resolves to ${expected}`, resolved === expected, resolved);
  }

  const paneerRecipe = recipes.find((record) => record.recipe.slug === "paneer-butter-masala");
  if (!paneerRecipe) {
    check("Paneer Butter Masala exists", false);
  } else {
    const baseInventory = paneerRecipe.ingredients.map((ingredient) => ({
      id: randomUUID(),
      name: ingredient.name,
      canonical: ingredient.canonical,
      category: "other",
      quantity: Number(ingredient.quantity) * 2,
      unit: ingredient.unit,
      expiry_date: null,
    }));

    const full = matching.matchRecipe(paneerRecipe.recipe, paneerRecipe.ingredients, baseInventory, {
      pantryStaples: [],
      userDiet: "non-vegetarian",
      userAllergens: [],
    });
    check("Cook Now succeeds when every ingredient is in stock", full.canCook && full.missingCount === 0, `${full.availableCount}/${full.requiredCount}`);

    const withoutPaneer = baseInventory.filter((item) => item.canonical !== "paneer");
    const missing = matching.matchRecipe(paneerRecipe.recipe, paneerRecipe.ingredients, withoutPaneer, {
      pantryStaples: [],
      userDiet: "non-vegetarian",
    });
    check(
      "Missing paneer is detected by name",
      !missing.canCook && missing.missing.some((line) => line.canonical === "paneer"),
      missing.missing.map((line) => line.name).join(", "),
    );

    const lowTomato = baseInventory.map((item) =>
      item.canonical === "tomato" ? { ...item, quantity: 1 } : item,
    );
    const low = matching.matchRecipe(paneerRecipe.recipe, paneerRecipe.ingredients, lowTomato, {
      pantryStaples: [],
      userDiet: "non-vegetarian",
    });
    check(
      "Insufficient quantity is marked as low, not available",
      !low.canCook && low.low.some((line) => line.canonical === "tomato"),
      low.low.map((line) => `${line.name}: ${line.available}/${line.quantity}`).join(", "),
    );

    const yesterday = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
    const expiredPaneer = baseInventory.map((item) =>
      item.canonical === "paneer" ? { ...item, expiry_date: yesterday } : item,
    );
    const expired = matching.matchRecipe(paneerRecipe.recipe, paneerRecipe.ingredients, expiredPaneer, {
      pantryStaples: [],
      userDiet: "non-vegetarian",
    });
    check(
      "Expired ingredients are excluded from matching",
      !expired.canCook && expired.missing.some((line) => line.canonical === "paneer"),
    );

    const noSalt = baseInventory.filter((item) => item.canonical !== "salt");
    const noStaple = matching.matchRecipe(paneerRecipe.recipe, paneerRecipe.ingredients, noSalt, {
      pantryStaples: [],
      userDiet: "non-vegetarian",
    });
    const withStaple = matching.matchRecipe(paneerRecipe.recipe, paneerRecipe.ingredients, noSalt, {
      pantryStaples: ["salt"],
      userDiet: "non-vegetarian",
    });
    check("Salt is missing when not confirmed as a staple", !noStaple.canCook && noStaple.missingCount === 1);
    check("Confirmed pantry staple satisfies an ingredient", withStaple.canCook && withStaple.lines.some((line) => line.status === "staple"));

    const milkAllergy = matching.matchRecipe(paneerRecipe.recipe, paneerRecipe.ingredients, baseInventory, {
      pantryStaples: [],
      userDiet: "non-vegetarian",
      userAllergens: ["milk"],
    });
    check("Declared milk allergy blocks paneer recipe", milkAllergy.blockedByAllergen);

    const vegan = matching.matchRecipe(paneerRecipe.recipe, paneerRecipe.ingredients, baseInventory, {
      pantryStaples: [],
      userDiet: "vegan",
    });
    check("Vegan preference blocks a dairy recipe", vegan.blockedByDiet);

    const chicken = recipes.find((record) => record.recipe.slug === "chicken-curry");
    if (chicken) {
      const veg = matching.matchRecipe(chicken.recipe, chicken.ingredients, [], {
        pantryStaples: [],
        userDiet: "vegetarian",
      });
      check("Vegetarian preference blocks chicken", veg.blockedByDiet);
    }
  }

  const eggRecipe = recipes.find((record) => record.recipe.slug === "egg-bhurji");
  if (eggRecipe) {
    const eggAllergy = matching.matchRecipe(eggRecipe.recipe, eggRecipe.ingredients, [], {
      pantryStaples: [],
      userDiet: "non-vegetarian",
      userAllergens: ["eggs"],
    });
    check("Declared egg allergy blocks egg recipe", eggAllergy.blockedByAllergen);
    const vegetarianEgg = matching.matchRecipe(eggRecipe.recipe, eggRecipe.ingredients, [], {
      pantryStaples: [],
      userDiet: "vegetarian",
    });
    check("Vegetarian preference blocks eggetarian recipe", vegetarianEgg.blockedByDiet);
  }

  const veganRecipe = recipes.find((record) => record.recipe.slug === "masala-dosa");
  if (veganRecipe) {
    const allowed = matching.dietAllows("vegan", veganRecipe.recipe.dietary);
    check("Vegan preference allows vegan recipe", allowed.allowed);
  }

  const quantityConversion = matching.convertQuantity(1, "kg", "g");
  check("Unit conversion kg → g works", quantityConversion === 1000, String(quantityConversion));
  const incompatible = matching.convertQuantity(1, "kg", "piece");
  check("Mass and count units are not treated as interchangeable", incompatible === null);

  const userA = randomUUID();
  const userB = randomUUID();
  const stamp = Date.now();
  await run("INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)", [
    userA,
    `audit-a-${stamp}@example.com`,
    hashPassword("AuditPassword123"),
  ]);
  await run("INSERT INTO user_profiles (user_id, display_name) VALUES (?, ?)", [userA, "Audit A"]);
  await run("INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)", [
    userB,
    `audit-b-${stamp}@example.com`,
    hashPassword("AuditPassword123"),
  ]);
  await run("INSERT INTO user_profiles (user_id, display_name) VALUES (?, ?)", [userB, "Audit B"]);

  await run(
    `INSERT INTO kitchen_inventory (id, user_id, name, canonical, category, quantity, unit, expiry_date)
     VALUES (?, ?, 'Tomato', 'tomato', 'vegetables', 6, 'piece', NULL)`,
    [randomUUID(), userA],
  );
  await run(
    `INSERT INTO kitchen_inventory (id, user_id, name, canonical, category, quantity, unit)
     VALUES (?, ?, 'Paneer', 'paneer', 'dairy', 400, 'g')`,
    [randomUUID(), userA],
  );

  const inventoryA = await data.listInventory(userA);
  const inventoryB = await data.listInventory(userB);
  check("Inventory is scoped to its owner", inventoryA.length === 2 && inventoryB.length === 0, `A=${inventoryA.length}, B=${inventoryB.length}`);

  await run("INSERT INTO favourites (user_id, recipe_id) VALUES (?, ?)", [userA, recipes[0].recipe.id]);
  const favourites = await data.getFavouriteIds(userA);
  const favouritesB = await data.getFavouriteIds(userB);
  check("Favourites are scoped to their owner", favourites.size === 1 && favouritesB.size === 0);

  const planDate = new Date().toISOString().slice(0, 10);
  await run(
    "INSERT INTO meal_plans (id, user_id, plan_date, meal_type, recipe_id) VALUES (?, ?, ?, 'dinner', ?)",
    [randomUUID(), userA, planDate, recipes[0].recipe.id],
  );
  await run(
    `INSERT INTO meal_plans (id, user_id, plan_date, meal_type, recipe_id) VALUES (?, ?, ?, 'dinner', ?)
     ON CONFLICT(user_id, plan_date, meal_type) DO UPDATE SET recipe_id = excluded.recipe_id`,
    [randomUUID(), userA, planDate, recipes[1].recipe.id],
  );
  const plans = await data.getMealsForDate(userA, planDate);
  check(
    "One meal per slot (upsert, no duplicates)",
    plans.length === 1 && plans[0].recipe_id === recipes[1].recipe.id,
    `${plans.length} row(s)`,
  );

  await run(
    `INSERT INTO notifications (id, user_id, kind, title, body, dedupe_key) VALUES (?, ?, 'expiry', 'Test', 'Test', 'audit-key')
     ON CONFLICT(user_id, dedupe_key) DO NOTHING`,
    [randomUUID(), userA],
  );
  await run(
    `INSERT INTO notifications (id, user_id, kind, title, body, dedupe_key) VALUES (?, ?, 'expiry', 'Test', 'Test', 'audit-key')
     ON CONFLICT(user_id, dedupe_key) DO NOTHING`,
    [randomUUID(), userA],
  );
  const notificationRows = await all<{ count: number }>(
    "SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND dedupe_key = 'audit-key'",
    [userA],
  );
  check("Duplicate notifications are prevented", Number(notificationRows[0]?.count ?? 0) === 1);

  const dashboard = await data.getDashboard(userA);
  check(
    "Dashboard reads live data",
    dashboard.inventory.length === 2 && dashboard.todayMeals.length === 1,
    `${dashboard.inventory.length} items, ${dashboard.todayMeals.length} meal(s)`,
  );

  const { context, recipes: matched } = await data.getMatchedRecipes(userA);
  const allowed = data.availableToUser(matched);
  check(
    "Diet/allergy filters remove blocked recipes",
    allowed.length <= matched.length && allowed.every((item) => !item.match.blockedByAllergen && !item.match.blockedByDiet),
    `${allowed.length} of ${matched.length} visible`,
  );
  check("Almost Ready limit comes from preferences", context.missingLimit >= 0 && context.missingLimit <= 10, String(context.missingLimit));

  await run("DELETE FROM users WHERE id IN (?, ?)", [userA, userB]);

  const leftover = await one<{ count: number }>(
    "SELECT (SELECT COUNT(*) FROM kitchen_inventory WHERE user_id IN (?, ?)) + (SELECT COUNT(*) FROM meal_plans WHERE user_id IN (?, ?)) AS count",
    [userA, userB, userA, userB],
  );
  check("Account deletion cascades private data", Number(leftover?.count ?? 0) === 0);

  if (process.env.BASE_URL) {
    const base = process.env.BASE_URL.replace(/\/$/, "");
    const landing = await fetch(`${base}/`);
    const html = await landing.text();
    check("Landing page responds 200", landing.status === 200, String(landing.status));
    check("Landing page renders the hero heading", html.includes("What Can You Cook With"));

    const recipesPage = await fetch(`${base}/recipes`);
    check("Public recipe library responds 200", recipesPage.status === 200, String(recipesPage.status));

    const detail = await fetch(`${base}/recipes/paneer-butter-masala`);
    check("Public recipe detail responds 200", detail.status === 200, String(detail.status));

    const dashboardResponse = await fetch(`${base}/dashboard`, { redirect: "manual" });
    check(
      "Protected dashboard redirects guests to login",
      [302, 307, 308].includes(dashboardResponse.status) &&
        (dashboardResponse.headers.get("location") ?? "").includes("/login"),
      `${dashboardResponse.status} ${dashboardResponse.headers.get("location") ?? ""}`,
    );

    const scan = await fetch(`${base}/api/ai/scan`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: "data:image/png;base64,AAAA" }),
    });
    check("Vision endpoint rejects unauthenticated requests", scan.status === 401, String(scan.status));

    const admin = await fetch(`${base}/admin`, { redirect: "manual" });
    check("Admin page is not public", [302, 307, 308].includes(admin.status), String(admin.status));

    const contact = await fetch(`${base}/contact`);
    check("Contact page responds 200", contact.status === 200, String(contact.status));
  }

  const failed = results.filter((result) => !result.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
  if (failed.length > 0) {
    console.log("Failed checks:");
    for (const failure of failed) console.log(` - ${failure.name}${failure.detail ? `: ${failure.detail}` : ""}`);
    process.exit(1);
  }
  process.exit(0);
}

main().catch((error) => {
  console.error("Audit crashed:", error);
  process.exit(1);
});
