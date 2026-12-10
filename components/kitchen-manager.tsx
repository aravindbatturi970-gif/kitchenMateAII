"use client";

import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Camera,
  Check,
  ChevronDown,
  Clock,
  Mic,
  Minus,
  Pencil,
  Plus,
  Search,
  ShoppingBasket,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  adjustIngredientQuantityAction,
  deleteIngredientAction,
  markIngredientFinishedAction,
  savePantryStaplesAction,
} from "@/app/actions/inventory";
import { IngredientForm, type EditableIngredient } from "@/components/ingredient-form";
import { VoiceEntry } from "@/components/voice-entry";
import { ScanEntry } from "@/components/scan-entry";
import { EmptyState, FormMessage, Modal, SubmitButton } from "@/components/ui";
import { COMMON_STAPLES, formatQuantity, UNIT_OPTIONS } from "@/lib/constants";
import type { ActionState } from "@/lib/action-utils";

export type KitchenItem = EditableIngredient & { created_at?: string };

type Category = { slug: string; name: string; icon: string };

const EXTRA_STAPLES = [
  "garam masala",
  "red chilli powder",
  "coriander powder",
  "asafoetida",
  "fenugreek seed",
  "curry leaf",
  "bay leaf",
  "sugar",
  "jaggery",
  "vinegar",
  "soy sauce",
];

const SORTS = [
  { value: "name", label: "Alphabetical" },
  { value: "expiry", label: "Expiry date" },
  { value: "quantity", label: "Quantity" },
  { value: "added", label: "Recently added" },
] as const;

function dayDiff(expiry: string | null): number | null {
  if (!expiry) return null;
  const today = new Date();
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const target = Date.parse(`${expiry.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(target)) return null;
  return Math.round((target - todayUtc) / 864e5);
}

function stepForUnit(unit: string): number {
  if (["g", "ml"].includes(unit)) return 50;
  if (["kg", "l"].includes(unit)) return 0.5;
  return 1;
}

export function KitchenManager({
  items,
  categories,
  pantryStaples,
  aiConfigured,
  voiceLanguage,
  initialMode,
}: {
  items: KitchenItem[];
  categories: Category[];
  pantryStaples: string[];
  aiConfigured: boolean;
  voiceLanguage: string;
  initialMode: "add" | "scan" | "voice" | "staples" | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState<(typeof SORTS)[number]["value"]>("name");
  const [filter, setFilter] = useState<"all" | "expiring" | "expired" | "low">("all");
  const [addOpen, setAddOpen] = useState(initialMode === "add");
  const [voiceOpen, setVoiceOpen] = useState(initialMode === "voice");
  const [scanOpen, setScanOpen] = useState(initialMode === "scan");
  const [staplesOpen, setStaplesOpen] = useState(initialMode === "staples");
  const [editing, setEditing] = useState<KitchenItem | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [banner, setBanner] = useState<ActionState>(null);
  const [visible, setVisible] = useState(24);

  const categoryMap = useMemo(() => new Map(categories.map((item) => [item.slug, item])), [categories]);

  const counts = useMemo(() => {
    let expiring = 0;
    let expired = 0;
    let low = 0;
    for (const item of items) {
      const days = dayDiff(item.expiry_date);
      if (days === null) {
        /* no expiry */
      } else if (days < 0) expired += 1;
      else if (days <= 5) expiring += 1;
      if (Number(item.quantity) <= 1) low += 1;
    }
    return { expiring, expired, low };
  }, [items]);

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    let list = items.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (search && !item.name.toLowerCase().includes(search)) return false;
      const days = dayDiff(item.expiry_date);
      if (filter === "expired" && !(days !== null && days < 0)) return false;
      if (filter === "expiring" && !(days !== null && days >= 0 && days <= 5)) return false;
      if (filter === "low" && Number(item.quantity) > 1) return false;
      return true;
    });

    list = [...list];
    if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "expiry") {
      list.sort((a, b) => {
        const aTime = a.expiry_date ? Date.parse(a.expiry_date) : Number.POSITIVE_INFINITY;
        const bTime = b.expiry_date ? Date.parse(b.expiry_date) : Number.POSITIVE_INFINITY;
        return aTime - bTime || a.name.localeCompare(b.name);
      });
    }
    if (sort === "quantity") list.sort((a, b) => Number(a.quantity) - Number(b.quantity));
    if (sort === "added") {
      list.sort((a, b) => String(b.created_at ?? "").localeCompare(String(a.created_at ?? "")));
    }
    return list;
  }, [items, query, category, filter, sort]);

  useEffect(() => {
    setVisible(24);
  }, [query, category, filter, sort]);

  function run(action: () => Promise<ActionState>) {
    startTransition(async () => {
      const result = await action();
      setBanner(result);
      router.refresh();
    });
  }

  const filters: Array<{ value: typeof filter; label: string; count: number }> = [
    { value: "all", label: "All", count: items.length },
    { value: "expiring", label: "Expiring soon", count: counts.expiring },
    { value: "expired", label: "Expired", count: counts.expired },
    { value: "low", label: "Low stock", count: counts.low },
  ];

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">My Kitchen</p>
          <h1 className="mt-1 text-3xl">Your ingredients</h1>
          <p className="mt-1 text-sm text-muted">
            {items.length} item{items.length === 1 ? "" : "s"} · {pantryStaples.length} confirmed pantry staple
            {pantryStaples.length === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setVoiceOpen(true)}>
            <Mic size={15} aria-hidden /> Speak
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setScanOpen(true)}>
            <Camera size={15} aria-hidden /> Scan
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setAddOpen(true)}>
            <Plus size={15} aria-hidden /> Add ingredient
          </button>
        </div>
      </header>

      {(counts.expired > 0 || counts.expiring > 0 || counts.low > 0) && (
        <div className="grid gap-2 sm:grid-cols-3">
          {counts.expired > 0 && (
            <button type="button" onClick={() => setFilter("expired")} className="card flex items-center gap-3 border-danger/40 bg-danger-soft/60 p-3 text-left">
              <AlertTriangle size={18} className="text-danger" aria-hidden />
              <span className="text-sm">
                <strong className="block">{counts.expired} expired</strong>
                <span className="text-xs text-muted">Excluded from recipe matching</span>
              </span>
            </button>
          )}
          {counts.expiring > 0 && (
            <button type="button" onClick={() => setFilter("expiring")} className="card flex items-center gap-3 border-warn/40 bg-warn-soft/60 p-3 text-left">
              <Clock size={18} className="text-warn" aria-hidden />
              <span className="text-sm">
                <strong className="block">{counts.expiring} expiring soon</strong>
                <span className="text-xs text-muted">Use these first</span>
              </span>
            </button>
          )}
          {counts.low > 0 && (
            <button type="button" onClick={() => setFilter("low")} className="card flex items-center gap-3 p-3 text-left">
              <ShoppingBasket size={18} className="text-brand" aria-hidden />
              <span className="text-sm">
                <strong className="block">{counts.low} low stock</strong>
                <span className="text-xs text-muted">1 unit or less remaining</span>
              </span>
            </button>
          )}
        </div>
      )}

      <FormMessage state={banner} />

      <div className="card space-y-3 p-3.5">
        <div className="grid gap-2 md:grid-cols-[1fr_auto_auto]">
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
            <label className="sr-only" htmlFor="kitchen-search">
              Search ingredients
            </label>
            <input
              id="kitchen-search"
              className="input pl-9"
              placeholder="Search your kitchen"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <div>
            <label className="sr-only" htmlFor="kitchen-category">
              Filter by category
            </label>
            <select id="kitchen-category" className="select" value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="all">All categories</option>
              {categories.map((item) => (
                <option key={item.slug} value={item.slug}>
                  {item.icon} {item.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="sr-only" htmlFor="kitchen-sort">
              Sort ingredients
            </label>
            <select
              id="kitchen-sort"
              className="select"
              value={sort}
              onChange={(event) => setSort(event.target.value as (typeof SORTS)[number]["value"])}
            >
              {SORTS.map((option) => (
                <option key={option.value} value={option.value}>
                  Sort: {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {filters.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setFilter(option.value)}
              aria-pressed={filter === option.value}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                filter === option.value
                  ? "border-brand bg-brand-soft text-brand-strong dark:text-brand"
                  : "border-line bg-surface-2 text-muted hover:text-ink"
              }`}
            >
              {option.label} <span className="opacity-60">({option.count})</span>
            </button>
          ))}
          <button type="button" onClick={() => setStaplesOpen(true)} className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline">
            <Sparkles size={13} aria-hidden /> Pantry staples
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Plus size={20} aria-hidden />}
          title={items.length === 0 ? "Your kitchen is empty" : "No ingredients match"}
          description={
            items.length === 0
              ? "Add ingredients manually, speak them, or scan a photo. Nothing is saved until you confirm."
              : "Try clearing the search, changing the category or switching the filter."
          }
          action={
            items.length === 0 ? (
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setAddOpen(true)}>
                Add your first ingredient
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setQuery("");
                  setCategory("all");
                  setFilter("all");
                }}
              >
                Clear filters
              </button>
            )
          }
        />
      ) : (
        <div className="space-y-4">
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.slice(0, visible).map((item) => {
              const days = dayDiff(item.expiry_date);
              const expired = days !== null && days < 0;
              const expiring = days !== null && days >= 0 && days <= 5;
              const categoryMeta = categoryMap.get(item.category);
              return (
                <li
                  key={item.id}
                  className={`card p-4 ${expired ? "border-danger/40 bg-danger-soft/30" : ""}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-base" aria-hidden>
                        {categoryMeta?.icon ?? "🍽️"}
                      </span>
                      <div>
                        <p className="text-sm font-semibold leading-tight">{item.name}</p>
                        <p className="text-xs text-muted">{categoryMeta?.name ?? item.category}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        className="btn btn-icon btn-ghost"
                        aria-label={`Edit ${item.name}`}
                        onClick={() => setEditing(item)}
                      >
                        <Pencil size={14} aria-hidden />
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon btn-ghost"
                        aria-label={`Remove ${item.name}`}
                        onClick={() => setConfirmDelete(item.id)}
                      >
                        <Trash2 size={14} aria-hidden />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {expired ? (
                      <span className="badge badge-danger">Expired {item.expiry_date}</span>
                    ) : expiring ? (
                      <span className="badge badge-warn">
                        {days === 0 ? "Expires today" : `${days} day${days === 1 ? "" : "s"} left`}
                      </span>
                    ) : item.expiry_date ? (
                      <span className="badge badge-neutral">Expires {item.expiry_date}</span>
                    ) : (
                      <span className="badge badge-neutral">No expiry set</span>
                    )}
                    {Number(item.quantity) <= 1 && !expired && <span className="badge badge-warn">Low stock</span>}
                    {item.location && <span className="badge badge-neutral">{item.location}</span>}
                  </div>

                  {confirmDelete === item.id ? (
                    <div className="mt-3 flex items-center gap-2 rounded-xl bg-danger-soft p-2 text-xs text-danger">
                      <span className="flex-1">Remove {item.name}?</span>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        disabled={pending}
                        onClick={() => run(async () => {
                          const result = await deleteIngredientAction(item.id);
                          setConfirmDelete(null);
                          return result;
                        })}
                      >
                        Remove
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmDelete(null)}>
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          className="btn btn-icon btn-outline"
                          aria-label={`Decrease ${item.name}`}
                          disabled={pending}
                          onClick={() => run(() => adjustIngredientQuantityAction(item.id, -stepForUnit(item.unit)))}
                        >
                          <Minus size={14} aria-hidden />
                        </button>
                        <span className="min-w-16 text-center text-sm font-semibold">
                          {formatQuantity(Number(item.quantity))} <span className="text-xs font-normal text-muted">{item.unit}</span>
                        </span>
                        <button
                          type="button"
                          className="btn btn-icon btn-outline"
                          aria-label={`Increase ${item.name}`}
                          disabled={pending}
                          onClick={() => run(() => adjustIngredientQuantityAction(item.id, stepForUnit(item.unit)))}
                        >
                          <Plus size={14} aria-hidden />
                        </button>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={pending}
                        onClick={() => run(() => markIngredientFinishedAction(item.id))}
                        title="Mark as finished and remove"
                      >
                        <Check size={13} aria-hidden /> Finished
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          {filtered.length > visible && (
            <button type="button" className="btn btn-outline w-full" onClick={() => setVisible((value) => value + 24)}>
              Show more ({filtered.length - visible} remaining) <ChevronDown size={15} aria-hidden />
            </button>
          )}
        </div>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add an ingredient" description="Manual entry with quantity, dates and storage.">
        <IngredientForm categories={categories} onSaved={() => setAddOpen(false)} />
      </Modal>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={`Edit ${editing?.name ?? "ingredient"}`}>
        {editing && (
          <IngredientForm item={editing} categories={categories} onSaved={() => setEditing(null)} />
        )}
      </Modal>

      <Modal
        open={voiceOpen}
        onClose={() => setVoiceOpen(false)}
        title="Speak your ingredients"
        description="Speech is converted to structured entries for you to confirm."
      >
        <VoiceEntry
          categories={categories}
          language={voiceLanguage}
          onSaved={() => setVoiceOpen(false)}
        />
      </Modal>

      <Modal
        open={scanOpen}
        onClose={() => setScanOpen(false)}
        title="Scan kitchen ingredients"
        description="Detected items are suggestions. You confirm names and quantities before saving."
        wide
      >
        <ScanEntry categories={categories} aiConfigured={aiConfigured} onSaved={() => setScanOpen(false)} />
      </Modal>

      <Modal
        open={staplesOpen}
        onClose={() => setStaplesOpen(false)}
        title="Confirmed pantry staples"
        description="Only items you confirm here are treated as available without being in your inventory."
      >
        <PantryForm
          initial={pantryStaples}
          onDone={() => {
            setStaplesOpen(false);
            router.refresh();
          }}
        />
      </Modal>
    </div>
  );
}

function PantryForm({ initial, onDone }: { initial: string[]; onDone: () => void }) {
  const [state, formAction] = useActionState(savePantryStaplesAction, null);
  const [selected, setSelected] = useState<string[]>(initial.map((item) => item.toLowerCase()));

  useEffect(() => {
    if (state?.ok) {
      const timer = setTimeout(onDone, 900);
      return () => clearTimeout(timer);
    }
  }, [state, onDone]);

  const options = [...new Set([...COMMON_STAPLES, ...EXTRA_STAPLES])];

  return (
    <form action={formAction} className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {options.map((option) => {
          const checked = selected.includes(option);
          return (
            <label
              key={option}
              className={`flex cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-2 text-xs font-medium ${
                checked ? "border-brand bg-brand-soft text-brand-strong dark:text-brand" : "border-line bg-surface-2"
              }`}
            >
              <input
                type="checkbox"
                name="staples"
                value={option}
                checked={checked}
                onChange={(event) =>
                  setSelected((current) =>
                    event.target.checked ? [...current, option] : current.filter((item) => item !== option),
                  )
                }
                className="h-3.5 w-3.5 accent-[var(--brand)]"
              />
              {option}
            </label>
          );
        })}
      </div>

      <div>
        <label className="label" htmlFor="custom-staples">
          Other staples (comma separated)
        </label>
        <input id="custom-staples" name="customStaples" className="input" placeholder="e.g. kasuri methi, curry powder" />
      </div>

      <p className="text-xs text-muted">
        Pantry staples are treated as available for matching. Do not include perishables you might run out of.
      </p>

      <FormMessage state={state} />
      <SubmitButton className="btn btn-primary w-full">Save pantry staples</SubmitButton>
    </form>
  );
}
