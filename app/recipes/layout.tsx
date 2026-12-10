import { getCurrentUser, getProfile } from "@/lib/auth";
import { ensureDb, one } from "@/lib/db";
import { syncNotifications, unreadNotificationCount } from "@/lib/data";
import { AppShell } from "@/components/app-shell";
import { PublicHeader } from "@/components/public-header";
import { SiteFooter } from "@/components/site-footer";

export const dynamic = "force-dynamic";

export default async function RecipesLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col">
        <PublicHeader signedInAs={null} />
        <main className="flex-1 py-8">{children}</main>
        <SiteFooter />
      </div>
    );
  }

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
