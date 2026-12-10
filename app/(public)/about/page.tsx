import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <div className="container-page max-w-3xl py-12">
      <p className="eyebrow">About</p>
      <h1 className="mt-2 text-4xl">A kitchen assistant that respects what you actually have</h1>
      <p className="mt-4 text-muted">
        KitchenMate AI exists for the moment you open the fridge with no plan. Instead of sending you shopping
        for a new recipe, it starts from your real inventory, your quantities, your allergies and the food that is
        about to spoil.
      </p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed">
        <section>
          <h2 className="text-xl">How the matching works</h2>
          <p className="mt-2 text-muted">
            Recipes are stored as structured data: every ingredient has a canonical name, quantity and unit.
            Aliases such as coriander/cilantro, capsicum/bell pepper and curd/yogurt are resolved to one
            ingredient. Quantities are compared in compatible units. Cook Now only includes recipes where every
            required ingredient is in stock; expired items are excluded.
          </p>
          <p className="mt-2 text-muted">
            Pantry staples are never assumed. You explicitly confirm items such as salt or oil, and only confirmed
            staples count as available.
          </p>
        </section>

        <section>
          <h2 className="text-xl">Where AI is used — and where it is not</h2>
          <p className="mt-2 text-muted">
            AI is used for photo ingredient recognition, turning spoken or typed ingredient lists into structured
            entries, and the cooking chat assistant. It does not decide whether a recipe is safe or possible for
            you: that decision is deterministic and transparent.
          </p>
          <p className="mt-2 text-muted">
            AI features call a server-side model with a key that is never exposed to your browser. If no key is
            configured, the app says so and keeps the rest of its features working.
          </p>
        </section>

        <section>
          <h2 className="text-xl">What we will not do</h2>
          <ul className="mt-2 space-y-2 text-muted">
            {[
              "Invent testimonials, ratings or user numbers.",
              "Claim exact grocery prices or medical nutrition advice.",
              "Silently add ingredients you did not confirm.",
              "Treat a photographed ingredient's quantity as fact.",
            ].map((item) => (
              <li key={item} className="flex gap-2">
                <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-brand" aria-hidden />
                {item}
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="text-xl">Your data</h2>
          <p className="mt-2 text-muted">
            Your inventory, preferences, favourites, plans and history belong to your account. Every database
            query is scoped to the signed-in user, and deleting your account removes that data. See the{" "}
            <Link href="/privacy" className="link-underline font-semibold text-ink">
              Privacy Policy
            </Link>{" "}
            for details.
          </p>
        </section>
      </div>

      <div className="mt-8 flex gap-2">
        <Link href="/register" className="btn btn-primary">
          Create an account
        </Link>
        <Link href="/contact" className="btn btn-outline">
          Contact us
        </Link>
      </div>
    </div>
  );
}
