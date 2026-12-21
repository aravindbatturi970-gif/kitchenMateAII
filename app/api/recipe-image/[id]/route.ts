import { NextResponse } from "next/server";
import { ensureDb, one } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Serves an uploaded recipe image stored in the database.
 * Public read-only route. The URL carries a version query (?v=) so a replaced
 * image gets a new URL and is not served from an old cache.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[A-Za-z0-9-]{1,64}$/.test(id)) {
    return new NextResponse("Not found", { status: 404 });
  }

  let row: { mime: string; data: string } | null = null;
  try {
    await ensureDb();
    row = await one<{ mime: string; data: string }>(
      "SELECT mime, data FROM recipe_images WHERE recipe_id = ?",
      [id],
    );
  } catch {
    row = null;
  }

  if (!row || !row.data) {
    return new NextResponse("Not found", { status: 404 });
  }

  const bytes = new Uint8Array(Buffer.from(row.data, "base64"));
  return new NextResponse(bytes, {
    status: 200,
    headers: {
      "Content-Type": row.mime,
      "Content-Length": String(bytes.byteLength),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
