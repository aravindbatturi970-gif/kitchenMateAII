import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { ensureDb } from "@/lib/db";
import {
  buildRevenueCsv,
  getRevenueTransactionsForExport,
  parseRevenueFilters,
} from "@/lib/revenue";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Admin-only CSV export of verified revenue transactions. */
export async function GET(request: Request) {
  await ensureDb();
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }
  if (user.role !== "admin") {
    return NextResponse.json({ error: "Admin access is required." }, { status: 403 });
  }

  const url = new URL(request.url);
  const raw: Record<string, string> = {};
  url.searchParams.forEach((value, key) => {
    raw[key] = value;
  });
  const filters = parseRevenueFilters(raw);
  const rows = await getRevenueTransactionsForExport(filters, 5000);
  const csv = buildRevenueCsv(rows);

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="kitchenmate-revenue-${filters.from}-to-${filters.to}.csv"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
