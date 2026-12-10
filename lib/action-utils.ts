export type ActionState = {
  ok: boolean;
  message: string;
  link?: string;
  warning?: string;
} | null;

export function fail(message: string): ActionState {
  return { ok: false, message };
}

export function success(message: string, extra: { link?: string; warning?: string } = {}): ActionState {
  return { ok: true, message, ...extra };
}

export function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export function fields(formData: FormData, key: string): string[] {
  return formData
    .getAll(key)
    .map((value) => (typeof value === "string" ? value.trim() : ""))
    .filter(Boolean);
}

export function numericField(formData: FormData, key: string): number | null {
  const raw = field(formData, key);
  if (!raw) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}
