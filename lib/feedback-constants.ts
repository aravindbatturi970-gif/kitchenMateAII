// Shared feedback rules. Safe to import from client and server.

export const FEEDBACK_CATEGORIES = [
  { value: "feature_request", label: "Feature request", hint: "Ask for a new feature." },
  { value: "bug_report", label: "Bug report", hint: "Report something that is broken." },
  { value: "ui_ux", label: "UI/UX suggestion", hint: "Improve how a screen looks or works." },
  { value: "service_complaint", label: "Service complaint", hint: "Tell us what went wrong." },
  { value: "recipe_suggestion", label: "Recipe suggestion", hint: "Suggest a recipe idea." },
  { value: "general", label: "General feedback", hint: "Share any other thought." },
] as const;

export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number]["value"];

export const FEEDBACK_STATUSES = [
  { value: "submitted", label: "Submitted", tone: "badge-neutral" },
  { value: "under_review", label: "Under Review", tone: "badge-warn" },
  { value: "planned", label: "Planned", tone: "badge-ok" },
  { value: "in_progress", label: "In Progress", tone: "badge-warn" },
  { value: "completed", label: "Completed", tone: "badge-ok" },
  { value: "declined", label: "Declined", tone: "badge-danger" },
] as const;

export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number]["value"];

export const FEEDBACK_PRIORITIES = [
  { value: "low", label: "Low", tone: "badge-neutral" },
  { value: "medium", label: "Medium", tone: "badge-neutral" },
  { value: "high", label: "High", tone: "badge-warn" },
  { value: "urgent", label: "Urgent", tone: "badge-danger" },
] as const;

export type FeedbackPriority = (typeof FEEDBACK_PRIORITIES)[number]["value"];

export const FEEDBACK_ATTACHMENT_MAX_BYTES = 2 * 1024 * 1024;

const CATEGORY_MAP = new Map<string, (typeof FEEDBACK_CATEGORIES)[number]>(
  FEEDBACK_CATEGORIES.map((item) => [item.value, item]),
);
const STATUS_MAP = new Map<string, (typeof FEEDBACK_STATUSES)[number]>(
  FEEDBACK_STATUSES.map((item) => [item.value, item]),
);
const PRIORITY_MAP = new Map<string, (typeof FEEDBACK_PRIORITIES)[number]>(
  FEEDBACK_PRIORITIES.map((item) => [item.value, item]),
);

export function isFeedbackCategory(value: string): value is FeedbackCategory {
  return CATEGORY_MAP.has(value);
}

export function isFeedbackStatus(value: string): value is FeedbackStatus {
  return STATUS_MAP.has(value);
}

export function isFeedbackPriority(value: string): value is FeedbackPriority {
  return PRIORITY_MAP.has(value);
}

export function feedbackCategoryLabel(value: string): string {
  return CATEGORY_MAP.get(value)?.label ?? "General feedback";
}

export function feedbackStatusLabel(value: string): string {
  return STATUS_MAP.get(value)?.label ?? "Submitted";
}

export function feedbackStatusTone(value: string): string {
  return STATUS_MAP.get(value)?.tone ?? "badge-neutral";
}

export function feedbackPriorityLabel(value: string): string {
  return PRIORITY_MAP.get(value)?.label ?? "Medium";
}

export function feedbackPriorityTone(value: string): string {
  return PRIORITY_MAP.get(value)?.tone ?? "badge-neutral";
}
