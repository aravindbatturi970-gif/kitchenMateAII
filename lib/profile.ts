import { one } from "./db";

export type Profile = {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  country: string | null;
  diet: string;
  allergies: string;
  custom_allergens: string;
  pantry_staples: string;
  missing_limit: number;
  currency: string;
  theme: string;
  budget_meal: number | null;
  budget_day: number | null;
  budget_week: number | null;
  notify_expiry: number;
  notify_low_stock: number;
  notify_meal: number;
  notify_shopping: number;
  notify_recipes: number;
  voice_language: string;
  updated_at: string;
};

export async function getProfile(userId: string): Promise<Profile | null> {
  return one<Profile>("SELECT * FROM user_profiles WHERE user_id = ?", [userId]);
}

export function parseList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}
