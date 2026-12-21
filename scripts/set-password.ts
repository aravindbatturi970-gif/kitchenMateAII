import { ensureDb, one, run } from "../lib/db";
import { hashPassword } from "../lib/password";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  const password = process.argv[3];

  if (!email || !password) {
    console.error(
      "Usage: bun scripts/set-password.ts you@example.com 'NewStrongPass123'"
    );
    process.exit(1);
  }

  if (password.length < 8) {
    console.error("Password must be at least 8 characters long.");
    process.exit(1);
  }

  await ensureDb();

  const existing = await one<{ id: string; email: string; role: string }>(
    "SELECT id, email, role FROM users WHERE email = ?",
    [email]
  );

  if (!existing) {
    console.error(`No account found for ${email}.`);
    console.error("Create one first with scripts/make-admin.ts.");
    process.exit(1);
  }

  await run("UPDATE users SET password_hash = ? WHERE id = ?", [
    hashPassword(password),
    existing.id,
  ]);
  await run("DELETE FROM sessions WHERE user_id = ?", [existing.id]);

  console.log(`Password changed for ${existing.email} (role: ${existing.role}).`);
  console.log("All existing logins for this account were signed out.");
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
