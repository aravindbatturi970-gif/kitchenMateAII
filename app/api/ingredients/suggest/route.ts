import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { loadChefCatalogue } from "@/lib/chef-ingredients";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { normaliseText } from "@/lib/matching";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export type IngredientSuggestion = {
  name: string;
  canonical: string;
  category: string;
  matchedAlias: string | null;
};

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ suggestions: [] }, { status: 401 });

  const limit = await rateLimit(clientKey(request, "ingredient-suggest"), 120, 60_000);
  if (!limit.ok) return NextResponse.json({ suggestions: [] }, { status: 429 });

  const url = new URL(request.url);
  const query = normaliseText(url.searchParams.get("q") ?? "");
  if (query.length < 2) return NextResponse.json({ suggestions: [] });

  let catalogue;
  try {
    catalogue = await loadChefCatalogue();
  } catch {
    return NextResponse.json({ suggestions: [] }, { status: 500 });
  }

  const scored: Array<{ suggestion: IngredientSuggestion; score: number }> = [];
  for (const entry of catalogue.entries.values()) {
    // Skip messy catalogue rows such as "Tomatoes,paneer". They are not single ingredients.
    if (entry.canonical.includes(",") || entry.name.includes(",") || entry.canonical.includes("(")) continue;
    const name = normaliseText(entry.name);
    const canonical = normaliseText(entry.canonical);
    let score = -1;
    let matchedAlias: string | null = null;

    if (name.startsWith(query) || canonical.startsWith(query)) score = 3;
    else if (name.includes(query) || canonical.includes(query)) score = 2;
    else {
      const alias = entry.aliases.find((value) => normaliseText(value).startsWith(query));
      if (alias) {
        score = 1;
        matchedAlias = alias;
      } else {
        const inner = entry.aliases.find((value) => normaliseText(value).includes(query));
        if (inner) {
          score = 0;
          matchedAlias = inner;
        }
      }
    }
    if (score < 0) continue;
    scored.push({
      suggestion: { name: entry.name, canonical: entry.canonical, category: entry.category, matchedAlias },
      score,
    });
  }

  scored.sort((a, b) => b.score - a.score || a.suggestion.name.localeCompare(b.suggestion.name));
  return NextResponse.json({ suggestions: scored.slice(0, 8).map((row) => row.suggestion) });
}
