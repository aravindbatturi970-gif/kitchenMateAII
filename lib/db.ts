
import { mkdirSync } from "node:fs";
import * as path from "node:path";
import { createClient } from "@libsql/client";

import { categories, ingredientCatalog, recipes } from "./seed-data";
import { SCHEMA_SQL } from "./schema-sql";

type Row = Record<string, unknown>;
type DriverStatement = { sql: string; args?: unknown[] };

type Driver = {
  query(sql: string, args: unknown[]): Promise<Row[]>;
  execute(sql: string, args: unknown[]): Promise<{ rowsAffected: number }>;
  executeMany(statements: DriverStatement[]): Promise<void>;
};

const globalForDb = globalThis as unknown as {
  __kmDriver?: Promise<Driver>;
  __kmInit?: Promise<void>;
};

/* ------------------------------ Cloudflare D1 ------------------------------- */

type D1Meta = { changes?: number };
type D1Result = { results?: Record<string, unknown>[]; meta?: D1Meta };
type D1Statement = {
  bind(...values: unknown[]): D1Statement;
  all(): Promise<D1Result>;
  run(): Promise<D1Result>;
};
type D1Database = {
  prepare(sql: string): D1Statement;
  batch(statements: D1Statement[]): Promise<D1Result[]>;
};

function d1Binding(): D1Database | null {
  const context = (globalThis as Record<symbol, unknown>)[
    Symbol.for("__cloudflare-context__")
  ] as { env?: Record<string, unknown> } | undefined;

  const candidate = context?.env?.DB as D1Database | undefined;

  if (!candidate) return null;

  if (
    typeof candidate.prepare !== "function" ||
    typeof candidate.batch !== "function"
  ) {
    return null;
  }

  return candidate;
}

function toBinding(values: unknown[]): unknown[] {
  return values.map((value) => {
    if (value === undefined) return null;
    if (typeof value === "boolean") return value ? 1 : 0;
    return value;
  });
}

function d1Driver(db: D1Database): Driver {
  const prepare = (sql: string, args: unknown[]): D1Statement => {
    const statement = db.prepare(sql);
    return args.length > 0
      ? statement.bind(...toBinding(args))
      : statement;
  };

  return {
    async query(sql, args) {
      const result = await prepare(sql, args).all();
      return (result.results ?? []) as Row[];
    },

    async execute(sql, args) {
      const result = await prepare(sql, args).run();
      return {
        rowsAffected: Number(result.meta?.changes ?? 0),
      };
    },

    async executeMany(statements) {
      const supported = statements.filter(
        (statement) => !/^PRAGMA\b/i.test(statement.sql.trim())
      );

      for (let index = 0; index < supported.length; index += 40) {
        const chunk = supported
          .slice(index, index + 40)
          .map((statement) =>
            prepare(statement.sql, statement.args ?? [])
          );

        await db.batch(chunk);
      }
    },
  };
}

/* ------------------------------- Turso / libSQL ------------------------------ */

async function libsqlDriver(): Promise<Driver> {
  const url =
    process.env.DATABASE_URL ||
    process.env.TURSO_DATABASE_URL;

  const authToken =
    process.env.DATABASE_AUTH_TOKEN ||
    process.env.TURSO_TOKEN ||
    process.env.TURSO_AUTH_TOKEN;

  if (
    process.env.VERCEL === "1" &&
    (!url || url.startsWith("file:"))
  ) {
    throw new Error(
      "Vercel needs a remote Turso URL. Set DATABASE_URL (or TURSO_DATABASE_URL) to a libsql:// address."
    );
  }

  if (process.env.VERCEL === "1" && !authToken) {
    throw new Error(
      "Turso auth token is missing. Set DATABASE_AUTH_TOKEN (or TURSO_TOKEN)."
    );
  }

  let databaseUrl = url;

  // Local SQLite fallback for local development only.
  if (!databaseUrl) {
    const dbPath = path.join(
      process.cwd(),
      "data",
      "kitchenmate.db"
    );

    mkdirSync(path.dirname(dbPath), { recursive: true });

    databaseUrl = `file:${dbPath}`;
  } else if (databaseUrl.startsWith("file:")) {
    const dbPath = databaseUrl.slice("file:".length);

    mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const client = createClient({
    url: databaseUrl,
    authToken,
  });

  return {
    async query(sql, args) {
      const result = await client.execute({
        sql,
        args: args as never[],
      });

      return result.rows as unknown as Row[];
    },

    async execute(sql, args) {
      const result = await client.execute({
        sql,
        args: args as never[],
      });

      return {
        rowsAffected: Number(result.rowsAffected ?? 0),
      };
    },

    async executeMany(statements) {
      await client.batch(
        statements.map((statement) => ({
          sql: statement.sql,
          args: (statement.args ?? []) as never[],
        })),
        "write"
      );
    },
  };
}

/* --------------------------------- Driver ------------------------------------ */

function getDriver(): Promise<Driver> {
  if (!globalForDb.__kmDriver) {
    const d1 = d1Binding();

    globalForDb.__kmDriver = (
      d1
        ? Promise.resolve(d1Driver(d1))
        : libsqlDriver()
    ).catch((error: unknown) => {
      globalForDb.__kmDriver = undefined;
      throw error;
    });
  }

  return globalForDb.__kmDriver!;
}

/* ----------------------------------- Queries ---------------------------------- */

export async function all<T>(
  sql: string,
  args: unknown[] = []
): Promise<T[]> {
  const driver = await getDriver();
  const rows = await driver.query(sql, args);
  // Turso returns Row class instances. React Server Components accept only
  // plain objects, so copy every row into a plain object.
  return rows.map((row) => {
    const plain: Row = {};
    for (const key of Object.keys(row)) plain[key] = row[key];
    return plain as T;
  });
}

export async function one<T>(
  sql: string,
  args: unknown[] = []
): Promise<T | null> {
  const rows = await all<T>(sql, args);
  return rows[0] ?? null;
}

export async function run(
  sql: string,
  args: unknown[] = []
): Promise<{ rowsAffected: number }> {
  const driver = await getDriver();
  return driver.execute(sql, args);
}

/* ----------------------------------- Schema ----------------------------------- */

const SCHEMA_STATEMENTS: DriverStatement[] = SCHEMA_SQL.split(";")
  .map((part) => part.trim())
  .filter((part) => part.length > 0)
  .filter((part) => !/^PRAGMA\s+journal_mode/i.test(part))
  .map((sql) => ({ sql }));

async function seed(driver: Driver) {
  const existing = await driver.query(
    "SELECT COUNT(*) AS count FROM recipes",
    []
  );

  if (Number(existing[0]?.count ?? 0) > 0) return;

  const statements: DriverStatement[] = [];

  for (const category of categories) {
    statements.push({
      sql: `INSERT INTO ingredient_categories (slug, name, icon, sort) VALUES (?, ?, ?, ?)
            ON CONFLICT(slug) DO UPDATE SET name = excluded.name, icon = excluded.icon, sort = excluded.sort`,
      args: [
        category.slug,
        category.name,
        category.icon,
        category.sort,
      ],
    });
  }

  for (const ingredient of ingredientCatalog) {
    statements.push({
      sql: `INSERT INTO ingredients (canonical, name, aliases, category, allergen, is_staple)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(canonical) DO UPDATE SET
              aliases = excluded.aliases, category = excluded.category,
              allergen = excluded.allergen, is_staple = excluded.is_staple`,
      args: [
        ingredient.canonical,
        ingredient.name,
        JSON.stringify(ingredient.aliases ?? []),
        ingredient.category,
        ingredient.allergen ?? null,
        ingredient.staple ? 1 : 0,
      ],
    });
  }

  for (const recipe of recipes) {
    statements.push({
      sql: `INSERT OR IGNORE INTO recipes (id, slug, name, description, image, cuisine, meal_types, dietary,
              prep_minutes, cook_minutes, difficulty, servings, calories, protein, carbs, fat, fibre,
              allergens, tips, substitutions, cost_band, est_cost_per_serving, is_published)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      args: [
        recipe.id,
        recipe.slug,
        recipe.name,
        recipe.description,
        recipe.image,
        recipe.cuisine,
        JSON.stringify(recipe.mealTypes),
        recipe.dietary,
        recipe.prepMinutes,
        recipe.cookMinutes,
        recipe.difficulty,
        recipe.servings,
        recipe.nutrition.calories,
        recipe.nutrition.protein,
        recipe.nutrition.carbs,
        recipe.nutrition.fat,
        recipe.nutrition.fibre,
        JSON.stringify(recipe.allergens),
        JSON.stringify(recipe.tips),
        JSON.stringify(recipe.substitutions),
        recipe.costBand,
        recipe.estCostPerServing,
      ],
    });

    for (const [index, ingredient] of recipe.ingredients.entries()) {
      statements.push({
        sql: `INSERT INTO recipe_ingredients (recipe_id, name, canonical, quantity, unit, note, optional, sort)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          recipe.id,
          ingredient.name,
          ingredient.canonical,
          ingredient.quantity,
          ingredient.unit,
          ingredient.note ?? null,
          ingredient.optional ? 1 : 0,
          index,
        ],
      });
    }

    for (const [index, step] of recipe.steps.entries()) {
      statements.push({
        sql: `INSERT INTO recipe_instructions (recipe_id, step, text, timer_minutes) VALUES (?, ?, ?, ?)`,
        args: [
          recipe.id,
          index + 1,
          step.text,
          step.timerMinutes ?? null,
        ],
      });
    }
  }

  await driver.executeMany(statements);
}

export async function ensureDb(): Promise<void> {
  if (globalForDb.__kmInit) return globalForDb.__kmInit;

  globalForDb.__kmInit = (async () => {
    const driver = await getDriver();
    await driver.executeMany(SCHEMA_STATEMENTS);
    await seed(driver);
  })().catch((error: unknown) => {
    globalForDb.__kmInit = undefined;
    throw error;
  });

  return globalForDb.__kmInit;
}
