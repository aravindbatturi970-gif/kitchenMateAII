import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  Camera,
  CheckCircle2,
  ChefHat,
  Clock,
  HeartHandshake,
  Leaf,
  Mic,
  ShieldCheck,
  ShoppingBasket,
  Sparkles,
  UtensilsCrossed,
} from "lucide-react";
import { loadRecipes } from "@/lib/data";
import { RecipeCard } from "@/components/recipe-card";

export const dynamic = "force-dynamic";

const HOW = [
  {
    title: "Add your ingredients",
    body: "Type them, speak them, or photograph your counter. KitchenMate asks you to confirm every item before it is saved.",
    Icon: ChefHat,
  },
  {
    title: "Let AI analyse your kitchen",
    body: "Quantities, units, aliases, expiry dates and your confirmed pantry staples are compared with every recipe.",
    Icon: Sparkles,
  },
  {
    title: "Discover recipes you can cook",
    body: "See dishes that work right now, plus almost-ready ideas that need only a couple of missing ingredients.",
    Icon: UtensilsCrossed,
  },
];

const FEATURES = [
  {
    title: "Smart ingredient detection",
    body: "Photograph your ingredients and review what the vision model spotted. Nothing is added without your confirmation.",
    Icon: Camera,
  },
  {
    title: "AI recipe recommendations",
    body: "Cook Now and Almost Ready suggestions built on deterministic matching, not guesswork.",
    Icon: Sparkles,
  },
  {
    title: "Voice ingredient entry",
    body: "Say “two onions, four tomatoes, one kilogram rice” and get editable, structured entries.",
    Icon: Mic,
  },
  {
    title: "Food waste reduction",
    body: "Expiry tracking and rankings that push dishes using ingredients that need eating first.",
    Icon: Leaf,
  },
  {
    title: "Smart shopping lists",
    body: "Add only the missing items from a recipe or a whole week of meal plans, grouped by aisle category.",
    Icon: ShoppingBasket,
  },
  {
    title: "Daily meal planning",
    body: "Breakfast, lunch, snacks and dinner for the week, with a shopping list generated from the plan.",
    Icon: CalendarCheck,
  },
  {
    title: "Allergy-aware cooking",
    body: "Declared allergies exclude recipes from matching entirely, with cross-contamination reminders.",
    Icon: ShieldCheck,
  },
];

const FAQ = [
  {
    q: "Does KitchenMate assume I have salt and oil?",
    a: "No. Recipe matching never silently assumes pantry staples. You confirm your staples in My Kitchen or Settings, and only those confirmed items are treated as available. Until you confirm them, recipes that need salt or oil will show those as missing.",
  },
  {
    q: "How does recipe matching actually work?",
    a: "Every recipe has structured ingredients with quantities and units. KitchenMate normalises names and aliases, compares quantities in compatible units, and only calls a recipe “Cook Now” when every required ingredient is available. AI is used for conversation and photo recognition, not for deciding whether you can cook something.",
  },
  {
    q: "Do the AI features require an API key?",
    a: "Inventory, matching, meal plans, shopping lists and nutrition all work without any AI key. Photo recognition and the cooking assistant call a server-side vision/chat model, so an administrator must set OPENAI_API_KEY. The app says so plainly instead of pretending those features work.",
  },
  {
    q: "Are the nutrition numbers exact?",
    a: "They are estimates based on typical ingredient values for a serving. They are not medical advice. If you manage a health condition, use your own verified data.",
  },
  {
    q: "Does it work on my phone?",
    a: "Yes. The layout adapts to phones, tablets and desktops, and the camera and microphone use your browser's native capabilities. If permission is denied, KitchenMate explains how to continue manually.",
  },
];

export default async function LandingPage() {
  const recipes = await loadRecipes();
  const featuredSlugs = [
    "paneer-butter-masala",
    "masala-dosa",
    "veg-biryani",
    "chicken-curry",
    "poha",
    "gulab-jamun",
  ];
  const featured = featuredSlugs
    .map((slug) => recipes.find((item) => item.recipe.slug === slug))
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .slice(0, 6);

  return (
    <div>
      <section className="container-page grid items-center gap-10 py-10 lg:grid-cols-[1.05fr_0.95fr] lg:py-16">
        <div className="animate-fade-up">
          <span className="chip mb-5">
            <Sparkles size={13} aria-hidden /> AI-powered kitchen assistant
          </span>
          <h1 className="display-title text-balance">
            What Can You Cook With <span className="text-brand">What You Have?</span>
          </h1>
          <p className="mt-5 max-w-xl text-pretty text-base leading-relaxed text-muted sm:text-lg">
            Discover delicious recipes using ingredients already available in your kitchen. Let AI do the
            thinking while you enjoy cooking.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link href="/register" className="btn btn-primary btn-lg">
              Get started <ArrowRight size={17} aria-hidden />
            </Link>
            <Link href="/recipes" className="btn btn-outline btn-lg">
              Explore recipes
            </Link>
          </div>

          <ul className="mt-7 grid max-w-lg gap-2 text-sm text-muted sm:grid-cols-2">
            {[
              "No fake pantry assumptions",
              "Quantities and units compared",
              "Allergies enforced, not hidden",
              "Works without an AI key",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <CheckCircle2 size={15} className="shrink-0 text-brand" aria-hidden />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="animate-fade-in relative">
          <div className="card overflow-hidden p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/hero-kitchen.jpg"
              alt="Fresh vegetables, herbs and spices arranged on a kitchen counter"
              width={1392}
              height={752}
              fetchPriority="high"
              className="aspect-[4/3] w-full rounded-2xl object-cover"
            />
          </div>

          <div className="card absolute -bottom-4 left-3 w-[78%] max-w-[320px] p-3.5 sm:left-6">
            <p className="text-[0.65rem] font-bold uppercase tracking-[0.14em] text-muted">Cook now</p>
            <p className="mt-1 text-sm font-semibold">Paneer Butter Masala</p>
            <div className="mt-2 progress-track" aria-hidden>
              <div className="progress-fill" style={{ width: "100%" }} />
            </div>
            <p className="mt-1.5 text-xs text-ok">8 of 8 ingredients available</p>
          </div>

          <div className="card absolute -right-1 top-4 hidden w-[190px] p-3 sm:block">
            <p className="text-[0.65rem] font-bold uppercase tracking-[0.14em] text-muted">Use first</p>
            <p className="mt-1 text-sm font-semibold">Spinach · 2 days left</p>
            <p className="mt-1 text-xs text-warn">Ranked higher in suggestions</p>
          </div>
        </div>
      </section>

      <section className="container-page">
        <div className="card grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4 lg:p-6">
          {[
            { value: `${recipes.length}`, label: "Structured recipes", hint: "Complete ingredient lists" },
            { value: "14", label: "Ingredient categories", hint: "From vegetables to frozen" },
            { value: "4", label: "Meals planned daily", hint: "Breakfast to dinner" },
            { value: "0", label: "Invented reviews", hint: "Only genuine feedback" },
          ].map((stat) => (
            <div key={stat.label} className="rounded-2xl border border-line bg-surface-2 p-4">
              <p className="stat-number">{stat.value}</p>
              <p className="mt-1 text-sm font-semibold">{stat.label}</p>
              <p className="text-xs text-muted">{stat.hint}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how-it-works" className="container-page scroll-mt-24 py-14">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow justify-center">How it works</p>
          <h2 className="mt-2 text-3xl sm:text-4xl">Three steps from fridge to dinner</h2>
          <p className="mt-3 text-muted">
            KitchenMate is built around what you actually have — not a wishlist of groceries you need to buy first.
          </p>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {HOW.map(({ title, body, Icon }, index) => (
            <div key={title} className="card relative p-6">
              <span className="absolute right-5 top-5 font-display text-4xl text-brand-soft">0{index + 1}</span>
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-soft text-brand-strong dark:text-brand">
                <Icon size={21} aria-hidden />
              </span>
              <h3 className="mt-4 text-lg font-semibold">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="features" className="scroll-mt-24 border-y border-line bg-card/50 py-14">
        <div className="container-page">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="eyebrow">Features</p>
              <h2 className="mt-2 text-3xl sm:text-4xl">Everything a home kitchen needs</h2>
              <p className="mt-3 text-muted">
                Inventory, recommendations, planning and waste reduction in one place — with the receipts to
                show why a recipe was suggested.
              </p>
            </div>
            <Link href="/register" className="btn btn-outline">
              Create your kitchen <ArrowRight size={16} aria-hidden />
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ title, body, Icon }) => (
              <div key={title} className="card p-5 transition hover:-translate-y-0.5 hover:shadow-lg">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <Icon size={19} aria-hidden />
                </span>
                <h3 className="mt-3 text-base font-semibold">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">{body}</p>
              </div>
            ))}
            <div className="card flex flex-col justify-between gap-3 bg-brand-soft p-5">
              <HeartHandshake size={22} className="text-brand-strong dark:text-brand" aria-hidden />
              <div>
                <h3 className="text-base font-semibold">Built to be trusted</h3>
                <p className="mt-1 text-sm text-muted">
                  Every recommendation shows exactly which ingredients matched and which are missing.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="popular" className="container-page scroll-mt-24 py-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Popular recipes</p>
            <h2 className="mt-2 text-3xl sm:text-4xl">Start with a classic</h2>
            <p className="mt-2 max-w-2xl text-muted">
              Complete recipes with real quantities, step-by-step instructions, nutrition estimates and
              substitution ideas.
            </p>
          </div>
          <Link href="/recipes" className="btn btn-outline">
            Browse all {recipes.length} recipes
          </Link>
        </div>

        <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((item) => (
            <RecipeCard key={item.recipe.id} recipe={item.recipe} showMatch={false} />
          ))}
        </div>
      </section>

      <section className="container-page pb-14">
        <div className="card grid gap-8 overflow-hidden p-6 lg:grid-cols-2 lg:p-9">
          <div>
            <p className="eyebrow">Why KitchenMate</p>
            <h2 className="mt-2 text-3xl">Cook with what you have, confidently</h2>
            <p className="mt-3 text-muted">
              Your inventory is private to your account. Recipe suggestions respect your diet, declared
              allergies, budget band and the food that needs using first.
            </p>
            <ul className="mt-5 space-y-3 text-sm">
              {[
                "Know the moment a dish is fully covered by your kitchen.",
                "See exactly what is missing before you start cooking.",
                "Plan a week of meals and shop once for only the gaps.",
                "Keep favourites, cooking history and ratings in one place.",
              ].map((item) => (
                <li key={item} className="flex gap-2.5">
                  <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-brand" aria-hidden />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-3">
            {[
              { Icon: Clock, title: "15-minute meals", body: "Filter by total cooking time when the day runs late." },
              { Icon: Leaf, title: "Expiry-first ranking", body: "Ingredients nearing expiry push matching recipes to the top." },
              { Icon: ShoppingBasket, title: "One list, no duplicates", body: "Recipe gaps and planned meals merge into a single list." },
            ].map(({ Icon, title, body }) => (
              <div key={title} className="card-flat flex gap-3 p-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-strong dark:text-brand">
                  <Icon size={17} aria-hidden />
                </span>
                <div>
                  <p className="text-sm font-semibold">{title}</p>
                  <p className="text-sm text-muted">{body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="container-page pb-14">
        <div className="card-flat p-6">
          <p className="eyebrow">From real kitchens</p>
          <h2 className="mt-2 text-2xl">Testimonials, only when they are real</h2>
          <p className="mt-2 max-w-3xl text-sm text-muted">
            KitchenMate AI is new, so there are no published testimonials yet. We will not invent reviews.
            Verified feedback shared through{" "}
            <Link href="/contact" className="link-underline font-semibold text-ink">
              Contact
            </Link>{" "}
            will appear here with permission.
          </p>
        </div>
      </section>

      <section id="faq" className="container-page scroll-mt-24 pb-14">
        <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="eyebrow">FAQ</p>
            <h2 className="mt-2 text-3xl">Questions, answered plainly</h2>
            <p className="mt-3 text-sm text-muted">
              Something missing? Write to us and we will answer with specifics, not marketing copy.
            </p>
          </div>
          <div className="space-y-2.5">
            {FAQ.map((item) => (
              <details key={item.q} className="card group p-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold">
                  {item.q}
                  <span className="text-brand transition group-open:rotate-45" aria-hidden>
                    +
                  </span>
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-muted">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="container-page pb-16">
        <div className="hero-panel grain px-6 py-10 text-center sm:px-10 sm:py-14">
          <h2 className="mx-auto max-w-2xl text-3xl text-white sm:text-4xl">
            Your kitchen is already full of possibilities
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-white/85 sm:text-base">
            Add your first ingredients in under a minute and see what KitchenMate finds.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/register" className="btn btn-lg bg-white text-[#0e5a37] hover:bg-white/90">
              Create free account
            </Link>
            <Link href="/recipes" className="btn btn-lg border-white/40 bg-transparent text-white hover:bg-white/10">
              Explore recipes
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
