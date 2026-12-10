"use client";

import { useActionState } from "react";
import { CalendarClock, Mic, ShieldCheck, Wallet } from "lucide-react";
import { savePreferencesAction } from "@/app/actions/prefs";
import { FormMessage, SubmitButton } from "@/components/ui";
import { ALLERGEN_OPTIONS, COMMON_STAPLES, DIET_OPTIONS } from "@/lib/constants";

const EXTRA_STAPLES = [
  "garam masala",
  "red chilli powder",
  "coriander powder",
  "asafoetida",
  "fenugreek seed",
  "curry leaf",
  "bay leaf",
  "sugar",
  "jaggery",
  "vinegar",
  "soy sauce",
];

const CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED"];
const LANGUAGES = [
  { value: "en-IN", label: "English (India)" },
  { value: "en-US", label: "English (US)" },
  { value: "en-GB", label: "English (UK)" },
  { value: "hi-IN", label: "Hindi (हिन्दी)" },
  { value: "te-IN", label: "Telugu (తెలుగు)" },
];

export function SettingsForm({
  profile,
}: {
  profile: {
    diet: string;
    allergies: string;
    custom_allergens: string;
    pantry_staples: string;
    missing_limit: number;
    currency: string;
    budget_meal: number | null;
    budget_day: number | null;
    budget_week: number | null;
    voice_language: string;
    notify_expiry: number;
    notify_low_stock: number;
    notify_meal: number;
    notify_shopping: number;
    notify_recipes: number;
  };
}) {
  const [state, formAction] = useActionState(savePreferencesAction, null);

  let allergies: string[] = [];
  let customAllergens: string[] = [];
  let pantry: string[] = [];
  try {
    allergies = JSON.parse(profile.allergies);
    customAllergens = JSON.parse(profile.custom_allergens);
  } catch {
    allergies = [];
  }
  try {
    pantry = JSON.parse(profile.pantry_staples);
  } catch {
    pantry = [];
  }

  const stapleOptions = [...new Set([...COMMON_STAPLES, ...EXTRA_STAPLES])];
  const customPantry = pantry.filter((item) => !stapleOptions.includes(item));

  return (
    <form action={formAction} className="space-y-5">
      <section className="card p-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <ShieldCheck size={18} aria-hidden /> Diet & allergies
        </h2>
        <p className="mt-1 text-xs text-muted">
          These are enforced in recipe matching — incompatible recipes are removed from your suggestions, not
          just hidden behind a filter.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="diet">
              Dietary preference
            </label>
            <select id="diet" name="diet" className="select" defaultValue={profile.diet}>
              {DIET_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-muted">
              Vegan sees only vegan recipes. Vegetarian sees vegetarian and vegan. Eggetarian also sees egg dishes.
            </p>
          </div>

          <fieldset>
            <legend className="label">Declared allergies</legend>
            <div className="grid grid-cols-2 gap-1.5">
              {ALLERGEN_OPTIONS.map((allergen) => (
                <label key={allergen} className="flex items-center gap-2 rounded-lg border border-line bg-surface-2 px-2 py-1.5 text-xs capitalize">
                  <input
                    type="checkbox"
                    name="allergies"
                    value={allergen}
                    defaultChecked={allergies.includes(allergen)}
                    className="h-3.5 w-3.5 accent-[var(--brand)]"
                  />
                  {allergen}
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="mt-3">
          <label className="label" htmlFor="customAllergens">
            Other allergens (comma separated)
          </label>
          <input
            id="customAllergens"
            name="customAllergens"
            className="input"
            defaultValue={customAllergens.join(", ")}
            placeholder="e.g. sesame, mustard"
          />
        </div>
      </section>

      <section className="card p-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Wallet size={18} aria-hidden /> Recommendations & budget
        </h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="missingLimit">
              Almost Ready missing-ingredient limit: {profile.missing_limit}
            </label>
            <input
              id="missingLimit"
              name="missingLimit"
              type="range"
              min="0"
              max="6"
              step="1"
              defaultValue={profile.missing_limit}
              className="w-full accent-[var(--brand)]"
            />
            <p className="text-xs text-muted">Recipes with more missing items are excluded from Almost Ready.</p>
          </div>
          <div>
            <label className="label" htmlFor="currency">
              Currency
            </label>
            <select id="currency" name="currency" className="select" defaultValue={profile.currency}>
              {CURRENCIES.map((currency) => (
                <option key={currency} value={currency}>
                  {currency}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {[
            { name: "budgetMeal", label: "Budget per meal", value: profile.budget_meal },
            { name: "budgetDay", label: "Budget per day", value: profile.budget_day },
            { name: "budgetWeek", label: "Budget per week", value: profile.budget_week },
          ].map((field) => (
            <div key={field.name}>
              <label className="label" htmlFor={field.name}>
                {field.label}
              </label>
              <input
                id={field.name}
                name={field.name}
                type="number"
                min="0"
                step="1"
                className="input"
                defaultValue={field.value ?? ""}
                placeholder="No limit"
              />
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">
          Recipe costs are estimates and vary by location and store. KitchenMate never fetches live grocery prices.
        </p>
      </section>

      <section id="pantry" className="card scroll-mt-20 p-5">
        <h2 className="text-lg font-semibold">Confirmed pantry staples</h2>
        <p className="mt-1 text-xs text-muted">
          Recipe matching only treats these as available without being in your inventory. Nothing is assumed by
          default.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {stapleOptions.map((staple) => (
            <label key={staple} className="flex items-center gap-2 rounded-lg border border-line bg-surface-2 px-2 py-1.5 text-xs capitalize">
              <input
                type="checkbox"
                name="pantryStaples"
                value={staple}
                defaultChecked={pantry.includes(staple)}
                className="h-3.5 w-3.5 accent-[var(--brand)]"
              />
              {staple}
            </label>
          ))}
        </div>
        <div className="mt-3">
          <label className="label" htmlFor="customPantry">
            Other staples (comma separated)
          </label>
          <input id="customPantry" name="customPantry" className="input" defaultValue={customPantry.join(", ")} />
        </div>
      </section>

      <section className="card p-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Mic size={18} aria-hidden /> Voice input
        </h2>
        <div className="mt-3 max-w-xs">
          <label className="label" htmlFor="voiceLanguage">
            Speech recognition language
          </label>
          <select id="voiceLanguage" name="voiceLanguage" className="select" defaultValue={profile.voice_language}>
            {LANGUAGES.map((language) => (
              <option key={language.value} value={language.value}>
                {language.label}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-muted">
            Uses your browser&apos;s speech recognition. Support for a language depends on the browser and device.
          </p>
        </div>
      </section>

      <section id="notifications" className="card scroll-mt-20 p-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <CalendarClock size={18} aria-hidden /> Notifications
        </h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {[
            { name: "notifyExpiry", label: "Ingredients nearing expiry or expired", checked: profile.notify_expiry },
            { name: "notifyLowStock", label: "Low-stock ingredients", checked: profile.notify_low_stock },
            { name: "notifyMeal", label: "Today's meal plan reminders", checked: profile.notify_meal },
            { name: "notifyShopping", label: "Shopping list reminders", checked: profile.notify_shopping },
            { name: "notifyRecipes", label: "New recipes ready to cook", checked: profile.notify_recipes },
          ].map((option) => (
            <label key={option.name} className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-2 px-3 py-2 text-sm">
              {option.label}
              <input
                type="checkbox"
                name={option.name}
                defaultChecked={Boolean(option.checked)}
                className="h-4 w-4 accent-[var(--brand)]"
              />
            </label>
          ))}
        </div>
      </section>

      <div className="sticky bottom-20 z-10 lg:bottom-4">
        <div className="card flex flex-wrap items-center justify-between gap-3 p-3">
          <FormMessage state={state} />
          <SubmitButton className="btn btn-primary ml-auto">Save preferences</SubmitButton>
        </div>
      </div>
    </form>
  );
}
