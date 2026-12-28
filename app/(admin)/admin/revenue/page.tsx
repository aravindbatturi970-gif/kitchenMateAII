import type { Metadata } from "next";
import { requireAdmin } from "@/lib/guards";
import { getRevenueDashboard, parseRevenueFilters } from "@/lib/revenue";
import { RevenueDashboard } from "@/components/revenue-dashboard";

export const metadata: Metadata = { title: "Revenue dashboard" };
export const dynamic = "force-dynamic";

export default async function AdminRevenuePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const filters = parseRevenueFilters(params);
  const data = await getRevenueDashboard(filters);
  return <RevenueDashboard data={data} filters={filters} />;
}
