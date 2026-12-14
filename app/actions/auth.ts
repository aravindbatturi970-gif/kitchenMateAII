"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import {
  consumeAuthToken,
  createAuthToken,
  createSession,
  createUser,
  destroySession,
  findUserByEmail,
  getCurrentUser,
  hashPassword,
  isValidEmail,
  normaliseEmail,
  verifyPassword,
} from "@/lib/auth";
import { ensureDb, one, run } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { fail, field, success, type ActionState } from "@/lib/action-utils";

async function clientIp(): Promise<string> {
  const store = await headers();
  return store.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

export async function registerAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await ensureDb();
  const displayName = field(formData, "displayName");
  const email = normaliseEmail(field(formData, "email"));
  const password = field(formData, "password");
  const confirm = field(formData, "confirmPassword");

  if (displayName.length < 2) return fail("Please enter your name (at least 2 characters).");
  if (!isValidEmail(email)) return fail("Please enter a valid email address.");
  if (password.length < 8) return fail("Password must be at least 8 characters long.");
  if (password !== confirm) return fail("Passwords do not match.");

  const limit = await rateLimit(`register:${await clientIp()}`, 10, 15 * 60_000);
  if (!limit.ok) return fail(`Too many sign-up attempts. Try again in ${limit.retryAfter} seconds.`);

  const existing = await findUserByEmail(email);
  if (existing) return fail("An account with this email already exists. Try logging in instead.");

  const { id } = await createUser({ email, password, displayName });
  await createSession(id);
  redirect("/dashboard");
}

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await ensureDb();
  const email = normaliseEmail(field(formData, "email"));
  const password = field(formData, "password");
  if (!email || !password) return fail("Enter your email and password.");

  const limit = await rateLimit(`login:${email}:${await clientIp()}`, 8, 10 * 60_000);
  if (!limit.ok) return fail(`Too many login attempts. Try again in ${limit.retryAfter} seconds.`);

  const user = await findUserByEmail(email);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return fail("Incorrect email or password.");
  }
  await createSession(user.id);
  redirect("/dashboard");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/");
}

export async function requestPasswordResetAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await ensureDb();
  const email = normaliseEmail(field(formData, "email"));
  if (!isValidEmail(email)) return fail("Please enter a valid email address.");

  const limit = await rateLimit(`reset:${await clientIp()}`, 6, 15 * 60_000);
  if (!limit.ok) return fail(`Too many reset attempts. Try again in ${limit.retryAfter} seconds.`);

  const user = await findUserByEmail(email);
  if (!user) {
    return success("If an account exists for that email, a password reset link has been created.");
  }
  const token = await createAuthToken(user.id, "reset");
  const link = `/reset-password?token=${token}`;
  return success(
    "Reset link generated. Email delivery is not connected on this installation, so use the link below.",
    { link },
  );
}

export async function resetPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await ensureDb();
  const token = field(formData, "token");
  const password = field(formData, "password");
  const confirm = field(formData, "confirmPassword");
  if (!token) return fail("This reset link is invalid. Request a new one.");
  if (password.length < 8) return fail("Password must be at least 8 characters long.");
  if (password !== confirm) return fail("Passwords do not match.");

  const userId = await consumeAuthToken(token, "reset");
  if (!userId) return fail("This reset link has expired or was already used. Request a new one.");

  await run("UPDATE users SET password_hash = ? WHERE id = ?", [hashPassword(password), userId]);
  await run("DELETE FROM sessions WHERE user_id = ?", [userId]);
  return success("Your password has been updated. You can log in with the new password.", {
    link: "/login",
  });
}

export async function verifyEmailAction(token: string): Promise<{ ok: boolean; message: string }> {
  await ensureDb();
  const userId = await consumeAuthToken(token, "verify");
  if (!userId) {
    return { ok: false, message: "This verification link is invalid or has expired." };
  }
  await run("UPDATE users SET email_verified = 1 WHERE id = ?", [userId]);
  return { ok: true, message: "Your email address has been verified." };
}

export async function requestEmailVerificationAction(): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  if (user.email_verified) return success("Your email address is already verified.");
  const token = await createAuthToken(user.id, "verify");
  return success(
    "Verification link generated. Email delivery is not connected on this installation, so use the link below.",
    { link: `/verify-email?token=${token}` },
  );
}

export async function updateProfileAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  const displayName = field(formData, "displayName");
  const bio = field(formData, "bio");
  const country = field(formData, "country");
  const avatar = field(formData, "avatar");

  if (displayName.length < 2) return fail("Please enter a name with at least 2 characters.");
  if (bio.length > 500) return fail("Bio must be 500 characters or fewer.");
  if (avatar) {
    if (!/^data:image\/(png|jpeg|webp);base64,/.test(avatar)) {
      return fail("Profile picture must be a PNG, JPEG or WebP image.");
    }
    if (avatar.length > 700_000) return fail("Profile picture is too large. Choose an image under 500 KB.");
  }

  await run(
    `UPDATE user_profiles SET display_name = ?, bio = ?, country = ?,
       avatar_url = COALESCE(NULLIF(?, ''), avatar_url), updated_at = ? WHERE user_id = ?`,
    [displayName, bio || null, country || null, avatar, new Date().toISOString(), user.id],
  );
  revalidatePath("/profile");
  revalidatePath("/", "layout");
  return success("Profile updated.");
}

export async function removeAvatarAction(): Promise<void> {
  const user = await getCurrentUser();
  if (!user) return;
  await run("UPDATE user_profiles SET avatar_url = NULL WHERE user_id = ?", [user.id]);
  revalidatePath("/profile");
}

export async function changePasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  const current = field(formData, "currentPassword");
  const next = field(formData, "newPassword");
  const confirm = field(formData, "confirmPassword");
  if (next.length < 8) return fail("New password must be at least 8 characters long.");
  if (next !== confirm) return fail("New passwords do not match.");

  const stored = await one<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = ?", [user.id]);
  if (!stored || !verifyPassword(current, stored.password_hash)) return fail("Current password is incorrect.");

  await run("UPDATE users SET password_hash = ? WHERE id = ?", [hashPassword(next), user.id]);
  return success("Password changed successfully.");
}

export async function setThemeAction(theme: string): Promise<void> {
  if (!["light", "dark", "system"].includes(theme)) return;
  const user = await getCurrentUser();
  if (!user) return;
  await run("UPDATE user_profiles SET theme = ?, updated_at = ? WHERE user_id = ?", [
    theme,
    new Date().toISOString(),
    user.id,
  ]);
}

export async function deleteAccountAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  const password = field(formData, "password");
  const confirmation = field(formData, "confirmation");
  if (confirmation !== "DELETE") return fail('Type DELETE in the confirmation box to continue.');

  const stored = await one<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = ?", [user.id]);
  if (!stored || !verifyPassword(password, stored.password_hash)) return fail("Password is incorrect.");

  await run("DELETE FROM users WHERE id = ?", [user.id]);
  await destroySession();
  redirect("/?account=deleted");
}
