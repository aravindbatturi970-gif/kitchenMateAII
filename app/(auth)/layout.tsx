import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { Logo } from "@/components/logo";

export const dynamic = "force-dynamic";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden lg:block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/hero-kitchen.jpg"
          alt="Fresh ingredients on a kitchen counter"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#082118]/90 via-[#0e3a26]/80 to-[#1a7a4c]/60" />
        <div className="relative flex h-full flex-col justify-between p-10 text-white">
          <Link href="/" aria-label="KitchenMate AI home" className="inline-flex">
            <span className="rounded-2xl bg-white/10 p-1 backdrop-blur">
              <Logo />
            </span>
          </Link>
          <div>
            <h2 className="max-w-md text-4xl leading-tight">
              Your Kitchen. Your Ingredients. Endless Possibilities.
            </h2>
            <ul className="mt-6 space-y-3 text-sm text-white/85">
              {[
                "Deterministic matching, not ingredient guesswork",
                "Voice, photo and manual entry for your kitchen",
                "Meal plans and shopping lists that stay in sync",
              ].map((item) => (
                <li key={item} className="flex gap-2.5">
                  <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-emerald-200" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-white/60">
            Nutrition values are estimates. Always check allergens before cooking for others.
          </p>
        </div>
      </div>

      <div className="flex flex-col">
        <div className="flex items-center justify-between p-5 lg:hidden">
          <Link href="/" aria-label="KitchenMate AI home">
            <Logo compact />
          </Link>
          <Link href="/" className="btn btn-ghost btn-sm">
            Back home
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center px-4 py-8 sm:px-8">
          <div className="w-full max-w-md">{children}</div>
        </div>
      </div>
    </div>
  );
}
