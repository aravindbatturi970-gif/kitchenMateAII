import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { ensureDb } from "@/lib/db";
import { getFeedbackAttachmentMeta } from "@/lib/feedback";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Serves a feedback screenshot to its owner, to an admin, or to anyone when the
 * suggestion is published on the public board.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[A-Za-z0-9-]{1,64}$/.test(id)) {
    return new NextResponse("Not found", { status: 404 });
  }

  let user: Awaited<ReturnType<typeof getCurrentUser>> = null;
  try {
    await ensureDb();
    user = await getCurrentUser();
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
  if (!user) return new NextResponse("Unauthorized", { status: 401 });

  let row: Awaited<ReturnType<typeof getFeedbackAttachmentMeta>> = null;
  try {
    row = await getFeedbackAttachmentMeta(id);
  } catch {
    row = null;
  }
  if (!row || !row.data) return new NextResponse("Not found", { status: 404 });

  const isPublicPost = Number(row.is_public) === 1 && !row.merged_into;
  const allowed = user.role === "admin" || row.user_id === user.id || isPublicPost;
  if (!allowed) return new NextResponse("Not found", { status: 404 });

  const bytes = new Uint8Array(Buffer.from(row.data, "base64"));
  return new NextResponse(bytes, {
    status: 200,
    headers: {
      "Content-Type": row.mime,
      "Content-Length": String(bytes.byteLength),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
