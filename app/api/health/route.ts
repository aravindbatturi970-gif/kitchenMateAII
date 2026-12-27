import { NextResponse } from "next/server";

import { all, ensureDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const url = process.env.DATABASE_URL || process.env.TURSO_DATABASE_URL;
  const token = process.env.DATABASE_AUTH_TOKEN || process.env.TURSO_AUTH_TOKEN;
  const config = {
    url: url ? url.replace(/\/\/[^@]*@/, "//") : null,
    urlVar: process.env.DATABASE_URL
      ? "DATABASE_URL"
      : process.env.TURSO_DATABASE_URL
        ? "TURSO_DATABASE_URL"
        : null,
    tokenVar: process.env.DATABASE_AUTH_TOKEN
      ? "DATABASE_AUTH_TOKEN"
      : process.env.TURSO_AUTH_TOKEN
        ? "TURSO_AUTH_TOKEN"
        : null,
    hasToken: Boolean(token),
    tokenLength: token ? token.trim().length : 0,
    tokenTail: token ? token.trim().slice(-4) : null,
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
