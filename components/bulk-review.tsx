"use client";

import { Trash2 } from "lucide-react";
import type { ActionState } from "@/lib/action-utils";
import { FormMessage } from "@/components/ui";
import { UNIT_OPTIONS } from "@/lib/constants";

export type ReviewRow = {
  key: string;
  name: string;
  quantity: number;
  unit: string;
  category: string;
  matched?: boolean;
};

export function BulkReview({
  rows,
  onChange,
  onConfirm,
  state,
  pending,
  categories,
}: {
  rows: ReviewRow[];
  onChange: (rows: ReviewRow[]) => void;
  onConfirm: () => void;
  state: ActionState;
  pending: boolean;
  categories: Array<{ slug: string; name: string }>;
}) {
  const update = (key: string, patch: Partial<ReviewRow>) => {
    onChange(rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  };

  if (rows.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-line bg-surface-2 px-3 py-6 text-center text-sm text-muted">
        No ingredients to review yet.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted">
        Nothing is saved until you confirm. Edit names, quantities and units first — quantities are never
        guessed from photos.
      </p>

      <div className="space-y-2">
        {rows.map((row) => (
          <div key={row.key} className="rounded-xl border border-line bg-surface-2 p-2.5">
            <div className="flex items-center gap-2">
              <input
                aria-label={`Ingredient name for ${row.name || "item"}`}
                className="input flex-1"
                value={row.name}
                onChange={(event) => update(row.key, { name: event.target.value })}
              />
              <button
                type="button"
                className="btn btn-icon btn-ghost shrink-0"
                aria-label={`Remove ${row.name}`}
                onClick={() => onChange(rows.filter((item) => item.key !== row.key))}
              >
                <Trash2 size={16} aria-hidden />
              </button>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2">
              <input
                aria-label={`Quantity for ${row.name}`}
                className="input"
                type="number"
                min="0.01"
                step="0.01"
                value={row.quantity}
                onChange={(event) => update(row.key, { quantity: Number(event.target.value) })}
              />
              <select
                aria-label={`Unit for ${row.name}`}
                className="select"
                value={row.unit}
                onChange={(event) => update(row.key, { unit: event.target.value })}
              >
                {UNIT_OPTIONS.map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </select>
              <select
                aria-label={`Category for ${row.name}`}
                className="select"
                value={row.category}
                onChange={(event) => update(row.key, { category: event.target.value })}
              >
                {categories.map((category) => (
                  <option key={category.slug} value={category.slug}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>
            {row.matched === false && (
              <p className="mt-1.5 text-xs text-warn">
                Not in the ingredient catalogue — it will be saved as a custom ingredient.
              </p>
            )}
          </div>
        ))}
      </div>

      <FormMessage state={state} />

      <button type="button" className="btn btn-primary w-full" onClick={onConfirm} disabled={pending || rows.length === 0}>
        {pending ? "Saving…" : `Confirm and add ${rows.length} ingredient${rows.length === 1 ? "" : "s"}`}
      </button>
    </div>
  );
}
