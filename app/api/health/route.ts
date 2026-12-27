import { NextResponse } from "next/server";

import { all, ensureDb } from "@/lib/db";

export const dynamic = "force-dynamic";

type TokenClaims = { id?: string; role?: string; iat?: number; exp?: number };

function tokenClaims(token: string | undefined): TokenClaims | null {
  if (!token) return null;
  const parts = token.trim().split(".");
  if (parts.length < 2) return null;
  try {
    const payload = JSON.parse(
      Buffer.from(parts[1], "base64url").toString("utf8")
    ) as Record<string, unknown>;
    return {
      id: typeof payload.id === "string" ? payload.id : undefined,
      role: typeof payload.role === "string" ? payload.role : undefined,
      iat: typeof payload.iat === "number" ? payload.iat : undefined,
      exp: typeof payload.exp === "number" ? payload.exp : undefined,
    };
  } catch {
    return null;
  }
}

async function rawProbe(url: string, token: string) {
  try {
    const response = await fetch(`${url.replace(/^libsql:/, "https:")}/v2/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        requests: [{ type: "execute", stmt: { sql: "SELECT 1 AS ok" } }],
      }),
    });
    const text = await response.text();
    return { status: response.status, body: text.slice(0, 400) };
  } catch (error) {
    return {
      status: 0,
      body: error instanceof Error ? error.message : String(error),
    };
  }
}

export async function GET() {
  const url = process.env.DATABASE_URL || process.env.TURSO_DATABASE_URL;
  const token =
    process.env.DATABASE_AUTH_TOKEN ||
    process.env.TURSO_TOKEN ||
    process.env.TURSO_AUTH_TOKEN;

  const config = {
    url: url ? url.replace(/\/\/[^@]*@/, "//") : null,
    urlVar: process.env.DATABASE_URL
      ? "DATABASE_URL"
      : process.env.TURSO_DATABASE_URL
        ? "TURSO_DATABASE_URL"
        : null,
    tokenVar: process.env.DATABASE_AUTH_TOKEN
      ? "DATABASE_AUTH_TOKEN"
      : process.env.TURSO_TOKEN
        ? "TURSO_TOKEN"
        : process.env.TURSO_AUTH_TOKEN
          ? "TURSO_AUTH_TOKEN"
          : null,
    hasToken: Boolean(token),
    tokenLength: token ? token.trim().length : 0,
    tokenTail: token ? token.trim().slice(-4) : null,
    tokenClaims: tokenClaims(token),
    rawProbe: url && token ? await rawProbe(url, token.trim()) : null,
    vercel: process.env.VERCEL === "1",
  };

  try {
    await ensureDb();
    const rows = await all<{ count: number }>(
      "SELECT COUNT(*) AS count FROM recipes"
    );
    return NextResponse.json({
      ok: true,
      recipes: Number(rows[0]?.count ?? 0),
      config,
    });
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
