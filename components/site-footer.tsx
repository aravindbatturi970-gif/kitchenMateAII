import Link from "next/link";
import { LogoMark } from "./logo";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-line bg-card/60">
      <div className="container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3">
          <span className="flex items-center gap-2.5">
            <LogoMark size={34} />
            <span className="text-base font-bold">
              KitchenMate <span className="text-brand">AI</span>
            </span>
          </span>
          <p className="max-w-xs text-sm text-muted">
            Your Kitchen. Your Ingredients. Endless Possibilities. Turn what you already own into meals
            worth looking forward to.
          </p>
        </div>

        <div>
          <h3 className="mb-3 text-sm font-semibold">Product</h3>
          <ul className="space-y-2 text-sm text-muted">
            <li><Link href="/recipes" className="hover:text-brand">Recipe library</Link></li>
            <li><Link href="/register" className="hover:text-brand">Create an account</Link></li>
            <li><Link href="/login" className="hover:text-brand">Log in</Link></li>
            <li><Link href="/#how-it-works" className="hover:text-brand">How it works</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="mb-3 text-sm font-semibold">Company</h3>
          <ul className="space-y-2 text-sm text-muted">
            <li><Link href="/about" className="hover:text-brand">About</Link></li>
            <li><Link href="/contact" className="hover:text-brand">Contact</Link></li>
            <li><Link href="/privacy" className="hover:text-brand">Privacy Policy</Link></li>
            <li><Link href="/terms" className="hover:text-brand">Terms of Service</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="mb-3 text-sm font-semibold">Good to know</h3>
          <ul className="space-y-2 text-sm text-muted">
            <li>Nutrition values are estimates, not medical advice.</li>
            <li>Grocery costs vary by location and store.</li>
            <li>Always check allergens and cross-contamination risk.</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-line">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} KitchenMate AI. Built for home cooks.</p>
          <p>Recipe matching is deterministic and based on the inventory you confirm.</p>
        </div>
      </div>
    </footer>
  );
}
