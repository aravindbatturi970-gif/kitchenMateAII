"use client";

import { useEffect, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  Banknote,
  Download,
  IndianRupee,
  Info,
  Percent,
  Receipt,
  Search,
  TrendingUp,
  TriangleAlert,
  Users,
  Wallet,
} from "lucide-react";
import type { RevenueData, RevenueFilters, RevenueTransaction } from "@/lib/revenue";
import { BarChart, HBarList } from "@/components/charts";
import { EmptyState, Modal } from "@/components/ui";

function money(amount: number, currency: string): string {
  const value = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency || "INR"} ${value.toFixed(2)}`;
  }
}

function formatDateTime(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value.includes("T") ? value : `${value.replace(" ", "T")}Z`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function statusTone(status: string): string {
  if (status === "succeeded") return "badge-ok";
  if (status === "pending") return "badge-warn";
  if (status === "failed") return "badge-danger";
  return "badge-neutral";
}

function ChartCard({
  title,
  hint,
  children,
  className = "",
}: {
  title: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`card p-4 ${className}`}>
      <div className="mb-3">
        <h2 className="text-sm font-semibold">{title}</h2>
        {hint && <p className="text-xs text-muted">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function KpiCard({
  label,
  value,
  hint,
  icon,
  tone = "default",
}: {
  label: string;
  value: string;
  hint: string;
  icon: ReactNode;
  tone?: "default" | "warn" | "danger";
}) {
  return (
    <div className="card flex h-full flex-col justify-between gap-2 p-4">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">{label}</span>
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
            tone === "warn"
              ? "bg-warn-soft text-warn"
              : tone === "danger"
                ? "bg-danger-soft text-danger"
                : "bg-brand-soft text-brand-strong dark:text-brand"
          }`}
        >
          {icon}
        </span>
      </div>
      <div>
        <p className="stat-number break-words text-[1.65rem]">{value}</p>
        <p className="mt-1 text-xs text-muted">{hint}</p>
      </div>
    </div>
  );
}

export function RevenueDashboard({
  data,
  filters,
}: {
  data: RevenueData;
  filters: RevenueFilters;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState(filters.q);
  const [status, setStatus] = useState(filters.status);
  const [from, setFrom] = useState(filters.from);
  const [to, setTo] = useState(filters.to);
  const [selected, setSelected] = useState<RevenueTransaction | null>(null);

  useEffect(() => {
    setQ(filters.q);
    setStatus(filters.status);
    setFrom(filters.from);
    setTo(filters.to);
  }, [filters]);

  const overview = data.overview;
  const currency = overview.currency || "INR";
  const fmt = (value: number) => money(value, currency);

  const exportParams = new URLSearchParams();
  exportParams.set("from", filters.from);
  exportParams.set("to", filters.to);
  if (filters.status !== "all") exportParams.set("status", filters.status);
  if (filters.q) exportParams.set("q", filters.q);
  const exportHref = `/api/admin/revenue/export?${exportParams.toString()}`;

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (status !== "all") params.set("status", status);
    if (q.trim()) params.set("q", q.trim());
    startTransition(() => {
      router.push(`/admin/revenue?${params.toString()}`);
    });
  }

  const growthValue =
    overview.revenueGrowth === null
      ? "—"
      : `${overview.revenueGrowth >= 0 ? "+" : ""}${overview.revenueGrowth.toFixed(1)}%`;

  const kpis: Array<{
    label: string;
    value: string;
    hint: string;
    icon: ReactNode;
    tone?: "default" | "warn" | "danger";
  }> = [
    {
      label: "Total revenue",
      value: fmt(overview.totalRevenue),
      hint: "Verified successful payments only",
      icon: <IndianRupee size={15} aria-hidden />,
    },
    {
      label: "Monthly revenue",
      value: fmt(overview.monthlyRevenue),
      hint: "Current calendar month",
      icon: <TrendingUp size={15} aria-hidden />,
    },
    {
      label: "Weekly revenue",
      value: fmt(overview.weeklyRevenue),
      hint: "Last 7 days",
      icon: <Banknote size={15} aria-hidden />,
    },
    {
      label: "Daily revenue",
      value: fmt(overview.dailyRevenue),
      hint: "Today",
      icon: <Wallet size={15} aria-hidden />,
    },
    {
      label: "Total transactions",
      value: String(overview.totalTransactions),
      hint: `${overview.succeededCount} succeeded`,
      icon: <Receipt size={15} aria-hidden />,
    },
    {
      label: "Avg per transaction",
      value: fmt(overview.averageRevenue),
      hint: "Successful payments divided by count",
      icon: <Percent size={15} aria-hidden />,
    },
    {
      label: "Revenue growth",
      value: growthValue,
      hint:
        overview.revenueGrowth === null
          ? "No revenue in the previous month"
          : `Previous month: ${fmt(overview.previousMonthRevenue)}`,
      icon: <TrendingUp size={15} aria-hidden />,
    },
    {
      label: "Active paying customers",
      value: String(overview.activePayingCustomers),
      hint: "Paid in the last 30 days",
      icon: <Users size={15} aria-hidden />,
    },
    {
      label: "Pending payments",
      value: String(overview.pendingPayments),
      hint: "Waiting for confirmation",
      icon: <Wallet size={15} aria-hidden />,
      tone: "warn",
    },
    {
      label: "Failed payments",
      value: String(overview.failedPayments),
      hint: `${overview.refundedPayments} refunded`,
      icon: <TriangleAlert size={15} aria-hidden />,
      tone: "danger",
    },
  ];

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Administration</p>
          <h1 className="mt-1 flex items-center gap-2 text-3xl">
            <Receipt size={26} aria-hidden /> Revenue dashboard
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Business numbers from verified payment records in the database. Admin access only.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`badge ${data.gateway.configured ? "badge-ok" : "badge-warn"}`}>
            {data.gateway.configured ? `Gateway: ${data.gateway.provider}` : "Gateway not connected"}
          </span>
          <a href={exportHref} className="btn btn-outline btn-sm" download>
            <Download size={14} aria-hidden /> Export CSV
          </a>
        </div>
      </header>

      {!data.gateway.configured && (
        <section className="card border-warn/40 p-4" role="status">
          <div className="flex gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-warn-soft text-warn">
              <Info size={17} aria-hidden />
            </span>
            <div className="space-y-1">
              <h2 className="text-sm font-semibold">Revenue tracking activates after payment gateway integration</h2>
              <p className="text-sm text-muted">
                No payment provider is configured for this installation. KitchenMate AI does not create sample
                transactions, so these figures stay at zero until a real payment gateway is connected. After you
                connect a gateway and add its server keys in the environment variables, server-verified payment
                records will show here automatically.
              </p>
            </div>
          </div>
        </section>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {kpis.map((card) => (
          <KpiCard
            key={card.label}
            label={card.label}
            value={card.value}
            hint={card.hint}
            icon={card.icon}
            tone={card.tone}
          />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Monthly revenue trend" hint="Last 12 months · verified successful payments">
          <BarChart
            data={data.monthlyTrend}
            format={fmt}
            emptyLabel="No verified revenue in the last 12 months."
          />
        </ChartCard>

        <ChartCard title="Customer growth" hint="New registered accounts per month">
          <BarChart data={data.customerGrowth} format={(value) => `${value} sign-up${value === 1 ? "" : "s"}`} />
        </ChartCard>

        <ChartCard
          title="Daily revenue breakdown"
          hint="Last 30 days · verified successful payments"
          className="lg:col-span-2"
        >
          <BarChart
            data={data.dailyBreakdown}
            format={fmt}
            height={150}
            emptyLabel="No verified revenue in the last 30 days."
          />
        </ChartCard>

        <ChartCard title="Revenue by subscription plan" hint="All verified successful payments">
          <HBarList data={data.byPlan} format={fmt} emptyLabel="No plan revenue yet." />
        </ChartCard>

        <ChartCard title="Revenue by payment method" hint="All verified successful payments">
          <HBarList data={data.byMethod} format={fmt} emptyLabel="No payment method data yet." />
        </ChartCard>

        <ChartCard
          title="Subscription conversion rate"
          hint="Registered users who have at least one successful payment"
          className="lg:col-span-2"
        >
          <div className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-center">
            <p className="stat-number">
              {data.conversion.rate === null ? "—" : `${data.conversion.rate.toFixed(1)}%`}
            </p>
            <div className="space-y-2">
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${Math.min(100, Math.max(0, data.conversion.rate ?? 0))}%` }}
                />
              </div>
              <p className="text-xs text-muted">
                {data.conversion.payingUsers} paying customer(s) out of {data.conversion.totalUsers} registered
                user(s). The rate is empty until the first verified payment arrives.
              </p>
            </div>
          </div>
        </ChartCard>
      </div>

      <section className="card space-y-3 p-4">
        <div>
          <h2 className="text-sm font-semibold">Transactions</h2>
          <p className="text-xs text-muted">
            Search by customer, transaction ID or date range. Only verified records are listed. Showing{" "}
            {data.transactions.length} of {data.transactionTotal} record(s) from {filters.from} to {filters.to}.
          </p>
        </div>

        <form onSubmit={applyFilters} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_170px_150px_150px_auto]">
          <div className="relative">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
            <input
              className="input pl-9"
              placeholder="Customer, email or transaction ID"
              value={q}
              onChange={(event) => setQ(event.target.value)}
              aria-label="Search transactions"
            />
          </div>
          <select
            className="select"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            aria-label="Filter by payment status"
          >
            <option value="all">All statuses</option>
            <option value="succeeded">Succeeded</option>
            <option value="pending">Pending</option>
            <option value="refunded">Refunded</option>
            <option value="failed">Failed</option>
          </select>
          <input
            type="date"
            className="input"
            value={from}
            max={to}
            onChange={(event) => setFrom(event.target.value)}
            aria-label="From date"
          />
          <input
            type="date"
            className="input"
            value={to}
            min={from}
            onChange={(event) => setTo(event.target.value)}
            aria-label="To date"
          />
          <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>
            {pending ? "Loading…" : "Apply"}
          </button>
        </form>

        {data.transactions.length === 0 ? (
          <EmptyState
            compact
            icon={<Receipt size={18} aria-hidden />}
            title={data.gateway.configured ? "No transactions match these filters" : "No transactions yet"}
            description={
              data.gateway.configured
                ? "Change the date range, search text or payment status."
                : "Verified payments will appear here after a payment gateway is connected and starts recording real payments."
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-line text-left text-[0.68rem] uppercase tracking-[0.08em] text-muted">
                  <th className="py-2 pr-3 font-semibold">Date</th>
                  <th className="py-2 pr-3 font-semibold">Transaction</th>
                  <th className="py-2 pr-3 font-semibold">Customer</th>
                  <th className="py-2 pr-3 font-semibold">Plan</th>
                  <th className="py-2 pr-3 font-semibold">Method</th>
                  <th className="py-2 pr-3 text-right font-semibold">Amount</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 font-semibold">Details</th>
                </tr>
              </thead>
              <tbody>
                {data.transactions.map((tx) => (
                  <tr key={tx.id} className="border-b border-line/70 last:border-0">
                    <td className="whitespace-nowrap py-2.5 pr-3">{formatDateTime(tx.paid_at ?? tx.created_at)}</td>
                    <td className="whitespace-nowrap py-2.5 pr-3 font-mono text-xs">{tx.id.slice(0, 8)}…</td>
                    <td className="max-w-[200px] truncate py-2.5 pr-3">
                      {tx.customer_name || tx.customer_email || "—"}
                    </td>
                    <td className="py-2.5 pr-3">{tx.plan_name ?? "No plan"}</td>
                    <td className="py-2.5 pr-3 capitalize">{tx.payment_method.replace(/_/g, " ")}</td>
                    <td className="whitespace-nowrap py-2.5 pr-3 text-right font-semibold">
                      {money(Number(tx.amount), tx.currency || currency)}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className={`badge ${statusTone(tx.status)}`}>{tx.status}</span>
                    </td>
                    <td className="py-2.5">
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setSelected(tx)}>
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Transaction details"
        description={selected ? selected.id : undefined}
        wide
      >
        {selected && (
          <dl className="space-y-1 text-sm">
            {[
              ["Date", formatDateTime(selected.paid_at ?? selected.created_at)],
              ["Status", selected.status],
              ["Amount", money(Number(selected.amount), selected.currency || currency)],
              ["Customer", selected.customer_name || "—"],
              ["Customer email", selected.customer_email || "—"],
              ["Plan", selected.plan_name ?? "No plan"],
              ["Payment method", selected.payment_method.replace(/_/g, " ")],
              ["Provider", selected.provider],
              ["Provider reference", selected.provider_ref],
              ["Description", selected.description || "—"],
              ["Server verified", selected.verified ? "Yes" : "No"],
            ].map(([label, value]) => (
              <div key={label} className="flex flex-wrap justify-between gap-3 border-b border-line/60 py-2 last:border-0">
                <dt className="text-muted">{label}</dt>
                <dd className="max-w-[65%] break-all text-right font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </Modal>
    </div>
  );
}
