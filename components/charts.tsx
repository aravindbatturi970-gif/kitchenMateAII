// Lightweight chart components built with CSS. No extra library is needed.

export type ChartDatum = { label: string; value: number };

function emptyBox(height: number, emptyLabel: string) {
  return (
    <div
      className="flex items-center justify-center rounded-xl border border-dashed border-line bg-surface-2 px-3 text-center text-xs text-muted"
      style={{ height }}
    >
      {emptyLabel}
    </div>
  );
}

export function BarChart({
  data,
  format,
  height = 180,
  emptyLabel = "No data yet.",
}: {
  data: ChartDatum[];
  format?: (value: number) => string;
  height?: number;
  emptyLabel?: string;
}) {
  if (data.length === 0) return emptyBox(height, emptyLabel);
  const hasData = data.some((item) => item.value > 0);
  if (!hasData) return emptyBox(height, emptyLabel);
  const max = Math.max(...data.map((item) => item.value), 1);
  const labelStep = Math.max(1, Math.ceil(data.length / 8));
  const print = (value: number) => (format ? format(value) : String(value));

  return (
    <div className="w-full">
      <div
        className="flex items-end gap-1 sm:gap-1.5"
        style={{ height }}
        role="img"
        aria-label={`Bar chart. ${data.map((item) => `${item.label}: ${print(item.value)}`).join(". ")}`}
      >
        {data.map((item, index) => {
          const pct = item.value > 0 ? Math.max(3, (item.value / max) * 100) : 0;
          return (
            <div key={`${item.label}-${index}`} className="group relative flex h-full min-w-0 flex-1 items-end">
              <div
                className="w-full rounded-t-md bg-brand/75 transition group-hover:bg-brand"
                style={{ height: `${pct}%` }}
                title={`${item.label}: ${print(item.value)}`}
              />
              <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-lg border border-line bg-card px-2 py-1 text-[0.65rem] font-semibold shadow-md group-hover:block">
                {item.label}: {print(item.value)}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-1 sm:gap-1.5" aria-hidden>
        {data.map((item, index) => (
          <span key={`${item.label}-label-${index}`} className="min-w-0 flex-1 truncate text-center text-[0.6rem] text-muted">
            {index % labelStep === 0 ? item.label : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

export function HBarList({
  data,
  format,
  emptyLabel = "No data yet.",
}: {
  data: ChartDatum[];
  format?: (value: number) => string;
  emptyLabel?: string;
}) {
  if (data.length === 0 || data.every((item) => item.value <= 0)) {
    return <p className="text-sm text-muted">{emptyLabel}</p>;
  }
  const max = Math.max(...data.map((item) => item.value), 1);
  const print = (value: number) => (format ? format(value) : String(value));
  return (
    <ul className="space-y-3">
      {data.map((item) => (
        <li key={item.label}>
          <div className="mb-1 flex items-center justify-between gap-3 text-sm">
            <span className="min-w-0 truncate capitalize">{item.label.replace(/_/g, " ")}</span>
            <span className="shrink-0 font-semibold">{print(item.value)}</span>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${Math.max(2, (item.value / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
