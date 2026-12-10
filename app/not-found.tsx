import Link from "next/link";
import { CookingPot } from "lucide-react";
import { Logo } from "@/components/logo";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <Link href="/">
        <Logo />
      </Link>
      <span className="mt-8 flex h-14 w-14 items-center justify-center rounded-full bg-brand-soft text-brand-strong dark:text-brand">
        <CookingPot size={26} aria-hidden />
      </span>
      <h1 className="mt-4 text-3xl">This page is not on the menu</h1>
      <p className="mt-2 max-w-md text-sm text-muted">
        The link may be old or the recipe may have been removed. Try the recipe library or head back to your
        dashboard.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Link href="/recipes" className="btn btn-primary">
          Browse recipes
        </Link>
        <Link href="/dashboard" className="btn btn-outline">
          Go to dashboard
        </Link>
      </div>
    </div>
  );
}
