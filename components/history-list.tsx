"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Star, Trash2, UtensilsCrossed } from "lucide-react";
import { deleteHistoryEntryAction } from "@/app/actions/recipes";
import { EmptyState } from "@/components/ui";

type Entry = {
  id: string;
  recipe_id: string;
  cooked_at: string;
  rating: number | null;
  notes: string | null;
  recipe_name?: string;
  recipe_image?: string;
  recipe_slug?: string;
};

export function HistoryList({ entries, emptyAction }: { entries: Entry[]; emptyAction?: React.ReactNode }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirm, setConfirm] = useState<string | null>(null);

  if (entries.length === 0) {
    return (
      <EmptyState
        icon={<UtensilsCrossed size={20} aria-hidden />}
        title="No cooking history yet"
        description="Open a recipe you have made and tap “I cooked this” to record the date, a rating and what you changed."
        action={emptyAction}
      />
    );
  }

  return (
    <ul className="card divide-y divide-line">
      {entries.map((entry) => (
        <li key={entry.id} className="flex flex-wrap items-start gap-3 p-3.5">
          <Link href={`/recipes/${entry.recipe_slug}`} className="shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={entry.recipe_image} alt="" className="h-14 w-14 rounded-xl object-cover" loading="lazy" />
          </Link>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/recipes/${entry.recipe_slug}`} className="text-sm font-semibold hover:text-brand">
                {entry.recipe_name}
              </Link>
              {entry.rating ? (
                <span className="inline-flex items-center gap-0.5 text-xs text-accent" aria-label={`Rated ${entry.rating} out of 5`}>
                  {Array.from({ length: entry.rating }).map((_, index) => (
                    <Star key={index} size={12} className="fill-current" aria-hidden />
                  ))}
                </span>
              ) : (
                <span className="badge badge-neutral">Unrated</span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-muted">
              Cooked {new Date(entry.cooked_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
            </p>
            {entry.notes && <p className="mt-1 text-sm text-muted">{entry.notes}</p>}
          </div>
          {confirm === entry.id ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                className="btn btn-danger btn-sm"
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    await deleteHistoryEntryAction(entry.id);
                    setConfirm(null);
                    router.refresh();
                  })
                }
              >
                Delete
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirm(null)}>
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-icon btn-ghost"
              aria-label={`Delete history entry for ${entry.recipe_name}`}
              onClick={() => setConfirm(entry.id)}
            >
              <Trash2 size={15} aria-hidden />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
