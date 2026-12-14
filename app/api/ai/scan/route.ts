import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { AiError, aiStatus, detectIngredientsFromImage } from "@/lib/ai";
import { getIngredientIndex, resolveCanonical } from "@/lib/matching";
import { clientKey, rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED = /^data:image\/(png|jpe?g|webp);base64,/;

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please log in to scan ingredients." }, { status: 401 });

  const limit = await rateLimit(`${clientKey(request, "scan")}:${user.id}`, 12, 60 * 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: `Too many scans. Try again in ${limit.retryAfter} seconds.` },
      { status: 429 },
    );
  }

  const status = aiStatus();
  if (!status.configured) {
    return NextResponse.json(
      {
        error:
          "Photo recognition needs an AI key. An administrator can add OPENAI_API_KEY to the environment, then this works with no code changes.",
        code: "ai_not_configured",
      },
      { status: 503 },
    );
  }

  let body: { image?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const image = typeof body.image === "string" ? body.image : "";
  if (!ALLOWED.test(image)) {
    return NextResponse.json(
      { error: "Upload a PNG, JPEG or WebP image (HEIC is not supported)." },
      { status: 415 },
    );
  }
  if (image.length > 4_200_000) {
    return NextResponse.json({ error: "That image is too large. Use a photo under 3 MB." }, { status: 413 });
  }

  try {
    const detected = await detectIngredientsFromImage(image);
    const index = await getIngredientIndex();
    const seen = new Set<string>();
    const ingredients = detected
      .map((item) => {
        const resolved = resolveCanonical(item.name, index);
        return {
          name: index.display.get(resolved.canonical) ?? item.name,
          canonical: resolved.canonical,
          matched: resolved.matched,
          confidence: item.confidence,
          category: index.category.get(resolved.canonical) ?? item.category,
        };
      })
      .filter((item) => {
        if (!item.canonical || seen.has(item.canonical)) return false;
        seen.add(item.canonical);
        return true;
      });

    return NextResponse.json({ ingredients });
  } catch (error) {
    if (error instanceof AiError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }
    return NextResponse.json({ error: "Ingredient scanning failed. Try again." }, { status: 500 });
  }
}
