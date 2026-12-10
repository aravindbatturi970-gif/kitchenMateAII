import { existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";

async function main() {
  const remote = process.env.DATABASE_URL?.trim();
  const dataDir = path.join(process.cwd(), "data");

  if (remote && !remote.startsWith("file:")) {
    console.log(`DATABASE_URL points to a remote database (${remote}). Nothing was deleted.`);
    console.log("Run the app or `bun scripts/reset-db.ts` with an explicit local DATABASE_URL to reseed a local file.");
  } else {
    const fileUrl = remote?.startsWith("file:") ? remote.slice("file:".length) : path.join(dataDir, "kitchenmate.db");
    mkdirSync(path.dirname(fileUrl), { recursive: true });
    for (const suffix of ["", "-wal", "-shm"]) {
      const file = `${fileUrl}${suffix}`;
      if (existsSync(file)) {
        rmSync(file);
        console.log(`Removed ${file}`);
      }
    }
  }

  const { ensureDb, all } = await import("../lib/db");
  await ensureDb();
  const recipes = await all<{ count: number }>("SELECT COUNT(*) AS count FROM recipes");
  const categories = await all<{ count: number }>("SELECT COUNT(*) AS count FROM ingredient_categories");
  const ingredients = await all<{ count: number }>("SELECT COUNT(*) AS count FROM ingredients");
  console.log(
    `Database ready: ${recipes[0]?.count ?? 0} recipes, ${ingredients[0]?.count ?? 0} catalogue ingredients, ${categories[0]?.count ?? 0} categories.`,
  );
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
