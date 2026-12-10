import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Terms of Service" };

const SECTIONS = [
  {
    title: "The service",
    body: "KitchenMate AI helps you track ingredients and suggests recipes based on the data you enter. You are responsible for keeping that data accurate, especially quantities, allergens and expiry dates.",
  },
  {
    title: "Estimates, not guarantees",
    body: "Nutrition values, costs and cooking times are estimates. Grocery prices vary by location and store. Nutrition information is not medical advice. Always verify allergen labels and food safety requirements yourself.",
  },
  {
    title: "AI features",
    body: "Photo recognition and the cooking assistant can be wrong. Their output is a suggestion that you review before saving or acting on. Never rely on the assistant for allergy or medical decisions.",
  },
  {
    title: "Your account",
    body: "Keep your password secure and do not share your account. You are responsible for activity performed with your credentials. Accounts may be removed for abuse or attempts to access other users' data.",
  },
  {
    title: "Acceptable use",
    body: "Do not use the service to upload unlawful content, attempt to breach access controls, overload the AI endpoints, or scrape the recipe database at scale.",
  },
  {
    title: "Availability",
    body: "This application is provided as-is. AI features depend on a third-party model provider and may be unavailable or rate limited. The core inventory and matching features continue to work without AI.",
  },
  {
    title: "Termination",
    body: "You can delete your account at any time from your profile. Deleting your account permanently removes your kitchen data.",
  },
  {
    title: "Changes",
    body: "These terms may change as the product evolves. Continued use after a material change means you accept the updated terms.",
  },
];

export default function TermsPage() {
  return (
    <div className="container-page max-w-3xl py-12">
      <p className="eyebrow">Legal</p>
      <h1 className="mt-2 text-4xl">Terms of Service</h1>
      <p className="mt-2 text-sm text-muted">Last updated: {new Date().toLocaleDateString(undefined, { month: "long", year: "numeric" })}</p>

      <div className="mt-8 space-y-7 text-sm leading-relaxed">
        {SECTIONS.map((section) => (
          <section key={section.title}>
            <h2 className="text-xl">{section.title}</h2>
            <p className="mt-2 text-muted">{section.body}</p>
          </section>
        ))}
      </div>

      <p className="mt-8 text-sm text-muted">
        See also our <Link href="/privacy" className="link-underline">Privacy Policy</Link> or{" "}
        <Link href="/contact" className="link-underline">contact us</Link>.
      </p>
    </div>
  );
}
