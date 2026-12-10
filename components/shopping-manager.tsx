"use client";

import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Check, CheckCheck, ListPlus, Pencil, Plus, Search, ShoppingBasket, Trash2, X } from "lucide-react";
import {
  addShoppingItemAction,
  clearPurchasedAction,
  createShoppingListAction,
  deleteShoppingItemAction,
  deleteShoppingListAction,
  renameShoppingListAction,
  togglePurchasedAction,
  updateShoppingItemAction,
} from "@/app/actions/shopping";
import { EmptyState, FormMessage, Modal, SubmitButton } from "@/components/ui";
import { formatQuantity, UNIT_OPTIONS } from "@/lib/constants";
import type { ActionState } from "@/lib/action-utils";

type ListRow = { id: string; name: string; item_count?: number; pending_count?: number };
type ItemRow = {
  id: string;
  list_id: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  purchased: number;
};

export function ShoppingManager({
  lists,
  items,
  activeListId,
  categories,
}: {
  lists: ListRow[];
  items: ItemRow[];
  activeListId: string | null;
  categories: Array<{ slug: string; name: string; icon: string }>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [newListOpen, setNewListOpen] = useState(false);
  const [editing, setEditing] = useState<ItemRow | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [listName, setListName] = useState("");
  const [banner, setBanner] = useState<ActionState>(null);
  const activeList = lists.find((list) => list.id === activeListId) ?? lists[0] ?? null;

  const [addState, addAction] = useActionState(addShoppingItemAction, null);
  const [newListState, newListAction] = useActionState(createShoppingListAction, null);

  useEffect(() => {
    if (addState?.ok) {
      setBanner(addState);
      router.refresh();
    }
  }, [addState, router]);

  useEffect(() => {
    if (newListState?.ok) {
      router.refresh();
      setTimeout(() => setNewListOpen(false), 600);
    }
  }, [newListState, router]);

  useEffect(() => {
    if (activeList) setListName(activeList.name);
  }, [activeList]);

  const categoryMeta = useMemo(() => new Map(categories.map((item) => [item.slug, item])), [categories]);

  const listItems = useMemo(() => {
    const search = query.trim().toLowerCase();
    return items
      .filter((item) => item.list_id === activeList?.id)
      .filter((item) => !search || item.name.toLowerCase().includes(search));
  }, [items, activeList?.id, query]);

  const pendingItems = listItems.filter((item) => !item.purchased);
  const purchasedItems = listItems.filter((item) => item.purchased);

  const groups = useMemo(() => {
    const map = new Map<string, ItemRow[]>();
    for (const item of pendingItems) {
      const list = map.get(item.category) ?? [];
      list.push(item);
      map.set(item.category, list);
    }
    return [...map.entries()].sort((a, b) => {
      const aSort = categories.findIndex((category) => category.slug === a[0]);
      const bSort = categories.findIndex((category) => category.slug === b[0]);
      return aSort - bSort;
    });
  }, [pendingItems, categories]);

  function run(action: () => Promise<ActionState>) {
    startTransition(async () => {
      const result = await action();
      setBanner(result);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Shopping</p>
          <h1 className="mt-1 text-3xl">Smart shopping list</h1>
          <p className="mt-1 text-sm text-muted">
            Missing recipe ingredients and planned meals land here, grouped by aisle category.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setNewListOpen(true)}>
            <ListPlus size={15} aria-hidden /> New list
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setAddOpen(true)} disabled={!activeList}>
            <Plus size={15} aria-hidden /> Add item
          </button>
        </div>
      </header>

      <FormMessage state={banner} />

      {lists.length === 0 || !activeList ? (
        <EmptyState
          icon={<ShoppingBasket size={20} aria-hidden />}
          title="No shopping lists yet"
          description="Create a list, or open a recipe and add its missing ingredients automatically."
          action={
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setNewListOpen(true)}>
              Create your first list
            </button>
          }
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[240px_1fr]">
          <aside className="space-y-2">
            <div className="card overflow-hidden p-1">
              {lists.map((list) => (
                <Link
                  key={list.id}
                  href={`/shopping?list=${list.id}`}
                  className={`menu-item ${list.id === activeList.id ? "bg-brand-soft font-semibold text-brand-strong dark:text-brand" : ""}`}
                >
                  <span className="min-w-0 truncate">{list.name}</span>
                  <span className="badge badge-neutral">{Number(list.pending_count ?? 0)}</span>
                </Link>
              ))}
            </div>
            <p className="px-2 text-xs text-muted">
              Purchased items are kept until you clear them, so you can re-add a past list.
            </p>
          </aside>

          <div className="space-y-4">
            <div className="card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {renaming ? (
                  <form
                    className="flex flex-1 items-center gap-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const name = listName.trim();
                      if (!name) return;
                      run(async () => {
                        const result = await renameShoppingListAction(activeList.id, name);
                        if (result?.ok) setRenaming(false);
                        return result;
                      });
                    }}
                  >
                    <label className="sr-only" htmlFor="list-name">
                      List name
                    </label>
                    <input id="list-name" className="input" value={listName} onChange={(event) => setListName(event.target.value)} maxLength={60} />
                    <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>
                      Save
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRenaming(false)}>
                      Cancel
                    </button>
                  </form>
                ) : (
                  <div>
                    <h2 className="text-xl font-semibold">{activeList.name}</h2>
                    <p className="text-xs text-muted">
                      {pendingItems.length} to buy · {purchasedItems.length} purchased
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1">
                  {!renaming && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRenaming(true)}>
                      <Pencil size={14} aria-hidden /> Rename
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={pending || purchasedItems.length === 0}
                    onClick={() => run(() => clearPurchasedAction(activeList.id))}
                  >
                    <CheckCheck size={14} aria-hidden /> Clear purchased
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm text-danger"
                    disabled={pending}
                    onClick={() => {
                      if (!window.confirm(`Delete “${activeList.name}” and all its items?`)) return;
                      run(async () => {
                        const result = await deleteShoppingListAction(activeList.id);
                        if (result?.ok) router.push("/shopping");
                        return result;
                      });
                    }}
                  >
                    <Trash2 size={14} aria-hidden /> Delete list
                  </button>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-2">
                <div className="relative flex-1">
                  <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
                  <label className="sr-only" htmlFor="shopping-search">
                    Search this list
                  </label>
                  <input
                    id="shopping-search"
                    className="input pl-9"
                    placeholder="Search items"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                </div>
              </div>
            </div>

            {listItems.length === 0 ? (
              <EmptyState
                icon={<ShoppingBasket size={20} aria-hidden />}
                title="This list is empty"
                description="Add items manually or open an Almost Ready recipe and add its missing ingredients in one click."
                action={
                  <div className="flex gap-2">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => setAddOpen(true)}>
                      Add item
                    </button>
                    <Link href="/recipes?filter=almost-ready" className="btn btn-outline btn-sm">
                      Browse Almost Ready
                    </Link>
                  </div>
                }
              />
            ) : (
              <div className="space-y-4">
                {groups.map(([slug, groupItems]) => (
                  <section key={slug} className="card p-3">
                    <h3 className="flex items-center gap-2 px-1 pb-2 text-xs font-bold uppercase tracking-[0.1em] text-muted">
                      <span aria-hidden>{categoryMeta.get(slug)?.icon ?? "🍽️"}</span>
                      {categoryMeta.get(slug)?.name ?? slug}
                    </h3>
                    <ul className="divide-y divide-line">
                      {groupItems.map((item) => (
                        <li key={item.id} className="flex items-center gap-3 py-2.5">
                          <button
                            type="button"
                            className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-line bg-card hover:border-brand"
                            aria-label={`Mark ${item.name} as purchased`}
                            disabled={pending}
                            onClick={() => run(() => togglePurchasedAction(item.id))}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium">{item.name}</p>
                            <p className="text-xs text-muted">
                              {formatQuantity(Number(item.quantity))} {item.unit}
                            </p>
                          </div>
                          <button type="button" className="btn btn-icon btn-ghost" aria-label={`Edit ${item.name}`} onClick={() => setEditing(item)}>
                            <Pencil size={14} aria-hidden />
                          </button>
                          <button
                            type="button"
                            className="btn btn-icon btn-ghost"
                            aria-label={`Remove ${item.name}`}
                            disabled={pending}
                            onClick={() => run(() => deleteShoppingItemAction(item.id))}
                          >
                            <X size={15} aria-hidden />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}

                {purchasedItems.length > 0 && (
                  <section className="card p-3">
                    <h3 className="flex items-center gap-2 px-1 pb-2 text-xs font-bold uppercase tracking-[0.1em] text-muted">
                      <Check size={13} aria-hidden /> Purchased
                    </h3>
                    <ul className="divide-y divide-line">
                      {purchasedItems.map((item) => (
                        <li key={item.id} className="flex items-center gap-3 py-2.5">
                          <button
                            type="button"
                            className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-brand bg-brand text-white"
                            aria-label={`Mark ${item.name} as not purchased`}
                            disabled={pending}
                            onClick={() => run(() => togglePurchasedAction(item.id))}
                          >
                            <Check size={12} aria-hidden />
                          </button>
                          <p className="min-w-0 flex-1 text-sm text-muted line-through">{item.name}</p>
                          <span className="text-xs text-muted">
                            {formatQuantity(Number(item.quantity))} {item.unit}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add a shopping item">
        <form action={addAction} className="space-y-3">
          <input type="hidden" name="listId" value={activeList?.id ?? ""} />
          <div>
            <label className="label" htmlFor="shopping-item-name">
              Item
            </label>
            <input id="shopping-item-name" name="name" className="input" required minLength={2} placeholder="Paneer" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="shopping-item-quantity">
                Quantity
              </label>
              <input id="shopping-item-quantity" name="quantity" type="number" min="0.01" step="0.01" defaultValue={1} className="input" required />
            </div>
            <div>
              <label className="label" htmlFor="shopping-item-unit">
                Unit
              </label>
              <select id="shopping-item-unit" name="unit" className="select" defaultValue="piece">
                {UNIT_OPTIONS.map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <FormMessage state={addState} />
          <SubmitButton className="btn btn-primary w-full">Add to list</SubmitButton>
        </form>
      </Modal>

      <Modal open={newListOpen} onClose={() => setNewListOpen(false)} title="Create a shopping list">
        <form action={newListAction} className="space-y-3">
          <div>
            <label className="label" htmlFor="new-list-name">
              List name
            </label>
            <input id="new-list-name" name="name" className="input" required maxLength={60} placeholder="Weekend groceries" />
          </div>
          <FormMessage state={newListState} />
          <SubmitButton className="btn btn-primary w-full">Create list</SubmitButton>
        </form>
      </Modal>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={`Edit ${editing?.name ?? "item"}`}>
        {editing && (
          <form
            className="space-y-3"
            action={(formData) => {
              startTransition(async () => {
                const result = await updateShoppingItemAction(null, formData);
                setBanner(result);
                if (result?.ok) {
                  setEditing(null);
                  router.refresh();
                }
              });
            }}
          >
            <input type="hidden" name="id" value={editing.id} />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="edit-item-quantity">
                  Quantity
                </label>
                <input
                  id="edit-item-quantity"
                  name="quantity"
                  type="number"
                  min="0.01"
                  step="0.01"
                  defaultValue={editing.quantity}
                  className="input"
                  required
                />
              </div>
              <div>
                <label className="label" htmlFor="edit-item-unit">
                  Unit
                </label>
                <select id="edit-item-unit" name="unit" className="select" defaultValue={editing.unit}>
                  {UNIT_OPTIONS.map((unit) => (
                    <option key={unit} value={unit}>
                      {unit}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-outline" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <SubmitButton>Save item</SubmitButton>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
