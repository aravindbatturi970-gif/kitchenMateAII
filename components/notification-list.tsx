"use client";

import Link from "next/link";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bell, BellOff, CalendarDays, CheckCheck, MessageSquare, ShoppingBasket, Sparkles, Trash2, TriangleAlert } from "lucide-react";
import {
  deleteNotificationAction,
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/app/actions/prefs";
import { EmptyState } from "@/components/ui";

type Notification = {
  id: string;
  kind: string;
  title: string;
  body: string;
  link: string | null;
  read_at: string | null;
  created_at: string;
};

const ICONS: Record<string, typeof Bell> = {
  expiry: TriangleAlert,
  low_stock: ShoppingBasket,
  meal: CalendarDays,
  shopping: ShoppingBasket,
  recipes: Sparkles,
  feedback: MessageSquare,
};

export function NotificationList({ notifications }: { notifications: Notification[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const unread = notifications.filter((item) => !item.read_at);

  if (notifications.length === 0) {
    return (
      <EmptyState
        icon={<BellOff size={20} aria-hidden />}
        title="No notifications"
        description="Expiry warnings, meal reminders and shopping nudges will appear here based on your preferences."
        action={
          <Link href="/settings#notifications" className="btn btn-outline btn-sm">
            Notification settings
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">
          {unread.length} unread of {notifications.length}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={pending || unread.length === 0}
            onClick={() =>
              startTransition(async () => {
                await markAllNotificationsReadAction();
                router.refresh();
              })
            }
          >
            <CheckCheck size={15} aria-hidden /> Mark all read
          </button>
          <Link href="/settings#notifications" className="btn btn-ghost btn-sm">
            Preferences
          </Link>
        </div>
      </div>

      <ul className="card divide-y divide-line">
        {notifications.map((notification) => {
          const Icon = ICONS[notification.kind] ?? Bell;
          const isUnread = !notification.read_at;
          return (
            <li key={notification.id} className={`flex gap-3 p-3.5 ${isUnread ? "bg-brand-soft/30" : ""}`}>
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                  notification.kind === "expiry" ? "bg-warn-soft text-warn" : "bg-brand-soft text-brand-strong dark:text-brand"
                }`}
              >
                <Icon size={16} aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className={`text-sm ${isUnread ? "font-semibold" : "font-medium"}`}>{notification.title}</p>
                <p className="mt-0.5 text-sm text-muted">{notification.body}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-muted">
                    {new Date(notification.created_at).toLocaleString(undefined, {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  {notification.link && (
                    <Link href={notification.link} className="link-underline font-semibold text-brand">
                      Open
                    </Link>
                  )}
                  {isUnread && (
                    <button
                      type="button"
                      className="font-semibold text-muted hover:text-brand"
                      disabled={pending}
                      onClick={() =>
                        startTransition(async () => {
                          await markNotificationReadAction(notification.id);
                          router.refresh();
                        })
                      }
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-icon btn-ghost shrink-0"
                aria-label="Dismiss notification"
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    await deleteNotificationAction(notification.id);
                    router.refresh();
                  })
                }
              >
                <Trash2 size={14} aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
