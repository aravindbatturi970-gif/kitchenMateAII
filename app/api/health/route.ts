import { NextResponse } from "next/server";

import { all, ensureDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const url = process.env.DATABASE_URL || process.env.TURSO_DATABASE_URL;
  const token = process.env.DATABASE_AUTH_TOKEN || process.env.TURSO_AUTH_TOKEN;
  const config = {
    url: url ? url.replace(/\/\/[^@]*@/, "//") : null,
    hasToken: Boolean(token),
    vercel: process.env.VERCEL === "1",
  };

  try {
    await ensureDb();
    const rows = await all<{ count: number }>("SELECT COUNT(*) AS count FROM recipes");
    return NextResponse.json({ ok: true, recipes: Number(rows[0]?.count ?? 0), config });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
        config,
      },
      { status: 500 }
    );
  }
}
