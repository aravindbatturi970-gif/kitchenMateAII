import type { Metadata } from "next";
import Link from "next/link";
import { Palette, UserRound } from "lucide-react";
import { requireUser } from "@/lib/guards";
import { getProfile } from "@/lib/auth";
import { aiStatus } from "@/lib/ai";
import { SettingsForm } from "@/components/settings-form";
import { ThemeToggle } from "@/components/theme-toggle";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  const status = aiStatus();
  if (!profile) return null;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header>
        <p className="eyebrow">Account</p>
        <h1 className="mt-1 text-3xl">Settings</h1>
        <p className="mt-1 text-sm text-muted">
          Preferences here change recipe matching, warnings and the assistant&apos;s context.
        </p>
      </header>

      <section className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft text-brand-strong dark:text-brand">
            <Palette size={17} aria-hidden />
          </span>
          <div>
            <p className="text-sm font-semibold">Appearance</p>
            <p className="text-xs text-muted">Light, dark or follow your device. Saved to your profile.</p>
          </div>
        </div>
        <ThemeToggle initial={profile.theme} />
      </section>

      <section className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft text-brand-strong dark:text-brand">
            <UserRound size={17} aria-hidden />
          </span>
          <div>
            <p className="text-sm font-semibold">Profile & security</p>
            <p className="text-xs text-muted">
              {user.email} · {user.email_verified ? "verified" : "not verified"} · role: {user.role}
            </p>
          </div>
        </div>
        <Link href="/profile" className="btn btn-outline btn-sm">
          Edit profile
        </Link>
      </section>

      <SettingsForm
        profile={{
          diet: profile.diet,
          allergies: profile.allergies,
          custom_allergens: profile.custom_allergens,
          pantry_staples: profile.pantry_staples,
          missing_limit: Number(profile.missing_limit),
          currency: profile.currency,
          budget_meal: profile.budget_meal,
          budget_day: profile.budget_day,
          budget_week: profile.budget_week,
          voice_language: profile.voice_language,
          notify_expiry: Number(profile.notify_expiry),
          notify_low_stock: Number(profile.notify_low_stock),
          notify_meal: Number(profile.notify_meal),
          notify_shopping: Number(profile.notify_shopping),
          notify_recipes: Number(profile.notify_recipes),
        }}
      />

      <section className="card p-4">
        <p className="text-sm font-semibold">AI services</p>
        <p className="mt-1 text-xs text-muted">
          {status.configured
            ? `Connected. Chat and vision use ${status.model} through the server.`
            : "Not configured. Add OPENAI_API_KEY on the server to enable photo recognition and the cooking assistant. Inventory, matching, planning and shopping work without it."}
        </p>
      </section>
    </div>
  );
}
