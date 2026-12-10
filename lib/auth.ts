import { randomBytes, createHash, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { ensureDb, one, run } from "./db";
import { hashPassword, verifyPassword } from "./password";
import { getProfile, parseList, type Profile } from "./profile";

export { hashPassword, verifyPassword, getProfile, parseList };
export type { Profile };

const COOKIE_NAME = "km_session";
const SESSION_DAYS = 30;

export type SessionUser = {
  id: string;
  email: string;
  role: "user" | "admin";
  email_verified: number;
  display_name: string;
  avatar_url: string | null;
  created_at: string;
};

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: string): Promise<void> {
  await ensureDb();
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString();
  await run("INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)", [
    tokenHash(token),
    userId,
    expires,
  ]);
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (token) {
    await run("DELETE FROM sessions WHERE id = ?", [tokenHash(token)]);
  }
  store.delete(COOKIE_NAME);
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  await ensureDb();
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const user = await one<SessionUser>(
    `SELECT u.id, u.email, u.role, u.email_verified, u.created_at,
            p.display_name, p.avatar_url
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN user_profiles p ON p.user_id = u.id
      WHERE s.id = ? AND s.expires_at > ?`,
    [tokenHash(token), new Date().toISOString()],
  );
  return user ?? null;
}

export async function createUser(input: {
  email: string;
  password: string;
  displayName: string;
  role?: "user" | "admin";
}): Promise<{ id: string }> {
  await ensureDb();
  const id = randomUUID();
  await run("INSERT INTO users (id, email, password_hash, role) VALUES (?, ?, ?, ?)", [
    id,
    input.email.trim().toLowerCase(),
    hashPassword(input.password),
    input.role ?? "user",
  ]);
  await run("INSERT INTO user_profiles (user_id, display_name) VALUES (?, ?)", [
    id,
    input.displayName.trim(),
  ]);
  return { id };
}

export async function findUserByEmail(email: string) {
  return one<{ id: string; email: string; password_hash: string; role: "user" | "admin" }>(
    "SELECT id, email, password_hash, role FROM users WHERE email = ?",
    [email.trim().toLowerCase()],
  );
}

export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export async function createAuthToken(userId: string, kind: "reset" | "verify"): Promise<string> {
  const token = randomBytes(24).toString("hex");
  const minutes = kind === "reset" ? 60 : 60 * 24;
  await run(
    "INSERT INTO auth_tokens (id, user_id, kind, expires_at) VALUES (?, ?, ?, ?)",
    [tokenHash(token), userId, kind, new Date(Date.now() + minutes * 60000).toISOString()],
  );
  return token;
}

export async function consumeAuthToken(token: string, kind: "reset" | "verify") {
  await ensureDb();
  const row = await one<{ id: string; user_id: string; expires_at: string; used_at: string | null }>(
    "SELECT id, user_id, expires_at, used_at FROM auth_tokens WHERE id = ? AND kind = ?",
    [tokenHash(token), kind],
  );
  if (!row || row.used_at || row.expires_at < new Date().toISOString()) return null;
  await run("UPDATE auth_tokens SET used_at = ? WHERE id = ?", [new Date().toISOString(), row.id]);
  return row.user_id;
}

