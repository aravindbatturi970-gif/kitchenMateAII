"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import {
  Bell,
  BookOpen,
  CalendarDays,
  Carrot,
  ChefHat,
  Heart,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBasket,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { Logo, LogoMark } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { logoutAction } from "@/app/actions/auth";

type ShellUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  avatarUrl: string | null;
};

const GROUPS = [
  {
    label: "Cook",
    links: [
      { href: "/dashboard", label: "Dashboard", Icon: LayoutDashboard },
      { href: "/kitchen", label: "My Kitchen", Icon: Carrot },
      { href: "/recommend", label: "Chef Mode", Icon: ChefHat },
      { href: "/recipes", label: "Recipes", Icon: BookOpen },
      { href: "/assistant", label: "AI Assistant", Icon: Sparkles },
      { href: "/search", label: "Search", Icon: Search },
    ],
  },
  {
    label: "Plan",
    links: [
      { href: "/planner", label: "Meal Planner", Icon: CalendarDays },
      { href: "/shopping", label: "Shopping List", Icon: ShoppingBasket },
    ],
  },
  {
    label: "Library",
    links: [
      { href: "/favourites", label: "Favourites", Icon: Heart },
      { href: "/history", label: "Cooking History", Icon: History },
    ],
  },
  {
    label: "Community",
    links: [
      { href: "/feedback", label: "Feedback & Suggestions", Icon: MessageSquare },
    ],
  },
  {
    label: "Account",
    links: [
      { href: "/notifications", label: "Notifications", Icon: Bell },
      { href: "/settings", label: "Settings", Icon: Settings },
      { href: "/profile", label: "Profile", Icon: UserRound },
    ],
  },
];

function initials(name: string, email: string) {
  return (name.trim() || email).slice(0, 2).toUpperCase();
}

export function AppShell({
  user,
  unread,
  pendingShopping,
  children,
}: {
  user: ShellUser;
  unread: number;
  pendingShopping: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  const nav = (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4 scrollbar-slim" aria-label="Application navigation">
      {GROUPS.map((group) => (
        <div key={group.label}>
          <p className="px-3 pb-1.5 text-[0.65rem] font-bold uppercase tracking-[0.16em] text-muted">
            {group.label}
          </p>
          <div className="space-y-0.5">
            {group.links.map(({ href, label, Icon }) => (
              <Link key={href} href={href} className="nav-link" data-active={isActive(href)}>
                <Icon size={17} aria-hidden />
                <span className="flex-1">{label}</span>
                {href === "/notifications" && unread > 0 && (
                  <span className="rounded-full bg-danger px-1.5 py-0.5 text-[0.65rem] font-bold text-white">
                    {unread > 9 ? "9+" : unread}
                  </span>
                )}
                {href === "/shopping" && pendingShopping > 0 && (
                  <span className="rounded-full bg-warn-soft px-1.5 py-0.5 text-[0.65rem] font-bold text-warn">
                    {pendingShopping}
                  </span>
                )}
              </Link>
            ))}
          </div>
        </div>
      ))}
      {user.role === "admin" && (
        <div>
          <p className="px-3 pb-1.5 text-[0.65rem] font-bold uppercase tracking-[0.16em] text-muted">Admin</p>
          <div className="space-y-0.5">
            {[
              { href: "/admin", label: "Admin dashboard", Icon: ShieldCheck },
              { href: "/admin/revenue", label: "Revenue Dashboard", Icon: Receipt },
              { href: "/admin/feedback", label: "Feedback Management", Icon: MessageSquare },
            ].map(({ href, label, Icon }) => {
              const adminSectionActive =
                href === "/admin"
                  ? pathname === "/admin" ||
                    (pathname.startsWith("/admin/") &&
                      !pathname.startsWith("/admin/revenue") &&
                      !pathname.startsWith("/admin/feedback"))
                  : isActive(href);
              return (
                <Link key={href} href={href} className="nav-link" data-active={adminSectionActive}>
                  <Icon size={17} aria-hidden />
                  <span className="flex-1">{label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </nav>
  );

  const account = (
    <div className="border-t border-line p-3">
      <div className="mb-2 flex items-center justify-between gap-2 px-1">
        <ThemeToggle compact />
        <form
          action={() => {
            startTransition(async () => {
              await logoutAction();
            });
          }}
        >
          <button type="submit" className="btn btn-icon btn-ghost" aria-label="Log out" title="Log out" disabled={pending}>
            <LogOut size={16} aria-hidden />
          </button>
        </form>
      </div>
      <Link href="/profile" className="flex items-center gap-2.5 rounded-xl border border-line bg-surface-2 p-2">
        {user.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.avatarUrl} alt="" className="h-9 w-9 rounded-full object-cover" />
        ) : (
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-brand-strong dark:text-brand">
            {initials(user.name, user.email)}
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{user.name || "Kitchen cook"}</span>
          <span className="block truncate text-xs text-muted">{user.email}</span>
        </span>
      </Link>
    </div>
  );

  return (
    <div className="min-h-screen lg:flex">
      <aside className="sticky top-0 hidden h-screen w-[264px] shrink-0 flex-col border-r border-line bg-card/80 backdrop-blur lg:flex">
        <div className="px-4 py-4">
          <Link href="/dashboard" aria-label="KitchenMate AI dashboard">
            <Logo />
          </Link>
        </div>
        {nav}
        {account}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-surface/85 px-4 backdrop-blur lg:hidden">
          <Link href="/dashboard" aria-label="KitchenMate AI dashboard">
            <span className="flex items-center gap-2">
              <LogoMark size={30} />
              <span className="text-sm font-bold">
                KitchenMate <span className="text-brand">AI</span>
              </span>
            </span>
          </Link>
          <div className="flex items-center gap-1.5">
            <Link href="/notifications" className="btn btn-icon btn-outline relative" aria-label="Notifications">
              <Bell size={17} aria-hidden />
              {unread > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[0.6rem] font-bold text-white">
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </Link>
            <button
              type="button"
              className="btn btn-icon btn-outline"
              aria-expanded={open}
              aria-controls="app-drawer"
              aria-label={open ? "Close navigation" : "Open navigation"}
              onClick={() => setOpen((value) => !value)}
            >
              {open ? <X size={18} aria-hidden /> : <Menu size={18} aria-hidden />}
            </button>
          </div>
        </header>

        {open && (
          <div className="fixed inset-0 z-30 lg:hidden" role="presentation">
            <div className="absolute inset-0 bg-[rgba(9,25,17,0.5)]" onClick={() => setOpen(false)} />
            <div
              id="app-drawer"
              className="animate-fade-in absolute inset-y-0 right-0 flex w-[85%] max-w-xs flex-col border-l border-line bg-card shadow-2xl"
            >
              <div className="flex items-center justify-between px-4 py-4">
                <Logo compact />
                <button type="button" className="btn btn-icon btn-ghost" onClick={() => setOpen(false)} aria-label="Close navigation">
                  <X size={18} aria-hidden />
                </button>
              </div>
              {nav}
              {account}
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-[1350px] flex-1 px-4 pb-24 pt-5 sm:px-6 lg:px-8 lg:pb-12 lg:pt-8">
          {children}
        </main>

        <nav
          className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
          aria-label="Quick navigation"
        >
          <div className="grid grid-cols-5">
            {[
              { href: "/dashboard", label: "Home", Icon: LayoutDashboard },
              { href: "/kitchen", label: "Kitchen", Icon: Carrot },
              { href: "/recipes", label: "Recipes", Icon: BookOpen },
              { href: "/shopping", label: "Shopping", Icon: ShoppingBasket },
              { href: "/assistant", label: "Assistant", Icon: Sparkles },
            ].map(({ href, label, Icon }) => (
              <Link
                key={href}
                href={href}
                className={`flex flex-col items-center gap-0.5 py-2.5 text-[0.65rem] font-semibold ${
                  isActive(href) ? "text-brand" : "text-muted"
                }`}
                aria-current={isActive(href) ? "page" : undefined}
              >
                <Icon size={19} aria-hidden />
                {label}
              </Link>
            ))}
          </div>
        </nav>
      </div>
    </div>
  );
}
