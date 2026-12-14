"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { getCurrentUser, isValidEmail } from "@/lib/auth";
import { ensureDb, run } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { fail, field, success, type ActionState } from "@/lib/action-utils";

export async function submitContactMessageAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await ensureDb();
  const store = await headers();
  const ip = store.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const limit = await rateLimit(`contact:${ip}`, 5, 30 * 60_000);
  if (!limit.ok) return fail(`Too many messages. Try again in ${limit.retryAfter} seconds.`);

  const name = field(formData, "name");
  const email = field(formData, "email");
  const message = field(formData, "message");
  if (name.length < 2) return fail("Please add your name.");
  if (!isValidEmail(email)) return fail("Please add a valid email address.");
  if (message.length < 10) return fail("Please describe your question in at least 10 characters.");
  if (message.length > 2000) return fail("Please keep messages under 2,000 characters.");

  const user = await getCurrentUser();
  await run("INSERT INTO user_feedback (id, user_id, message) VALUES (?, ?, ?)", [
    randomUUID(),
    user?.id ?? null,
    `Contact form — ${name} <${email}>\n\n${message}`,
  ]);

  return success(
    "Message saved. It is now visible in the KitchenMate admin inbox. This installation does not send email, so replies are not automatic.",
  );
}
