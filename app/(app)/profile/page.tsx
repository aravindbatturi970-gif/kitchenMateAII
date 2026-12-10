import type { Metadata } from "next";
import { requireUser } from "@/lib/guards";
import { getProfile } from "@/lib/auth";
import { one } from "@/lib/db";
import { ChangePasswordForm, DeleteAccountCard, ProfileForm } from "@/components/profile-forms";

export const metadata: Metadata = { title: "Profile" };
export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await requireUser();
  const [profile, counts] = await Promise.all([
    getProfile(user.id),
    one<{ recipes: number; favourites: number; cooked: number }>(
      `SELECT
        (SELECT COUNT(*) FROM kitchen_inventory WHERE user_id = ?) AS recipes,
        (SELECT COUNT(*) FROM favourites WHERE user_id = ?) AS favourites,
        (SELECT COUNT(*) FROM cooking_history WHERE user_id = ?) AS cooked`,
      [user.id, user.id, user.id],
    ),
  ]);
  if (!profile) return null;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header>
        <p className="eyebrow">Account</p>
        <h1 className="mt-1 text-3xl">Your profile</h1>
        <p className="mt-1 text-sm text-muted">
          {Number(counts?.recipes ?? 0)} ingredients · {Number(counts?.favourites ?? 0)} saved recipes ·{" "}
          {Number(counts?.cooked ?? 0)} meals cooked
        </p>
      </header>

      <ProfileForm
        profile={{
          display_name: profile.display_name,
          bio: profile.bio,
          country: profile.country,
          avatar_url: profile.avatar_url,
        }}
        email={user.email}
        verified={Boolean(user.email_verified)}
      />

      <ChangePasswordForm />
      <DeleteAccountCard />
    </div>
  );
}
