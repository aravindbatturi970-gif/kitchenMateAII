import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getIngredientIndex, parseIngredientText } from "@/lib/matching";
import { clientKey, rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please log in to use voice entry." }, { status: 401 });

  const limit = await rateLimit(`${clientKey(request, "voice")}:${user.id}`, 60, 60 * 60_000);
  if (!limit.ok) {
    return NextResponse.json({ error: "Too many voice entries. Try again shortly." }, { status: 429 });
  }

  let body: { transcript?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const transcript = typeof body.transcript === "string" ? body.transcript.trim() : "";
  if (transcript.length < 3) return NextResponse.json({ error: "Say or type at least one ingredient." }, { status: 400 });
  if (transcript.length > 2000) return NextResponse.json({ error: "That is too much text at once." }, { status: 413 });

  const index = await getIngredientIndex();
  const items = parseIngredientText(transcript, index).slice(0, 40);
  if (items.length === 0) {
    return NextResponse.json(
      { error: "No ingredients found. Try: two onions, four tomatoes, one kilogram rice." },
      { status: 422 },
    );
  }

  return NextResponse.json({ transcript, items });
}
