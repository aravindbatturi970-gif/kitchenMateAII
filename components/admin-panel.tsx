"use client";

import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  BookOpen,
  Eye,
  EyeOff,
  FolderPlus,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  TriangleAlert,
  Users,
} from "lucide-react";
import {
  deleteCategoryAction,
  deleteRecipeAction,
  resolveFeedbackAction,
  saveCategoryAction,
  setRecipePublishedAction,
} from "@/app/actions/admin";
import { AdminRecipeEditor, type AdminRecipe } from "@/components/admin-recipe-editor";
import { FormMessage, Modal, SubmitButton } from "@/components/ui";
import type { ActionState } from "@/lib/action-utils";

type Stats = {
  users: number;
  admins: number;
  recipes: number;
  drafts: number;
  inventoryItems: number;
  favourites: number;
  cookedMeals: number;
  openFeedback: number;
  signups7d: number;
  topRecipes: Array<{ name: string; count: number }>;
};

type AdminUser = {
  id: string;
  email: string;
  role: string;
  email_verified: number;
  created_at: string;
  display_name: string;
  inventory_count: number;
  favourites_count: number;
};

type Category = { slug: string; name: string; icon: string; sort: number; usage: number };

type Feedback = {
  id: string;
  message: string;
  status: string;
  created_at: string;
  recipe_name: string | null;
  user_email: string | null;
};

const TABS = [
  { value: "overview", label: "Overview", Icon: Activity },
  { value: "recipes", label: "Recipes", Icon: BookOpen },
  { value: "categories", label: "Categories", Icon: FolderPlus },
  { value: "users", label: "Users", Icon: Users },
  { value: "reports", label: "Reports", Icon: TriangleAlert },
] as const;

export function AdminPanel({
  stats,
  users,
  categories,
  feedback,
  recipes,
  dbHealthy,
  aiConfigured,
}: {
  stats: Stats;
  users: AdminUser[];
  categories: Category[];
  feedback: Feedback[];
  recipes: AdminRecipe[];
  dbHealthy: boolean;
  aiConfigured: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<(typeof TABS)[number]["value"]>("overview");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<AdminRecipe | null>(null);
  const [pending, startTransition] = useTransition();
  const [banner, setBanner] = useState<ActionState>(null);
  const [categoryState, categoryAction] = useActionState(saveCategoryAction, null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">("all");

  useEffect(() => {
    if (categoryState?.ok) {
      setBanner(categoryState);
      router.refresh();
    }
  }, [categoryState, router]);

  const filteredRecipes = useMemo(() => {
    const query = search.trim().toLowerCase();
    return recipes.filter((recipe) => {
      if (statusFilter === "published" && !recipe.isPublished) return false;
      if (statusFilter === "draft" && recipe.isPublished) return false;
      return query
        ? `${recipe.name} ${recipe.cuisine} ${recipe.dietary}`.toLowerCase().includes(query)
        : true;
    });
  }, [recipes, search, statusFilter]);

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
          <p className="eyebrow">Administration</p>
          <h1 className="mt-1 flex items-center gap-2 text-3xl">
            <ShieldCheck size={26} aria-hidden /> Admin dashboard
          </h1>
          <p className="mt-1 text-sm text-muted">Role-protected controls for recipes, users and reports.</p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`badge ${dbHealthy ? "badge-ok" : "badge-danger"}`}>
            Database {dbHealthy ? "reachable" : "unreachable"}
          </span>
          <span className={`badge ${aiConfigured ? "badge-ok" : "badge-warn"}`}>
            AI {aiConfigured ? "configured" : "not configured"}
          </span>
        </div>
      </header>

      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Admin sections">
        {TABS.map(({ value, label, Icon }) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => setTab(value)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
              tab === value
                ? "border-brand bg-brand-soft text-brand-strong dark:text-brand"
                : "border-line bg-card text-muted hover:text-ink"
            }`}
          >
            <Icon size={14} aria-hidden /> {label}
            {value === "reports" && stats.openFeedback > 0 && (
              <span className="rounded-full bg-danger px-1.5 text-[0.6rem] font-bold text-white">{stats.openFeedback}</span>
            )}
          </button>
        ))}
      </div>

      <FormMessage state={banner} />

      {tab === "overview" && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "Registered users", value: stats.users, hint: `${stats.signups7d} in the last 7 days` },
              {
                label: "Published recipes",
                value: stats.recipes,
                hint: `${stats.drafts} draft(s) · ${stats.admins} admin account(s)`,
              },
              { label: "Inventory items", value: stats.inventoryItems, hint: "Across all users" },
              { label: "Meals cooked", value: stats.cookedMeals, hint: `${stats.favourites} favourites saved` },
            ].map((card) => (
              <div key={card.label} className="card p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">{card.label}</p>
                <p className="stat-number mt-2">{card.value}</p>
                <p className="text-xs text-muted">{card.hint}</p>
              </div>
            ))}
          </div>

          <div className="card p-4">
            <h2 className="text-sm font-semibold">Most cooked recipes</h2>
            {stats.topRecipes.length === 0 ? (
              <p className="mt-1 text-sm text-muted">No cooking history logged yet.</p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {stats.topRecipes.map((recipe) => (
                  <li key={recipe.name} className="flex items-center justify-between text-sm">
                    <span>{recipe.name}</span>
                    <span className="badge badge-neutral">{recipe.count}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {tab === "recipes" && (
        <div className="space-y-3">
          <div className="card flex flex-wrap items-center justify-between gap-2 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                className="input max-w-xs"
                placeholder="Search recipes"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label="Search recipes"
              />
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
                {([
                  { value: "all", label: "All" },
                  { value: "published", label: "Published" },
                  { value: "draft", label: "Drafts" },
                ] as const).map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={statusFilter === option.value}
                    onClick={() => setStatusFilter(option.value)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                      statusFilter === option.value
                        ? "border-brand bg-brand-soft text-brand-strong dark:text-brand"
                        : "border-line bg-card text-muted hover:text-ink"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setEditing(null);
                setEditorOpen(true);
              }}
            >
              <Plus size={15} aria-hidden /> New recipe
            </button>
          </div>

          {filteredRecipes.length === 0 && (
            <p className="card p-4 text-sm text-muted">No recipes match this search.</p>
          )}

          <ul className="card divide-y divide-line">
            {filteredRecipes.map((recipe) => (
              <li key={recipe.id} className="flex flex-wrap items-center gap-3 p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={recipe.image} alt="" className="h-10 w-10 rounded-lg object-cover" loading="lazy" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{recipe.name}</p>
                  <p className="text-xs text-muted">
                    {recipe.cuisine} · {recipe.dietary} · {recipe.prepMinutes + recipe.cookMinutes} min
                  </p>
                </div>
                <span className={`badge ${recipe.isPublished ? "badge-ok" : "badge-neutral"}`}>
                  {recipe.isPublished ? "Published" : "Draft"}
                </span>
                <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={pending}
                    onClick={() => run(() => setRecipePublishedAction(recipe.id, !recipe.isPublished))}
                  >
                    {recipe.isPublished ? (
                      <>
                        <EyeOff size={13} aria-hidden /> Unpublish
                      </>
                    ) : (
                      <>
                        <Eye size={13} aria-hidden /> Publish
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      setEditing(recipe);
                      setEditorOpen(true);
                    }}
                  >
                    <Pencil size={13} aria-hidden /> Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm text-danger"
                    disabled={pending}
                    aria-label={`Delete ${recipe.name}`}
                    onClick={() => {
                      if (!window.confirm(`Delete “${recipe.name}” permanently?`)) return;
                      run(() => deleteRecipeAction(recipe.id));
                    }}
                  >
                    <Trash2 size={14} aria-hidden />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === "categories" && (
        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <ul className="card divide-y divide-line">
            {categories.map((category) => (
              <li key={category.slug} className="flex items-center gap-3 p-3">
                <span className="text-lg" aria-hidden>
                  {category.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{category.name}</p>
                  <p className="text-xs text-muted">
                    {category.slug} · {category.usage} ingredient(s)
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm text-danger"
                  disabled={pending || category.usage > 0}
                  title={category.usage > 0 ? "Move ingredients out of this category first" : "Delete category"}
                  onClick={() => run(() => deleteCategoryAction(category.slug))}
                >
                  <Trash2 size={14} aria-hidden />
                </button>
              </li>
            ))}
          </ul>

          <form action={categoryAction} className="card h-fit space-y-3 p-4">
            <h2 className="text-sm font-semibold">Add or update category</h2>
            <div>
              <label className="label" htmlFor="category-name">
                Name
              </label>
              <input id="category-name" name="name" className="input" required minLength={2} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="category-icon">
                  Icon
                </label>
                <input id="category-icon" name="icon" className="input" defaultValue="🍽️" maxLength={4} />
              </div>
              <div>
                <label className="label" htmlFor="category-sort">
                  Sort order
                </label>
                <input id="category-sort" name="sort" type="number" className="input" defaultValue={99} />
              </div>
            </div>
            <FormMessage state={categoryState} />
            <SubmitButton className="btn btn-primary w-full">Save category</SubmitButton>
          </form>
        </div>
      )}

      {tab === "users" && (
        <ul className="card divide-y divide-line">
          {users.map((user) => (
            <li key={user.id} className="flex flex-wrap items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{user.display_name || "Unnamed cook"}</p>
                <p className="truncate text-xs text-muted">{user.email}</p>
              </div>
              <span className={`badge ${user.role === "admin" ? "badge-ok" : "badge-neutral"}`}>{user.role}</span>
              <span className={`badge ${user.email_verified ? "badge-ok" : "badge-warn"}`}>
                {user.email_verified ? "verified" : "unverified"}
              </span>
              <span className="text-xs text-muted">{user.inventory_count} items</span>
              <span className="text-xs text-muted">
                joined {new Date(user.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
              </span>
            </li>
          ))}
        </ul>
      )}

      {tab === "reports" && (
        <ul className="card divide-y divide-line">
          {feedback.length === 0 ? (
            <li className="p-4 text-sm text-muted">No reported recipe errors.</li>
          ) : (
            feedback.map((report) => (
              <li key={report.id} className="space-y-2 p-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`badge ${report.status === "open" ? "badge-warn" : "badge-ok"}`}>{report.status}</span>
                  <span className="text-xs text-muted">
                    {report.recipe_name ?? "General"} · {report.user_email ?? "anonymous"} ·{" "}
                    {new Date(report.created_at).toLocaleDateString()}
                  </span>
                </div>
                <p className="text-sm">{report.message}</p>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={pending}
                  onClick={() =>
                    run(() => resolveFeedbackAction(report.id, report.status === "open" ? "resolved" : "open"))
                  }
                >
                  {report.status === "open" ? "Mark resolved" : "Reopen"}
                </button>
              </li>
            ))
          )}
        </ul>
      )}

      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editing ? `Edit ${editing.name}` : "Create a recipe"}
        description="Ingredients and steps use one line per entry so the data stays structured."
        wide
      >
        {editorOpen && (
          <AdminRecipeEditor
            recipe={editing}
            onDone={() => {
              setEditorOpen(false);
              setEditing(null);
            }}
          />
        )}
      </Modal>
    </div>
  );
}
