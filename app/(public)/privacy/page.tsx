import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Privacy Policy" };

const SECTIONS = [
  {
    title: "What we store",
    body: [
      "Account details: your email address, a salted scrypt password hash, display name, optional profile picture, bio and country.",
      "Kitchen data: ingredients, quantities, expiry dates, pantry staples, shopping lists, meal plans, favourites and cooking history you create.",
      "Preferences: diet, declared allergies, budgets, notification settings and theme.",
      "Usage data needed to run the app: sessions, recipe views, recipe error reports and contact messages.",
    ],
  },
  {
    title: "How it is used",
    body: [
      "Only to run your account: matching recipes against your inventory, generating lists and plans, and showing notifications you enabled.",
      "We do not sell data, build advertising profiles, or share your inventory with other users.",
    ],
  },
  {
    title: "AI processing",
    body: [
      "When you use photo scanning or the cooking assistant, the relevant photo or chat text is sent from our server to the configured AI provider. This only happens when you choose to use those features.",
      "Voice recognition runs in your browser using your browser's speech service; the transcript is then processed by our server to extract ingredients.",
      "Photos are not stored in your inventory or gallery; only the ingredient names you confirm are saved.",
    ],
  },
  {
    title: "Cookies and sessions",
    body: [
      "A single httpOnly session cookie keeps you logged in. In production it is marked Secure and SameSite=Lax.",
      "Theme preference is stored in your browser's local storage. Assistant chat history is stored locally in your browser and can be cleared from the chat screen.",
    ],
  },
  {
    title: "Security",
    body: [
      "Passwords are stored only as salted scrypt hashes. Every inventory, preference, favourite, plan and shopping query is scoped to the signed-in account. Admin pages require an admin role both in the page and in the mutation actions.",
      "AI keys and database credentials live in server environment variables and are never sent to the browser.",
    ],
  },
  {
    title: "Retention and deletion",
    body: [
      "Data stays until you delete it or delete your account. Deleting your account removes your inventory, preferences, favourites, plans, history and sessions.",
      "Contact messages are kept in the admin inbox until reviewed and removed.",
    ],
  },
  {
    title: "Your choices",
    body: [
      "You can edit or delete ingredients, lists and history at any time, change your theme, disable notification categories, and delete your account from the profile page.",
      "For any privacy request, use the contact form.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="container-page max-w-3xl py-12">
      <p className="eyebrow">Legal</p>
      <h1 className="mt-2 text-4xl">Privacy Policy</h1>
      <p className="mt-2 text-sm text-muted">Last updated: {new Date().toLocaleDateString(undefined, { month: "long", year: "numeric" })}</p>

      <div className="mt-8 space-y-7 text-sm leading-relaxed">
        {SECTIONS.map((section) => (
          <section key={section.title}>
            <h2 className="text-xl">{section.title}</h2>
            {section.body.map((paragraph) => (
              <p key={paragraph} className="mt-2 text-muted">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </div>

      <p className="mt-8 text-sm text-muted">
        Questions? Use the{" "}
        <Link href="/contact" className="link-underline font-semibold text-ink">
          contact form
        </Link>
        . See also our <Link href="/terms" className="link-underline">Terms of Service</Link>.
      </p>
    </div>
  );
}
