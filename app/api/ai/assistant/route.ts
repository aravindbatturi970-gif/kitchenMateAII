import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { AiError, aiStatus, callChat, type ChatMessage } from "@/lib/ai";
import { getMatchedRecipes, getRecipeBySlug, listInventory, getUserContext } from "@/lib/data";
import { cookNowList } from "@/lib/data";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { formatQuantity } from "@/lib/constants";
import { isExpired } from "@/lib/matching";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type IncomingMessage = { role: "user" | "assistant"; content: string };

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please log in to chat with the assistant." }, { status: 401 });

  const limit = await rateLimit(`${clientKey(request, "assistant")}:${user.id}`, 30, 60 * 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: `You have reached the assistant limit for now. Try again in ${limit.retryAfter} seconds.` },
      { status: 429 },
    );
  }

  const status = aiStatus();
  if (!status.configured) {
    return NextResponse.json(
      {
        error:
          "The cooking assistant needs an AI key. An administrator can set OPENAI_API_KEY on the server and the same UI will start working.",
        code: "ai_not_configured",
      },
      { status: 503 },
    );
  }

  let body: { messages?: IncomingMessage[]; recipeSlug?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const messages = (body.messages ?? []).filter(
    (message) =>
      (message.role === "user" || message.role === "assistant") &&
      typeof message.content === "string" &&
      message.content.trim().length > 0,
  );
  if (messages.length === 0) return NextResponse.json({ error: "Ask a cooking question first." }, { status: 400 });
  if (messages.length > 16) return NextResponse.json({ error: "Conversation is too long. Start a new chat." }, { status: 400 });
  if (messages.some((message) => message.content.length > 2500)) {
    return NextResponse.json({ error: "That message is too long. Keep it under 2,500 characters." }, { status: 413 });
  }
  if (messages[messages.length - 1].role !== "user") {
    return NextResponse.json({ error: "The last message must be a question." }, { status: 400 });
  }

  const [context, inventory, { recipes }] = await Promise.all([
    getUserContext(user.id),
    listInventory(user.id),
    getMatchedRecipes(user.id),
  ]);

  const usable = inventory.filter((item) => !isExpired(item.expiry_date));
  const expired = inventory.filter((item) => isExpired(item.expiry_date));
  const ready = cookNowList(recipes)
    .slice(0, 8)
    .map((item) => item.recipe.name);
  const recipe = body.recipeSlug ? await getRecipeBySlug(body.recipeSlug, user.id) : null;

  const inventoryText =
    usable.length === 0
      ? "The kitchen inventory is currently empty."
      : usable
          .slice(0, 80)
          .map((item) => `${item.name} — ${formatQuantity(Number(item.quantity))} ${item.unit}`)
          .join("\n");

  const recipeText = recipe
    ? [
        `Name: ${recipe.recipe.name}`,
        `Servings: ${recipe.recipe.servings}`,
        `Ingredients: ${recipe.ingredients
          .map((ingredient) => `${ingredient.name} ${formatQuantity(Number(ingredient.quantity))} ${ingredient.unit}${ingredient.optional ? " (optional)" : ""}`)
          .join(", ")}`,
        `Steps: ${recipe.instructions.map((instruction) => `${instruction.step}. ${instruction.text}`).join(" ")}`,
        `Allergens: ${recipe.allergens.join(", ") || "none declared"}`,
        `Nutrition per serving (estimate): ${recipe.recipe.calories ?? "?"} kcal, ${recipe.recipe.protein ?? "?"} g protein, ${recipe.recipe.carbs ?? "?"} g carbs, ${recipe.recipe.fat ?? "?"} g fat.`,
        `Missing right now: ${recipe.match.missing.map((line) => line.name).join(", ") || "none"}`,
      ].join("\n")
    : "No specific recipe is open.";

  const system: ChatMessage = {
    role: "system",
    content: `You are KitchenMate AI, a practical home-cooking assistant.

USER CONTEXT
Dietary preference: ${context.diet}
Declared allergies: ${context.allergies.length > 0 ? context.allergies.join(", ") : "none declared"}
Confirmed pantry staples: ${context.pantryStaples.length > 0 ? context.pantryStaples.join(", ") : "none confirmed"}

KITCHEN INVENTORY (only these items are available):
${inventoryText}

EXPIRED ITEMS (never recommend using these):
${expired.length > 0 ? expired.map((item) => item.name).join(", ") : "none"}

RECIPES FULLY COVERED BY THE KITCHEN RIGHT NOW:
${ready.length > 0 ? ready.join(", ") : "none"}

SELECTED RECIPE:
${recipeText}

RULES
- Only treat ingredients in the inventory list or the confirmed pantry staples as available. Never invent an ingredient.
- If a recipe requires something not listed, say it is missing rather than assuming it is available.
- Never suggest food containing a declared allergen. Mention cross-contamination risk when relevant.
- Never recommend expired ingredients, and warn clearly if asked about one.
- Nutrition values are estimates. Do not make medical claims or give dietary treatment advice.
- Keep answers practical and concise. Use short paragraphs or numbered steps.
- If the user asks what to cook, prefer recipes that are fully covered by the kitchen and mention exclusions from allergy or diet filters.`,
  };

  try {
    const reply = await callChat([system, ...messages.map((message) => ({ role: message.role, content: message.content }))], {
      temperature: 0.5,
      maxTokens: 900,
    });
    return NextResponse.json({ reply });
  } catch (error) {
    if (error instanceof AiError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }
    return NextResponse.json({ error: "The assistant could not answer. Please try again." }, { status: 500 });
  }
}
