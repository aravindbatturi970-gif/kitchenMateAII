import { all, one } from "./db";

export type RevenueFilters = {
  from: string;
  to: string;
  q: string;
  status: string;
};

export const REVENUE_STATUSES = ["succeeded", "pending", "refunded", "failed"] as const;

export type RevenueOverview = {
  totalRevenue: number;
  monthlyRevenue: number;
  weeklyRevenue: number;
  dailyRevenue: number;
  totalTransactions: number;
  succeededCount: number;
  averageRevenue: number;
  revenueGrowth: number | null;
  previousMonthRevenue: number;
  activePayingCustomers: number;
  pendingPayments: number;
  failedPayments: number;
  refundedPayments: number;
  currency: string;
};

export type ChartPoint = { label: string; value: number };

export type RevenueTransaction = {
  id: string;
  user_id: string | null;
  customer_name: string | null;
  customer_email: string | null;
  plan_name: string | null;
  provider: string;
  provider_ref: string;
  amount: number;
  currency: string;
  status: string;
  payment_method: string;
  description: string | null;
  verified: number;
  paid_at: string | null;
  created_at: string;
};

export type RevenueData = {
  overview: RevenueOverview;
  monthlyTrend: ChartPoint[];
  dailyBreakdown: ChartPoint[];
  byPlan: ChartPoint[];
  byMethod: ChartPoint[];
  customerGrowth: ChartPoint[];
  conversion: { payingUsers: number; totalUsers: number; rate: number | null };
  transactions: RevenueTransaction[];
  transactionTotal: number;
  gateway: { configured: boolean; provider: string | null };
};

function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return isoDay(date);
}

function monthKey(date: Date): string {
  return date.toISOString().slice(0, 7);
}

function monthStart(isoMonth: string): string {
  return `${isoMonth}-01`;
}

function addMonths(key: string, months: number): string {
  const [year, month] = key.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1 + months, 1));
  return monthKey(date);
}

function monthLabel(key: string): string {
  const [year, month] = key.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, 1));
  return date.toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
}

function dayLabel(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  return date.toLocaleDateString("en-US", { day: "numeric", month: "short", timeZone: "UTC" });
}

/** A gateway counts as configured only when server-side keys exist. */
export function gatewayStatus(): { configured: boolean; provider: string | null } {
  if (process.env.STRIPE_SECRET_KEY) return { configured: true, provider: "Stripe" };
  if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
    return { configured: true, provider: "Razorpay" };
  }
  if (process.env.PAYMENT_GATEWAY_API_KEY) {
    return {
      configured: true,
      provider: process.env.PAYMENT_GATEWAY_NAME?.trim() || "Custom gateway",
    };
  }
  return { configured: false, provider: null };
}

function validIsoDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed) && isoDay(new Date(parsed)) === value;
}

export function parseRevenueFilters(
  raw: Record<string, string | string[] | undefined>,
): RevenueFilters {
  const read = (key: string): string => {
    const value = raw[key];
    return typeof value === "string" ? value.trim() : "";
  };
  const today = isoDay(new Date());
  let to = validIsoDay(read("to")) ? read("to") : today;
  let from = validIsoDay(read("from")) ? read("from") : addDays(to, -30);
  if (from > to) [from, to] = [to, from];
  const statusRaw = read("status");
  const status = (REVENUE_STATUSES as readonly string[]).includes(statusRaw) ? statusRaw : "all";
  return { from, to, q: read("q").slice(0, 100), status };
}

/** Validated, server-side list of transactions. Only verified rows are returned. */
export async function listRevenueTransactions(
  filters: RevenueFilters,
  limit = 300,
): Promise<{ rows: RevenueTransaction[]; total: number }> {
  const query = transactionQuery(filters, limit);
  const { clause, args } = transactionFilterClause(filters);
  const [rows, count] = await Promise.all([
    all<RevenueTransaction>(query.sql, query.args),
    one<{ count: number }>(
      `SELECT COUNT(*) AS count
         FROM revenue_transactions t
         LEFT JOIN users u ON u.id = t.user_id
         LEFT JOIN user_profiles pr ON pr.user_id = t.user_id
        WHERE ${clause}`,
      args,
    ),
  ]);
  return { rows, total: Number(count?.count ?? 0) };
}

function publicTransactionColumns(): string {
  return `t.id, t.user_id,
    NULLIF(pr.display_name, '') AS customer_name,
    COALESCE(t.customer_email, u.email) AS customer_email,
    pl.name AS plan_name,
    t.provider, t.provider_ref, t.amount, t.currency, t.status, t.payment_method,
    t.description, t.verified, t.paid_at, t.created_at`;
}

function transactionFilterClause(filters: RevenueFilters): { clause: string; args: unknown[] } {
  const where: string[] = [
    "t.verified = 1",
    "substr(COALESCE(t.paid_at, t.created_at), 1, 10) >= ?",
    "substr(COALESCE(t.paid_at, t.created_at), 1, 10) <= ?",
  ];
  const args: unknown[] = [filters.from, filters.to];
  if ((REVENUE_STATUSES as readonly string[]).includes(filters.status)) {
    where.push("t.status = ?");
    args.push(filters.status);
  }
  if (filters.q) {
    const like = `%${filters.q.toLowerCase()}%`;
    where.push(
      `(lower(COALESCE(t.customer_email, '')) LIKE ?
        OR lower(COALESCE(u.email, '')) LIKE ?
        OR lower(COALESCE(pr.display_name, '')) LIKE ?
        OR lower(t.id) LIKE ?
        OR lower(t.provider_ref) LIKE ?)`,
    );
    args.push(like, like, like, like, like);
  }
  return { clause: where.join(" AND "), args };
}

function transactionQuery(filters: RevenueFilters, limit: number): { sql: string; args: unknown[] } {
  const { clause, args } = transactionFilterClause(filters);
  return {
    sql: `SELECT ${publicTransactionColumns()}
      FROM revenue_transactions t
      LEFT JOIN users u ON u.id = t.user_id
      LEFT JOIN user_profiles pr ON pr.user_id = t.user_id
      LEFT JOIN subscription_plans pl ON pl.id = t.plan_id
     WHERE ${clause}
     ORDER BY COALESCE(t.paid_at, t.created_at) DESC
     LIMIT ?`,
    args: [...args, limit],
  };
}

function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? "" : String(value);
  // Stop spreadsheet apps from treating a cell as a formula.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  if (/[",\r\n]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function buildRevenueCsv(rows: RevenueTransaction[]): string {
  const header = [
    "Transaction ID",
    "Date",
    "Customer",
    "Email",
    "Plan",
    "Amount",
    "Currency",
    "Status",
    "Payment method",
    "Provider",
    "Provider reference",
    "Description",
    "Verified",
  ];
  const lines = rows.map((row) =>
    [
      row.id,
      row.paid_at ?? row.created_at,
      row.customer_name ?? "",
      row.customer_email ?? "",
      row.plan_name ?? "No plan",
      row.amount,
      row.currency,
      row.status,
      row.payment_method,
      row.provider,
      row.provider_ref,
      row.description ?? "",
      row.verified ? "yes" : "no",
    ]
      .map(csvCell)
      .join(","),
  );
  return `${header.map(csvCell).join(",")}\n${lines.join("\n")}${lines.length ? "\n" : ""}`;
}

/** All dashboard numbers are computed from verified payment rows only. */
export async function getRevenueDashboard(filters: RevenueFilters): Promise<RevenueData> {
  const today = isoDay(new Date());
  const currentMonth = monthKey(new Date());
  const nextMonth = monthStart(addMonths(currentMonth, 1));
  const thisMonthStart = monthStart(currentMonth);
  const previousMonth = addMonths(currentMonth, -1);
  const prevMonthStart = monthStart(previousMonth);
  const prevMonthEnd = thisMonthStart;
  const weekStart = addDays(today, -6);
  const activeWindowStart = addDays(today, -30);

  const [summary, prevMonth, activeCustomers, monthlyRows, dailyRows, planRows, methodRows, signupRows, userCount, payingCount] =
    await Promise.all([
      one<{
        total_revenue: number;
        monthly_revenue: number;
        weekly_revenue: number;
        daily_revenue: number;
        total_transactions: number;
        succeeded_count: number;
        pending_count: number;
        failed_count: number;
        refunded_count: number;
        currency: string | null;
      }>(
        `SELECT
           COALESCE(SUM(CASE WHEN status = 'succeeded' THEN amount ELSE 0 END), 0) AS total_revenue,
           COALESCE(SUM(CASE WHEN status = 'succeeded'
             AND substr(COALESCE(paid_at, created_at), 1, 10) >= ?
             AND substr(COALESCE(paid_at, created_at), 1, 10) < ? THEN amount ELSE 0 END), 0) AS monthly_revenue,
           COALESCE(SUM(CASE WHEN status = 'succeeded'
             AND substr(COALESCE(paid_at, created_at), 1, 10) >= ? THEN amount ELSE 0 END), 0) AS weekly_revenue,
           COALESCE(SUM(CASE WHEN status = 'succeeded'
             AND substr(COALESCE(paid_at, created_at), 1, 10) = ? THEN amount ELSE 0 END), 0) AS daily_revenue,
           COUNT(*) AS total_transactions,
           COALESCE(SUM(CASE WHEN status = 'succeeded' THEN 1 ELSE 0 END), 0) AS succeeded_count,
           COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_count,
           COALESCE(SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END), 0) AS failed_count,
           COALESCE(SUM(CASE WHEN status = 'refunded' THEN 1 ELSE 0 END), 0) AS refunded_count,
           MAX(currency) AS currency
          FROM revenue_transactions WHERE verified = 1`,
        [thisMonthStart, nextMonth, weekStart, today],
      ),
      one<{ total: number }>(
        `SELECT COALESCE(SUM(amount), 0) AS total FROM revenue_transactions
          WHERE verified = 1 AND status = 'succeeded'
            AND substr(COALESCE(paid_at, created_at), 1, 10) >= ?
            AND substr(COALESCE(paid_at, created_at), 1, 10) < ?`,
        [prevMonthStart, prevMonthEnd],
      ),
      one<{ count: number }>(
        `SELECT COUNT(DISTINCT user_id) AS count FROM revenue_transactions
          WHERE verified = 1 AND status = 'succeeded' AND user_id IS NOT NULL
            AND substr(COALESCE(paid_at, created_at), 1, 10) >= ?`,
        [activeWindowStart],
      ),
      all<{ month: string; total: number }>(
        `SELECT substr(COALESCE(paid_at, created_at), 1, 7) AS month, SUM(amount) AS total
           FROM revenue_transactions
          WHERE verified = 1 AND status = 'succeeded'
            AND substr(COALESCE(paid_at, created_at), 1, 10) >= ?
          GROUP BY month`,
        [monthStart(addMonths(currentMonth, -11))],
      ),
      all<{ day: string; total: number }>(
        `SELECT substr(COALESCE(paid_at, created_at), 1, 10) AS day, SUM(amount) AS total
           FROM revenue_transactions
          WHERE verified = 1 AND status = 'succeeded'
            AND substr(COALESCE(paid_at, created_at), 1, 10) >= ?
          GROUP BY day`,
        [addDays(today, -29)],
      ),
      all<{ label: string; total: number }>(
        `SELECT COALESCE(pl.name, 'No plan') AS label, SUM(t.amount) AS total
           FROM revenue_transactions t
           LEFT JOIN subscription_plans pl ON pl.id = t.plan_id
          WHERE t.verified = 1 AND t.status = 'succeeded'
          GROUP BY label ORDER BY total DESC`,
      ),
      all<{ label: string; total: number }>(
        `SELECT COALESCE(NULLIF(payment_method, ''), 'unknown') AS label, SUM(amount) AS total
           FROM revenue_transactions
          WHERE verified = 1 AND status = 'succeeded'
          GROUP BY label ORDER BY total DESC`,
      ),
      all<{ month: string; count: number }>(
        `SELECT substr(created_at, 1, 7) AS month, COUNT(*) AS count
           FROM users WHERE created_at >= ? GROUP BY month`,
        [monthStart(addMonths(currentMonth, -11))],
      ),
      one<{ count: number }>(`SELECT COUNT(*) AS count FROM users`),
      one<{ count: number }>(
        `SELECT COUNT(DISTINCT user_id) AS count FROM revenue_transactions
          WHERE verified = 1 AND status = 'succeeded' AND user_id IS NOT NULL`,
      ),
    ]);

  const totalRevenue = Number(summary?.total_revenue ?? 0);
  const succeededCount = Number(summary?.succeeded_count ?? 0);
  const previousMonthRevenue = Number(prevMonth?.total ?? 0);
  const monthlyRevenue = Number(summary?.monthly_revenue ?? 0);
  const revenueGrowth =
    previousMonthRevenue > 0
      ? ((monthlyRevenue - previousMonthRevenue) / previousMonthRevenue) * 100
      : null;

  const monthlyMap = new Map(monthlyRows.map((row) => [row.month, Number(row.total ?? 0)]));
  const monthlyTrend: ChartPoint[] = [];
  for (let offset = -11; offset <= 0; offset += 1) {
    const key = addMonths(currentMonth, offset);
    monthlyTrend.push({ label: monthLabel(key), value: monthlyMap.get(key) ?? 0 });
  }

  const dailyMap = new Map(dailyRows.map((row) => [row.day, Number(row.total ?? 0)]));
  const dailyBreakdown: ChartPoint[] = [];
  for (let offset = -29; offset <= 0; offset += 1) {
    const day = addDays(today, offset);
    dailyBreakdown.push({ label: dayLabel(day), value: dailyMap.get(day) ?? 0 });
  }

  const signupMap = new Map(signupRows.map((row) => [row.month, Number(row.count ?? 0)]));
  const customerGrowth: ChartPoint[] = [];
  for (let offset = -11; offset <= 0; offset += 1) {
    const key = addMonths(currentMonth, offset);
    customerGrowth.push({ label: monthLabel(key), value: signupMap.get(key) ?? 0 });
  }

  const totalUsers = Number(userCount?.count ?? 0);
  const payingUsers = Number(payingCount?.count ?? 0);

  const listing = await listRevenueTransactions(filters, 300);

  return {
    overview: {
      totalRevenue,
      monthlyRevenue,
      weeklyRevenue: Number(summary?.weekly_revenue ?? 0),
      dailyRevenue: Number(summary?.daily_revenue ?? 0),
      totalTransactions: Number(summary?.total_transactions ?? 0),
      succeededCount,
      averageRevenue: succeededCount > 0 ? totalRevenue / succeededCount : 0,
      revenueGrowth,
      previousMonthRevenue,
      activePayingCustomers: Number(activeCustomers?.count ?? 0),
      pendingPayments: Number(summary?.pending_count ?? 0),
      failedPayments: Number(summary?.failed_count ?? 0),
      refundedPayments: Number(summary?.refunded_count ?? 0),
      currency: summary?.currency || "INR",
    },
    monthlyTrend,
    dailyBreakdown,
    byPlan: planRows.map((row) => ({ label: row.label, value: Number(row.total ?? 0) })),
    byMethod: methodRows.map((row) => ({ label: row.label, value: Number(row.total ?? 0) })),
    customerGrowth,
    conversion: {
      payingUsers,
      totalUsers,
      rate: totalUsers > 0 ? (payingUsers / totalUsers) * 100 : null,
    },
    transactions: listing.rows,
    transactionTotal: listing.total,
    gateway: gatewayStatus(),
  };
}

export async function getRevenueTransactionsForExport(
  filters: RevenueFilters,
  limit = 5000,
): Promise<RevenueTransaction[]> {
  const query = transactionQuery(filters, limit);
  return all<RevenueTransaction>(query.sql, query.args);
}

