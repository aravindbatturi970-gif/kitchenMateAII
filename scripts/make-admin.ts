import { randomBytes, randomUUID } from "node:crypto";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) {
    console.error("Usage: bun scripts/make-admin.ts you@example.com [password]");
    process.exit(1);
  }

  const { ensureDb, one, run } = await import("../lib/db");
  const { hashPassword } = await import("../lib/password");
  await ensureDb();

  const existing = await one<{ id: string; email: string; role: string }>(
    "SELECT id, email, role FROM users WHERE email = ?",
    [email],
  );

  if (existing) {
    await run("UPDATE users SET role = 'admin' WHERE id = ?", [existing.id]);
    console.log(`Promoted ${existing.email} to admin (was ${existing.role}).`);
    process.exit(0);
  }

  const password = process.argv[3] ?? randomBytes(8).toString("hex");
  const id = randomUUID();
  await run("INSERT INTO users (id, email, password_hash, role, email_verified) VALUES (?, ?, ?, 'admin', 1)", [
    id,
    email,
    hashPassword(password),
  ]);
  await run("INSERT INTO user_profiles (user_id, display_name) VALUES (?, ?)", [id, "Administrator"]);
  console.log(`Created admin account ${email}.`);
  console.log(`One-time password: ${password}`);
  console.log("Log in and change this password from your profile page.");
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
