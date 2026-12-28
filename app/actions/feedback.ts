"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { ensureDb, one, run } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import {
  FEEDBACK_ATTACHMENT_MAX_BYTES,
  isFeedbackCategory,
  isFeedbackPriority,
  isFeedbackStatus,
  feedbackStatusLabel,
} from "@/lib/feedback-constants";
import { RECIPE_IMAGE_TYPES, sniffImageType } from "@/lib/recipe-image";
import { fail, field, success, type ActionState } from "@/lib/action-utils";

type SessionUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;
type AdminGuard = { ok: true; user: SessionUser } | { ok: false; error: string };

async function requireAdminUser(): Promise<AdminGuard> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "You need to be logged in." };
  if (user.role !== "admin") return { ok: false, error: "Admin access is required for this action." };
  return { ok: true, user };
}

type ParsedAttachment = { mime: string; base64: string } | { error: string } | null;

async function parseAttachment(formData: FormData, key: string): Promise<ParsedAttachment> {
  const uploaded = formData.get(key);
  if (!(uploaded instanceof File) || uploaded.size === 0) return null;
  if (!(RECIPE_IMAGE_TYPES as readonly string[]).includes(uploaded.type)) {
    return { error: "Attachment must be a JPG, PNG, WebP or GIF image." };
  }
  if (uploaded.size > FEEDBACK_ATTACHMENT_MAX_BYTES) {
    return { error: "Attachment must be 2 MB or smaller." };
  }
  const bytes = new Uint8Array(await uploaded.arrayBuffer());
  const sniffed = sniffImageType(bytes);
  if (!sniffed || sniffed !== uploaded.type) {
    return { error: "Attachment is not a valid JPG, PNG, WebP or GIF image." };
  }
  return { mime: sniffed, base64: Buffer.from(bytes).toString("base64") };
}

function validateContent(formData: FormData): { ok: true; category: string; subject: string; description: string; priority: string } | { ok: false; error: string } {
  const category = field(formData, "category");
  const subject = field(formData, "subject");
  const description = field(formData, "description");
  const priority = field(formData, "priority") || "medium";
  if (!isFeedbackCategory(category)) return { ok: false, error: "Choose a feedback category." };
  if (subject.length < 3) return { ok: false, error: "Subject must be at least 3 characters." };
  if (subject.length > 120) return { ok: false, error: "Subject must be 120 characters or fewer." };
  if (description.length < 10) return { ok: false, error: "Description must be at least 10 characters." };
  if (description.length > 5000) return { ok: false, error: "Description must be 5,000 characters or fewer." };
  if (!isFeedbackPriority(priority)) return { ok: false, error: "Choose a valid priority." };
  return { ok: true, category, subject, description, priority };
}

export async function submitFeedbackAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await ensureDb();
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");

  const limit = await rateLimit(`feedback:submit:${user.id}`, 10, 60 * 60_000);
  if (!limit.ok) return fail(`Too many submissions. Try again in ${limit.retryAfter} seconds.`);

  const content = validateContent(formData);
  if (!content.ok) return fail(content.error);

  const duplicate = await one<{ id: string }>(
    `SELECT id FROM feedback_posts
      WHERE user_id = ? AND lower(subject) = ? AND merged_into IS NULL
        AND created_at >= datetime('now', '-1 day')`,
    [user.id, content.subject.toLowerCase()],
  );
  if (duplicate) return fail("You already sent feedback with this subject in the last 24 hours.");

  const attachment = await parseAttachment(formData, "attachment");
  if (attachment && "error" in attachment) return fail(attachment.error);

  const id = randomUUID();
  const now = new Date().toISOString();
  await run(
    `INSERT INTO feedback_posts (id, user_id, category, subject, description, priority, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'submitted', ?, ?)`,
    [id, user.id, content.category, content.subject, content.description, content.priority, now, now],
  );
  if (attachment) {
    await run(
      `INSERT INTO feedback_attachments (feedback_id, mime, data, created_at) VALUES (?, ?, ?, ?)`,
      [id, attachment.mime, attachment.base64, now],
    );
  }

  revalidatePath("/feedback");
  revalidatePath("/admin/feedback");
  return success("Feedback submitted. The KitchenMate team can now read it.");
}

export async function updateFeedbackAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await ensureDb();
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");

  const feedbackId = field(formData, "feedbackId");
  const post = await one<{ id: string; user_id: string; status: string; merged_into: string | null }>(
    "SELECT id, user_id, status, merged_into FROM feedback_posts WHERE id = ? AND user_id = ?",
    [feedbackId, user.id],
  );
  if (!post) return fail("Feedback not found.");
  if (post.merged_into) return fail("Merged feedback cannot be edited.");
  if (!["submitted", "under_review"].includes(post.status)) {
    return fail("This feedback can no longer be edited because the team has already processed it.");
  }

  const content = validateContent(formData);
  if (!content.ok) return fail(content.error);

  const attachment = await parseAttachment(formData, "attachment");
  if (attachment && "error" in attachment) return fail(attachment.error);
  const removeAttachment = Boolean(formData.get("removeAttachment"));

  await run(
    `UPDATE feedback_posts SET category = ?, subject = ?, description = ?, priority = ?, updated_at = ?
      WHERE id = ? AND user_id = ?`,
    [content.category, content.subject, content.description, content.priority, new Date().toISOString(), post.id, user.id],
  );

  if (attachment) {
    await run(
      `INSERT INTO feedback_attachments (feedback_id, mime, data, created_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(feedback_id) DO UPDATE SET mime = excluded.mime, data = excluded.data, created_at = excluded.created_at`,
      [post.id, attachment.mime, attachment.base64, new Date().toISOString()],
    );
  } else if (removeAttachment) {
    await run("DELETE FROM feedback_attachments WHERE feedback_id = ?", [post.id]);
  }

  revalidatePath("/feedback");
  revalidatePath("/admin/feedback");
  return success("Feedback updated.");
}

export async function deleteFeedbackAction(id: string): Promise<ActionState> {
  await ensureDb();
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  if (!id) return fail("Invalid feedback.");

  const post = await one<{ id: string; status: string; is_public: number; merged_into: string | null }>(
    "SELECT id, status, is_public, merged_into FROM feedback_posts WHERE id = ? AND user_id = ?",
    [id, user.id],
  );
  if (!post) return fail("Feedback not found.");
  if (post.merged_into) return fail("This feedback was merged into another suggestion and cannot be deleted here.");
  if (post.is_public) return fail("This suggestion is on the public board. Ask the team to remove it.");
  if (!["submitted", "under_review", "declined"].includes(post.status)) {
    return fail("This feedback is already being worked on. Ask the team to remove it.");
  }

  await run("DELETE FROM feedback_comments WHERE feedback_id = ?", [post.id]);
  await run("DELETE FROM feedback_votes WHERE feedback_id = ?", [post.id]);
  await run("DELETE FROM feedback_attachments WHERE feedback_id = ?", [post.id]);
  await run("DELETE FROM feedback_notifications WHERE feedback_id = ?", [post.id]);
  await run("DELETE FROM feedback_posts WHERE id = ? AND user_id = ?", [post.id, user.id]);

  revalidatePath("/feedback");
  revalidatePath("/admin/feedback");
  return success("Feedback deleted.");
}

export async function addFeedbackCommentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await ensureDb();
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");

  const feedbackId = field(formData, "feedbackId");
  const body = field(formData, "body");
  if (body.length < 2) return fail("Comment must be at least 2 characters.");
  if (body.length > 2000) return fail("Comment must be 2,000 characters or fewer.");

  const post = await one<{ id: string; merged_into: string | null }>(
    "SELECT id, merged_into FROM feedback_posts WHERE id = ? AND user_id = ?",
    [feedbackId, user.id],
  );
  if (!post) return fail("Feedback not found.");
  if (post.merged_into) return fail("This feedback was merged into another suggestion.");

  const limit = await rateLimit(`feedback:comment:${user.id}`, 30, 10 * 60_000);
  if (!limit.ok) return fail(`Too many comments. Try again in ${limit.retryAfter} seconds.`);

  await run(
    `INSERT INTO feedback_comments (id, feedback_id, user_id, is_admin, body, created_at)
     VALUES (?, ?, ?, 0, ?, ?)`,
    [randomUUID(), post.id, user.id, body, new Date().toISOString()],
  );

  revalidatePath("/feedback");
  revalidatePath("/admin/feedback");
  return success("Comment added.");
}

export async function submitBoardCommentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await ensureDb();
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");

  const feedbackId = field(formData, "feedbackId");
  const body = field(formData, "body");
  if (body.length < 2) return fail("Comment must be at least 2 characters.");
  if (body.length > 1000) return fail("Comment must be 1,000 characters or fewer.");

  const post = await one<{ id: string; is_public: number; merged_into: string | null }>(
    "SELECT id, is_public, merged_into FROM feedback_posts WHERE id = ?",
    [feedbackId],
  );
  if (!post || !post.is_public || post.merged_into) {
    return fail("This suggestion is not open for public comments.");
  }

  const limit = await rateLimit(`feedback:comment:${user.id}`, 30, 10 * 60_000);
  if (!limit.ok) return fail(`Too many comments. Try again in ${limit.retryAfter} seconds.`);

  await run(
    `INSERT INTO feedback_comments (id, feedback_id, user_id, is_admin, body, created_at)
     VALUES (?, ?, ?, 0, ?, ?)`,
    [randomUUID(), post.id, user.id, body, new Date().toISOString()],
  );

  revalidatePath("/feedback");
  revalidatePath("/admin/feedback");
  return success("Comment posted.");
}

export async function toggleSuggestionVoteAction(feedbackId: string): Promise<ActionState> {
  await ensureDb();
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  if (!feedbackId) return fail("Invalid suggestion.");

  const post = await one<{ id: string; is_public: number; merged_into: string | null }>(
    "SELECT id, is_public, merged_into FROM feedback_posts WHERE id = ?",
    [feedbackId],
  );
  if (!post || !post.is_public || post.merged_into) {
    return fail("This suggestion is not open for votes.");
  }

  const limit = await rateLimit(`feedback:vote:${user.id}`, 60, 10 * 60_000);
  if (!limit.ok) return fail(`Too many votes. Try again in ${limit.retryAfter} seconds.`);

  const existing = await one<{ feedback_id: string }>(
    "SELECT feedback_id FROM feedback_votes WHERE feedback_id = ? AND user_id = ?",
    [post.id, user.id],
  );
  if (existing) {
    await run("DELETE FROM feedback_votes WHERE feedback_id = ? AND user_id = ?", [post.id, user.id]);
    revalidatePath("/feedback");
    revalidatePath("/admin/feedback");
    return success("Upvote removed.");
  }

  await run(
    `INSERT INTO feedback_votes (feedback_id, user_id, created_at) VALUES (?, ?, ?)
     ON CONFLICT(feedback_id, user_id) DO NOTHING`,
    [post.id, user.id, new Date().toISOString()],
  );
  revalidatePath("/feedback");
  revalidatePath("/admin/feedback");
  return success("Upvote added.");
}

export async function markFeedbackUpdatesReadAction(): Promise<ActionState> {
  await ensureDb();
  const user = await getCurrentUser();
  if (!user) return fail("You need to be logged in.");
  await run(
    "UPDATE feedback_notifications SET read_at = COALESCE(read_at, ?) WHERE user_id = ? AND read_at IS NULL",
    [new Date().toISOString(), user.id],
  );
  revalidatePath("/feedback");
  revalidatePath("/", "layout");
  return success("Updates marked as read.");
}

/* ---------------------------------- admin ---------------------------------- */

async function notifyOwner(
  post: { id: string; user_id: string; subject: string },
  kind: "reply" | "status",
  title: string,
  body: string,
): Promise<void> {
  const now = new Date().toISOString();
  await run(
    `INSERT INTO feedback_notifications (id, user_id, feedback_id, kind, title, body, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [randomUUID(), post.user_id, post.id, kind, title, body, now],
  );
  await run(
    `INSERT INTO notifications (id, user_id, kind, title, body, link, dedupe_key, created_at)
     VALUES (?, ?, 'feedback', ?, ?, '/feedback', ?, ?)`,
    [randomUUID(), post.user_id, title, body, `feedback:${randomUUID()}`, now],
  );
}

export async function adminUpdateFeedbackAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await ensureDb();
  const guard = await requireAdminUser();
  if (!guard.ok) return fail(guard.error);

  const feedbackId = field(formData, "feedbackId");
  const status = field(formData, "status");
  if (!isFeedbackStatus(status)) return fail("Choose a valid status.");

  const post = await one<{
    id: string;
    user_id: string;
    subject: string;
    status: string;
    merged_into: string | null;
  }>("SELECT id, user_id, subject, status, merged_into FROM feedback_posts WHERE id = ?", [feedbackId]);
  if (!post) return fail("Feedback not found.");

  const isImportant = formData.get("isImportant") ? 1 : 0;
  const isPublic = post.merged_into ? 0 : formData.get("isPublic") ? 1 : 0;

  await run(
    `UPDATE feedback_posts SET status = ?, is_important = ?, is_public = ?, updated_at = ? WHERE id = ?`,
    [status, isImportant, isPublic, new Date().toISOString(), post.id],
  );

  if (status !== post.status) {
    const label = feedbackStatusLabel(status);
    await notifyOwner(
      post,
      "status",
      `Feedback status: ${label}`,
      `Your feedback "${post.subject}" is now "${label}".`,
    );
  }

  revalidatePath("/admin/feedback");
  revalidatePath("/feedback");
  return success("Feedback settings saved.");
}

export async function adminReplyFeedbackAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await ensureDb();
  const guard = await requireAdminUser();
  if (!guard.ok) return fail(guard.error);

  const feedbackId = field(formData, "feedbackId");
  const body = field(formData, "body");
  if (body.length < 2) return fail("Reply must be at least 2 characters.");
  if (body.length > 3000) return fail("Reply must be 3,000 characters or fewer.");

  const post = await one<{ id: string; user_id: string; subject: string; status: string }>(
    "SELECT id, user_id, subject, status FROM feedback_posts WHERE id = ?",
    [feedbackId],
  );
  if (!post) return fail("Feedback not found.");

  const now = new Date().toISOString();
  await run(
    `INSERT INTO feedback_comments (id, feedback_id, user_id, is_admin, body, created_at)
     VALUES (?, ?, ?, 1, ?, ?)`,
    [randomUUID(), post.id, guard.user.id, body, now],
  );
  if (post.status === "submitted") {
    await run("UPDATE feedback_posts SET status = 'under_review', updated_at = ? WHERE id = ?", [now, post.id]);
  }

  if (post.user_id !== guard.user.id) {
    const preview = body.length > 180 ? `${body.slice(0, 180)}…` : body;
    await notifyOwner(post, "reply", `New reply on "${post.subject}"`, preview);
  }

  revalidatePath("/admin/feedback");
  revalidatePath("/feedback");
  return success("Reply sent to the user.");
}

export async function adminMergeFeedbackAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await ensureDb();
  const guard = await requireAdminUser();
  if (!guard.ok) return fail(guard.error);

  const sourceId = field(formData, "sourceId");
  const targetId = field(formData, "targetId");
  if (!sourceId || !targetId) return fail("Choose a suggestion to merge into.");
  if (sourceId === targetId) return fail("Choose a different suggestion.");

  const source = await one<{ id: string; user_id: string; subject: string; merged_into: string | null }>(
    "SELECT id, user_id, subject, merged_into FROM feedback_posts WHERE id = ?",
    [sourceId],
  );
  const target = await one<{ id: string; subject: string; merged_into: string | null }>(
    "SELECT id, subject, merged_into FROM feedback_posts WHERE id = ?",
    [targetId],
  );
  if (!source) return fail("Suggestion not found.");
  if (!target) return fail("Merge target not found.");
  if (source.merged_into) return fail("This suggestion is already merged.");
  if (target.merged_into) return fail("The target suggestion is itself merged. Choose the main suggestion.");

  const now = new Date().toISOString();
  await run(
    `INSERT OR IGNORE INTO feedback_votes (feedback_id, user_id, created_at)
     SELECT ?, user_id, created_at FROM feedback_votes WHERE feedback_id = ?`,
    [target.id, source.id],
  );
  await run("DELETE FROM feedback_votes WHERE feedback_id = ?", [source.id]);
  await run("UPDATE feedback_comments SET feedback_id = ? WHERE feedback_id = ?", [target.id, source.id]);
  await run("UPDATE feedback_posts SET merged_into = ?, is_public = 0, updated_at = ? WHERE id = ?", [
    target.id,
    now,
    source.id,
  ]);
  await run(
    `INSERT INTO feedback_comments (id, feedback_id, user_id, is_admin, body, created_at)
     VALUES (?, ?, ?, 1, ?, ?)`,
    [randomUUID(), target.id, guard.user.id, `Merged duplicate suggestion: "${source.subject}"`, now],
  );

  if (source.user_id !== guard.user.id) {
    await notifyOwner(
      source,
      "status",
      `Your suggestion was merged`,
      `"${source.subject}" was marked as a duplicate of "${target.subject}". Its votes and comments moved to the main suggestion.`,
    );
  }

  revalidatePath("/admin/feedback");
  revalidatePath("/feedback");
  return success(`Merged "${source.subject}" into "${target.subject}".`);
}

export async function adminDeleteFeedbackAction(id: string): Promise<ActionState> {
  await ensureDb();
  const guard = await requireAdminUser();
  if (!guard.ok) return fail(guard.error);
  if (!id) return fail("Invalid feedback.");

  const post = await one<{ id: string; subject: string }>(
    "SELECT id, subject FROM feedback_posts WHERE id = ?",
    [id],
  );
  if (!post) return fail("Feedback not found.");

  await run("DELETE FROM feedback_comments WHERE feedback_id = ?", [post.id]);
  await run("DELETE FROM feedback_votes WHERE feedback_id = ?", [post.id]);
  await run("DELETE FROM feedback_attachments WHERE feedback_id = ?", [post.id]);
  await run("DELETE FROM feedback_notifications WHERE feedback_id = ?", [post.id]);
  await run("DELETE FROM feedback_posts WHERE id = ?", [post.id]);

  revalidatePath("/admin/feedback");
  revalidatePath("/feedback");
  return success(`Deleted "${post.subject}".`);
}
