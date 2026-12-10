import type { Metadata } from "next";
import { requireUser } from "@/lib/guards";
import { getNotifications, syncNotifications } from "@/lib/data";
import { getProfile } from "@/lib/auth";
import { NotificationList } from "@/components/notification-list";

export const metadata: Metadata = { title: "Notifications" };
export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const user = await requireUser();
  await syncNotifications({ id: user.id });
  const [notifications, profile] = await Promise.all([getNotifications(user.id), getProfile(user.id)]);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header>
        <p className="eyebrow">Inbox</p>
        <h1 className="mt-1 text-3xl">Notifications</h1>
        <p className="mt-1 text-sm text-muted">
          Generated from your real inventory, expiry dates, meal plans and shopping lists.
        </p>
      </header>

      <NotificationList notifications={notifications} />

      {profile && (
        <p className="text-xs text-muted">
          Enabled: {[
            profile.notify_expiry ? "expiry" : null,
            profile.notify_low_stock ? "low stock" : null,
            profile.notify_meal ? "meal reminders" : null,
            profile.notify_shopping ? "shopping" : null,
            profile.notify_recipes ? "new recipes" : null,
          ]
            .filter(Boolean)
            .join(", ") || "none"}
          .
        </p>
      )}
    </div>
  );
}
