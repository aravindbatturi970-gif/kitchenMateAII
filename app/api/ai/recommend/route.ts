import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { AiError, aiStatus, callChat, extractJson, type ChatMessage } from "@/lib/ai";
import { clientKey, rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type AiRecipe = {
  title: string;
  description: string;
  cuisine: string;
  dietary: string;
  prepMinutes: number;
  cookMinutes: number;
  difficulty: string;
  servings: number;
  usedIngredients: string[];
  missingIngredients: string[];
  steps: string[];
  safety: string;
};

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(Math.max(Math.round(number), min), max);
}

function text(value: unknown, max = 400): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function stringList(value: unknown, limit = 20): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => text(item, 120)).filter(Boolean).slice(0, limit);
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please log in first." }, { status: 401 });

  const limit = await rateLimit(`${clientKey(request, "chef-ai")}:${user.id}`, 10, 60 * 60_000);
  if (!limit.ok) {
    return NextResponse.json({ error: `Too many AI requests. Try again in ${limit.retryAfter} seconds.` }, { status: 429 });
  }

  if (!aiStatus().configured) {
    return NextResponse.json(
      { error: "The AI chef needs an API key. An administrator can set OPENAI_API_KEY. Chef Mode still works without it." },
      { status: 503 },
    );
  }

  let body: { ingredients?: unknown; diet?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const ingredients = stringList(body.ingredients, 40);
  if (ingredients.length === 0) return NextResponse.json({ error: "Add at least one ingredient." }, { status: 400 });
  const diet = text(body.diet, 40) || "not specified";

  const system: ChatMessage = {
    role: "system",
    content: `You are a professional chef and food-safety trainer for KitchenMate AI.
Propose up to 4 practical dishes using ONLY the listed ingredients plus common pantry basics (salt, water, cooking oil).
Rules:
- Never force incompatible ingredients into one dish. Use sensible subsets and say which ingredients each dish uses.
- Never suggest unsafe food. Poultry must reach 74 degrees C, fish 63 degrees C or until it flakes, eggs must be fully set unless the dish is a traditional safe preparation. Never suggest raw kidney beans or raw meat.
- Give realistic quantities for 2 servings inside the steps, and logically ordered steps.
- Keep each dish simple enough for a home kitchen. Use common techniques (boil, saute, steam, bake, blend, fry).
- Respect the diet: ${diet}. Never use meat if the diet is vegetarian or vegan. Never use dairy or egg if the diet is vegan.
- If one or two common items are missing, list them separately and give a substitute. Do not assume they are present.
- No medical or nutrition claims. No invented brand names.
Reply with JSON only in this shape:
{"recipes":[{"title":"","description":"","cuisine":"","dietary":"vegetarian|vegan|eggetarian|non-vegetarian","prepMinutes":10,"cookMinutes":20,"difficulty":"easy|medium|hard","servings":2,"usedIngredients":[""],"missingIngredients":[""],"steps":[""],"safety":""}]}`,
  };

  const userMessage: ChatMessage = {
    role: "user",
    content: `Ingredients available: ${ingredients.join(", ")}. Diet: ${diet}. Suggest practical dishes.`,
  };

  try {
    const raw = await callChat([system, userMessage], { temperature: 0.4, maxTokens: 1600, json: true });
    const parsed = extractJson<{ recipes?: unknown }>(raw);
    const recipes: AiRecipe[] = (Array.isArray(parsed.recipes) ? parsed.recipes : [])
      .slice(0, 4)
      .map((item) => {
        const row = item as Record<string, unknown>;
        return {
          title: text(row.title, 120),
          description: text(row.description, 300),
          cuisine: text(row.cuisine, 40),
          dietary: text(row.dietary, 30),
          prepMinutes: clampNumber(row.prepMinutes, 0, 240, 10),
          cookMinutes: clampNumber(row.cookMinutes, 0, 240, 20),
          difficulty: text(row.difficulty, 10) || "easy",
          servings: clampNumber(row.servings, 1, 8, 2),
          usedIngredients: stringList(row.usedIngredients, 20),
          missingIngredients: stringList(row.missingIngredients, 10),
          steps: stringList(row.steps, 15),
          safety: text(row.safety, 300),
        };
      })
      .filter((recipe) => recipe.title.length > 0 && recipe.steps.length >= 3);

    return NextResponse.json({ recipes });
  } catch (error) {
    if (error instanceof AiError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }
    return NextResponse.json({ error: "The AI chef could not answer. Please try again." }, { status: 500 });
  }
}
