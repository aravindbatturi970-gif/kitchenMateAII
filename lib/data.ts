import { randomUUID } from "node:crypto";
import { all, one, run, ensureDb } from "./db";
import { getProfile, type Profile } from "./profile";
import { parseJsonList } from "./constants";
import {
  allergenConflicts,
  almostReadyScore,
  cookNowScore,
  daysUntilExpiry,
  dietAllows,
  isExpired,
  matchRecipe,
  type InstructionRow,
  type InventoryRow,
  type MatchResult,
  type RecipeIngredientRow,
  type RecipeRow,
} from "./matching";

export type UserContext = {
  profile: Profile;
  diet: string;
  allergies: string[];
  pantryStaples: string[];
  missingLimit: number;
  currency: string;
};

export type RecipeRecord = {
  recipe: RecipeRow;
  mealTypes: string[];
  allergens: string[];
  tips: string[];
  substitutions: { from: string; to: string; note: string }[];
  ingredients: RecipeIngredientRow[];
  instructions: InstructionRow[];
};

export type MatchedRecipe = RecipeRecord & { match: MatchResult };

export async function getUserContext(userId: string): Promise<UserContext> {
  await ensureDb();
  const profile = await getProfile(userId);
  if (!profile) throw new Error("Profile not found for user");
  return {
    profile,
    diet: profile.diet,
    allergies: [...parseJsonList<string>(profile.allergies), ...parseJsonList<string>(profile.custom_allergens)],
    pantryStaples: parseJsonList<string>(profile.pantry_staples),
    missingLimit: profile.missing_limit ?? 3,
    currency: profile.currency ?? "INR",
  };
}

export async function listInventory(userId: string): Promise<InventoryRow[]> {
  await ensureDb();
  return all<InventoryRow>(
    `SELECT id, name, canonical, category, quantity, unit, purchase_date, expiry_date, location, notes, created_at
       FROM kitchen_inventory WHERE user_id = ? ORDER BY name COLLATE NOCASE ASC`,
    [userId],
  );
}

export async function loadRecipes(includeUnpublished = false): Promise<RecipeRecord[]> {
  await ensureDb();
  const recipeRows = await all<RecipeRow>(
    `SELECT * FROM recipes ${includeUnpublished ? "" : "WHERE is_published = 1"} ORDER BY name COLLATE NOCASE ASC`,
  );
  if (recipeRows.length === 0) return [];
  const ingredientRows = await all<RecipeIngredientRow>(
    "SELECT * FROM recipe_ingredients ORDER BY recipe_id, sort ASC",
  );
  const instructionRows = await all<InstructionRow>(
    "SELECT recipe_id, step, text, timer_minutes FROM recipe_instructions ORDER BY recipe_id, step ASC",
  );

  const ingredientsByRecipe = new Map<string, RecipeIngredientRow[]>();
  for (const row of ingredientRows) {
    const list = ingredientsByRecipe.get(row.recipe_id) ?? [];
    list.push(row);
    ingredientsByRecipe.set(row.recipe_id, list);
  }
  const instructionsByRecipe = new Map<string, InstructionRow[]>();
  for (const row of instructionRows) {
    const list = instructionsByRecipe.get(row.recipe_id) ?? [];
    list.push(row);
    instructionsByRecipe.set(row.recipe_id, list);
  }

  return recipeRows.map((recipe) => ({
    recipe,
    mealTypes: parseJsonList<string>(recipe.meal_types),
    allergens: parseJsonList<string>(recipe.allergens),
    tips: parseJsonList<string>(recipe.tips),
    substitutions: parseJsonList<{ from: string; to: string; note: string }>(recipe.substitutions),
    ingredients: ingredientsByRecipe.get(recipe.id) ?? [],
    instructions: instructionsByRecipe.get(recipe.id) ?? [],
  }));
}

export async function getMatchedRecipes(userId: string): Promise<{ context: UserContext; recipes: MatchedRecipe[] }> {
  const [context, inventory, records] = await Promise.all([getUserContext(userId), listInventory(userId), loadRecipes()]);
  const matched = records.map((record) => ({
    ...record,
    match: matchRecipe(record.recipe, record.ingredients, inventory, {
      pantryStaples: context.pantryStaples,
      userAllergens: context.allergies,
      userDiet: context.diet,
    }),
  }));
  return { context, recipes: matched };
}

export function availableToUser(recipes: MatchedRecipe[]): MatchedRecipe[] {
  return recipes.filter((item) => !item.match.blockedByAllergen && !item.match.blockedByDiet);
}

export function cookNowList(recipes: MatchedRecipe[]): MatchedRecipe[] {
  return availableToUser(recipes)
    .filter((item) => item.match.canCook)
    .sort((a, b) => cookNowScore(b.match, b.recipe) - cookNowScore(a.match, a.recipe));
}

export function almostReadyList(recipes: MatchedRecipe[], limit: number): MatchedRecipe[] {
  return availableToUser(recipes)
    .filter((item) => !item.match.canCook && item.match.missingCount > 0 && item.match.missingCount <= limit)
    .sort((a, b) => almostReadyScore(b.match, b.recipe) - almostReadyScore(a.match, a.recipe));
}

export async function getRecipeBySlug(slug: string, userId: string | null): Promise<MatchedRecipe | null> {
  const [records, inventory, context] = await Promise.all([
    loadRecipes(),
    userId ? listInventory(userId) : Promise.resolve([]),
    userId ? getUserContext(userId) : Promise.resolve(null),
  ]);
  const record = records.find((item) => item.recipe.slug === slug);
  if (!record) return null;
  const match = matchRecipe(record.recipe, record.ingredients, inventory, {
    pantryStaples: context?.pantryStaples ?? [],
    userAllergens: context?.allergies ?? [],
    userDiet: context?.diet ?? "non-vegetarian",
  });
  return { ...record, match };
}

export async function recordRecipeView(userId: string, recipeId: string): Promise<void> {
  await run(
    `INSERT INTO recipe_views (user_id, recipe_id, viewed_at) VALUES (?, ?, ?)
     ON CONFLICT(user_id, recipe_id) DO UPDATE SET viewed_at = excluded.viewed_at`,
    [userId, recipeId, new Date().toISOString()],
  );
}

export type DashboardData = {
  context: UserContext;
  inventory: InventoryRow[];
  cookNow: MatchedRecipe[];
  almostReady: MatchedRecipe[];
  favourites: MatchedRecipe[];
  expiringSoon: InventoryRow[];
  expired: InventoryRow[];
  lowStock: InventoryRow[];
  recentlyAdded: InventoryRow[];
  recentlyViewed: MatchedRecipe[];
  recentHistory: CookingHistoryRow[];
  shoppingCount: number;
  savedCount: number;
  unreadNotifications: number;
  todayMeals: MealPlanRow[];
  totalRecipes: number;
};

export async function getDashboard(userId: string): Promise<DashboardData> {
  const { context, recipes } = await getMatchedRecipes(userId);
  const inventory = await listInventory(userId);
  const [favouriteIds, views, history, shoppingCount, todayMeals, notifications] = await Promise.all([
    getFavouriteIds(userId),
    all<{ recipe_id: string; viewed_at: string }>(
      "SELECT recipe_id, viewed_at FROM recipe_views WHERE user_id = ? ORDER BY viewed_at DESC LIMIT 8",
      [userId],
    ),
    getCookingHistory(userId, 5),
    one<{ count: number }>(
      `SELECT COUNT(*) AS count FROM shopping_list_items i
        JOIN shopping_lists l ON l.id = i.list_id
       WHERE l.user_id = ? AND i.purchased = 0`,
      [userId],
    ),
    getMealsForDate(userId, new Date().toISOString().slice(0, 10)),
    unreadNotificationCount(userId),
  ]);

  const today = new Date();
  const expiringSoon = inventory
    .filter((item) => {
      const days = daysUntilExpiry(item.expiry_date, today);
      return days !== null && days >= 0 && days <= 5;
    })
    .sort((a, b) => (a.expiry_date ?? "").localeCompare(b.expiry_date ?? ""));
  const expired = inventory.filter((item) => isExpired(item.expiry_date, today));
  const lowStock = inventory.filter((item) => Number(item.quantity) <= 1);

  const byId = new Map(recipes.map((item) => [item.recipe.id, item]));
  const favourites = [...favouriteIds]
    .map((id) => byId.get(id))
    .filter((item): item is MatchedRecipe => Boolean(item))
    .sort((a, b) => a.recipe.name.localeCompare(b.recipe.name));

  const recentlyViewed = views
    .map((view) => byId.get(view.recipe_id))
    .filter((item): item is MatchedRecipe => Boolean(item));

  const cookNow = cookNowList(recipes).slice(0, 6);
  const almostReady = almostReadyList(recipes, context.missingLimit).slice(0, 6);

  const recentlyAdded = [...inventory]
    .sort((a, b) => String(b.created_at ?? "").localeCompare(String(a.created_at ?? "")))
    .slice(0, 4);

  return {
    context,
    inventory,
    cookNow,
    almostReady,
    favourites,
    expiringSoon,
    expired,
    lowStock,
    recentlyAdded,
    recentlyViewed,
    recentHistory: history,
    shoppingCount: Number(shoppingCount?.count ?? 0),
    savedCount: favouriteIds.size,
    unreadNotifications: notifications,
    todayMeals,
    totalRecipes: recipes.length,
  };
}

/* ---------------------------------- favourites --------------------------------- */

export async function getFavouriteIds(userId: string): Promise<Set<string>> {
  const rows = await all<{ recipe_id: string }>("SELECT recipe_id FROM favourites WHERE user_id = ?", [userId]);
  return new Set(rows.map((row) => row.recipe_id));
}

/* ---------------------------------- shopping ---------------------------------- */

export type ShoppingListRow = { id: string; name: string; created_at: string; updated_at: string; item_count?: number; pending_count?: number };
export type ShoppingItemRow = {
  id: string;
  list_id: string;
  name: string;
  canonical: string;
  category: string;
  quantity: number;
  unit: string;
  purchased: number;
  recipe_id: string | null;
};

export async function getShoppingLists(userId: string): Promise<ShoppingListRow[]> {
  return all<ShoppingListRow>(
    `SELECT l.id, l.name, l.created_at, l.updated_at,
            COUNT(i.id) AS item_count,
            SUM(CASE WHEN i.purchased = 0 THEN 1 ELSE 0 END) AS pending_count
       FROM shopping_lists l
       LEFT JOIN shopping_list_items i ON i.list_id = l.id
      WHERE l.user_id = ?
      GROUP BY l.id
      ORDER BY l.updated_at DESC`,
    [userId],
  );
}

export async function getShoppingItems(lists: ShoppingListRow[]): Promise<ShoppingItemRow[]> {
  if (lists.length === 0) return [];
  const placeholders = lists.map(() => "?").join(",");
  return all<ShoppingItemRow>(
    `SELECT id, list_id, name, canonical, category, quantity, unit, purchased, recipe_id
       FROM shopping_list_items WHERE list_id IN (${placeholders})
      ORDER BY category, name COLLATE NOCASE`,
    lists.map((list) => list.id),
  );
}

export async function ensureDefaultShoppingList(userId: string): Promise<string> {
  const existing = await one<{ id: string }>(
    "SELECT id FROM shopping_lists WHERE user_id = ? ORDER BY created_at ASC LIMIT 1",
    [userId],
  );
  if (existing) return existing.id;
  const id = randomUUID();
  await run("INSERT INTO shopping_lists (id, user_id, name) VALUES (?, ?, ?)", [id, userId, "My Shopping List"]);
  return id;
}

/* ---------------------------------- planner ----------------------------------- */

export type MealPlanRow = {
  id: string;
  plan_date: string;
  meal_type: string;
  recipe_id: string;
  servings: number;
  recipe_name?: string;
  recipe_image?: string;
  recipe_slug?: string;
};

export async function getMealsForDate(userId: string, date: string): Promise<MealPlanRow[]> {
  return all<MealPlanRow>(
    `SELECT m.id, m.plan_date, m.meal_type, m.recipe_id, m.servings,
            r.name AS recipe_name, r.image AS recipe_image, r.slug AS recipe_slug
       FROM meal_plans m JOIN recipes r ON r.id = m.recipe_id
      WHERE m.user_id = ? AND m.plan_date = ?`,
    [userId, date],
  );
}

export async function getMealsBetween(userId: string, start: string, end: string): Promise<MealPlanRow[]> {
  return all<MealPlanRow>(
    `SELECT m.id, m.plan_date, m.meal_type, m.recipe_id, m.servings,
            r.name AS recipe_name, r.image AS recipe_image, r.slug AS recipe_slug
       FROM meal_plans m JOIN recipes r ON r.id = m.recipe_id
      WHERE m.user_id = ? AND m.plan_date >= ? AND m.plan_date <= ?
      ORDER BY m.plan_date, m.meal_type`,
    [userId, start, end],
  );
}

/* ---------------------------------- history ----------------------------------- */

export type CookingHistoryRow = {
  id: string;
  recipe_id: string;
  cooked_at: string;
  rating: number | null;
  notes: string | null;
  recipe_name?: string;
  recipe_image?: string;
  recipe_slug?: string;
};

export async function getCookingHistory(userId: string, limit = 50): Promise<CookingHistoryRow[]> {
  return all<CookingHistoryRow>(
    `SELECT h.id, h.recipe_id, h.cooked_at, h.rating, h.notes,
            r.name AS recipe_name, r.image AS recipe_image, r.slug AS recipe_slug
       FROM cooking_history h JOIN recipes r ON r.id = h.recipe_id
      WHERE h.user_id = ? ORDER BY h.cooked_at DESC LIMIT ?`,
    [userId, limit],
  );
}

/* -------------------------------- notifications -------------------------------- */

export type NotificationRow = {
  id: string;
  kind: string;
  title: string;
  body: string;
  link: string | null;
  read_at: string | null;
  created_at: string;
};

export async function unreadNotificationCount(userId: string): Promise<number> {
  const row = await one<{ count: number }>(
    "SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read_at IS NULL",
    [userId],
  );
  return Number(row?.count ?? 0);
}

export async function getNotifications(userId: string, limit = 40): Promise<NotificationRow[]> {
  return all<NotificationRow>(
    `SELECT id, kind, title, body, link, read_at, created_at FROM notifications
      WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`,
    [userId, limit],
  );
}

const syncCache = new Map<string, number>();

export async function syncNotifications(user: { id: string }): Promise<void> {
  const last = syncCache.get(user.id) ?? 0;
  if (Date.now() - last < 5 * 60_000) return;
  syncCache.set(user.id, Date.now());

  const context = await getUserContext(user.id);
  const profile = context.profile;
  const inventory = await listInventory(user.id);
  const today = new Date().toISOString().slice(0, 10);
  const now = new Date();
  const inserts: Array<{ kind: string; title: string; body: string; link: string; dedupe: string }> = [];

  if (profile.notify_expiry) {
    for (const item of inventory) {
      const days = daysUntilExpiry(item.expiry_date, now);
      if (days === null) continue;
      if (days < 0) {
        inserts.push({
          kind: "expiry",
          title: `${item.name} has expired`,
          body: `${item.name} passed its expiry date on ${item.expiry_date}. Discard it and do not use it in recipes.`,
          link: "/kitchen?filter=expired",
          dedupe: `expired:${item.id}:${item.expiry_date}`,
        });
      } else if (days <= 3) {
        inserts.push({
          kind: "expiry",
          title: `${item.name} expires soon`,
          body: days === 0 ? `${item.name} expires today. Use it in a recipe today.` : `${item.name} expires in ${days} day${days === 1 ? "" : "s"}.`,
          link: "/kitchen?filter=expiring",
          dedupe: `expiry:${item.id}:${item.expiry_date}`,
        });
      }
    }
  }

  if (profile.notify_low_stock) {
    for (const item of inventory.filter((row) => Number(row.quantity) <= 1 && !isExpired(row.expiry_date, now))) {
      inserts.push({
        kind: "low_stock",
        title: `${item.name} is running low`,
        body: `Only ${item.quantity} ${item.unit} left. Add it to your shopping list.`,
        link: "/shopping",
        dedupe: `low:${item.id}:${today}`,
      });
    }
  }

  if (profile.notify_meal) {
    const meals = await getMealsForDate(user.id, today);
    for (const meal of meals) {
      inserts.push({
        kind: "meal",
        title: `Planned for ${meal.meal_type}`,
        body: `${meal.recipe_name} is on today's plan for ${meal.meal_type}.`,
        link: "/planner",
        dedupe: `meal:${today}:${meal.meal_type}:${meal.recipe_id}`,
      });
    }
  }

  if (profile.notify_shopping) {
    const pending = await one<{ count: number }>(
      `SELECT COUNT(*) AS count FROM shopping_list_items i JOIN shopping_lists l ON l.id = i.list_id
        WHERE l.user_id = ? AND i.purchased = 0`,
      [user.id],
    );
    if (Number(pending?.count ?? 0) > 0) {
      inserts.push({
        kind: "shopping",
        title: "Shopping list still has items",
        body: `${pending?.count} item(s) are waiting to be purchased.`,
        link: "/shopping",
        dedupe: `shopping:${today}`,
      });
    }
  }

  if (profile.notify_recipes) {
    const { recipes } = await getMatchedRecipes(user.id);
    const ready = cookNowList(recipes);
    if (ready.length > 0) {
      inserts.push({
        kind: "recipes",
        title: `${ready.length} recipe${ready.length === 1 ? "" : "s"} ready to cook`,
        body: `${ready[0].recipe.name} and more can be cooked with what you have right now.`,
        link: "/recipes?filter=cook-now",
        dedupe: `recipes:${today}:${ready.length}`,
      });
    }
  }

  for (const insert of inserts) {
    await run(
      `INSERT INTO notifications (id, user_id, kind, title, body, link, dedupe_key)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, dedupe_key) DO NOTHING`,
      [randomUUID(), user.id, insert.kind, insert.title, insert.body, insert.link, insert.dedupe],
    );
  }
}

/* ----------------------------------- admin ------------------------------------- */

export type AdminStats = {
  users: number;
  admins: number;
  recipes: number;
  drafts: number;
  inventoryItems: number;
  favourites: number;
  cookedMeals: number;
  openFeedback: number;
  signups7d: number;
  topRecipes: Array<{ name: string; count: number }>;
};

export async function getAdminStats(): Promise<AdminStats> {
  const [users, admins, recipes, drafts, inventoryItems, favourites, cookedMeals, openFeedback, signups7d, topRecipes] =
    await Promise.all([
      one<{ count: number }>("SELECT COUNT(*) AS count FROM users"),
      one<{ count: number }>("SELECT COUNT(*) AS count FROM users WHERE role = 'admin'"),
      one<{ count: number }>("SELECT COUNT(*) AS count FROM recipes WHERE is_published = 1"),
      one<{ count: number }>("SELECT COUNT(*) AS count FROM recipes WHERE is_published = 0"),
      one<{ count: number }>("SELECT COUNT(*) AS count FROM kitchen_inventory"),
      one<{ count: number }>("SELECT COUNT(*) AS count FROM favourites"),
      one<{ count: number }>("SELECT COUNT(*) AS count FROM cooking_history"),
      one<{ count: number }>("SELECT COUNT(*) AS count FROM user_feedback WHERE status = 'open'"),
      one<{ count: number }>("SELECT COUNT(*) AS count FROM users WHERE created_at >= datetime('now', '-7 days')"),
      all<{ name: string; count: number }>(
        `SELECT r.name AS name, COUNT(h.id) AS count
           FROM cooking_history h JOIN recipes r ON r.id = h.recipe_id
          GROUP BY h.recipe_id ORDER BY count DESC LIMIT 5`,
      ),
    ]);
  return {
    users: Number(users?.count ?? 0),
    admins: Number(admins?.count ?? 0),
    recipes: Number(recipes?.count ?? 0),
    drafts: Number(drafts?.count ?? 0),
    inventoryItems: Number(inventoryItems?.count ?? 0),
    favourites: Number(favourites?.count ?? 0),
    cookedMeals: Number(cookedMeals?.count ?? 0),
    openFeedback: Number(openFeedback?.count ?? 0),
    signups7d: Number(signups7d?.count ?? 0),
    topRecipes: topRecipes.map((row) => ({ name: row.name, count: Number(row.count) })),
  };
}

export async function getAdminUsers(limit = 50) {
  return all<{
    id: string;
    email: string;
    role: string;
    email_verified: number;
    created_at: string;
    display_name: string;
    inventory_count: number;
    favourites_count: number;
  }>(
    `SELECT u.id, u.email, u.role, u.email_verified, u.created_at,
            COALESCE(p.display_name, '') AS display_name,
            (SELECT COUNT(*) FROM kitchen_inventory k WHERE k.user_id = u.id) AS inventory_count,
            (SELECT COUNT(*) FROM favourites f WHERE f.user_id = u.id) AS favourites_count
       FROM users u LEFT JOIN user_profiles p ON p.user_id = u.id
      ORDER BY u.created_at DESC LIMIT ?`,
    [limit],
  );
}

export function isAllergenSafe(recipe: RecipeRecord, allergies: string[]): boolean {
  return allergenConflicts(recipe.allergens, allergies).length === 0;
}

export function recipeDietVisible(recipe: RecipeRecord, diet: string): boolean {
  return dietAllows(diet, recipe.recipe.dietary).allowed;
}
