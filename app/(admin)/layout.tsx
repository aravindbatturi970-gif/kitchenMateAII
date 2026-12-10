import { getProfile } from "@/lib/auth";
import { ensureDb, one } from "@/lib/db";
import { requireAdmin } from "@/lib/guards";
import { syncNotifications, unreadNotificationCount } from "@/lib/data";
import { AppShell } from "@/components/app-shell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  await ensureDb();
  const profile = await getProfile(user.id);
  await syncNotifications(user);

  const [unread, pending] = await Promise.all([
    unreadNotificationCount(user.id),
    one<{ count: number }>(
      `SELECT COUNT(*) AS count FROM shopping_list_items i JOIN shopping_lists l ON l.id = i.list_id
        WHERE l.user_id = ? AND i.purchased = 0`,
      [user.id],
    ),
  ]);

  return (
    <AppShell
      user={{
        id: user.id,
        name: profile?.display_name || user.display_name || "",
        email: user.email,
        role: user.role,
        avatarUrl: profile?.avatar_url ?? null,
      }}
      unread={unread}
      pendingShopping={Number(pending?.count ?? 0)}
    >
      {children}
    </AppShell>
  );
}
