import { getCurrentUser } from "@/lib/auth";
import { PublicHeader } from "@/components/public-header";
import { SiteFooter } from "@/components/site-footer";

export const dynamic = "force-dynamic";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader signedInAs={user ? user.display_name || user.email : null} />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
