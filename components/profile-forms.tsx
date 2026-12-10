"use client";

import { useActionState, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, KeyRound, MailCheck, Trash2, TriangleAlert, UserRound } from "lucide-react";
import {
  changePasswordAction,
  deleteAccountAction,
  removeAvatarAction,
  requestEmailVerificationAction,
  updateProfileAction,
} from "@/app/actions/auth";
import { FormMessage, Modal, SubmitButton } from "@/components/ui";
import type { ActionState } from "@/lib/action-utils";

export function ProfileForm({
  profile,
  email,
  verified,
}: {
  profile: { display_name: string; bio: string | null; country: string | null; avatar_url: string | null };
  email: string;
  verified: boolean;
}) {
  const router = useRouter();
  const [state, formAction] = useActionState(updateProfileAction, null);
  const [avatar, setAvatar] = useState<string | null>(profile.avatar_url);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [verifyState, setVerifyState] = useState<ActionState>(null);

  async function pickAvatar(file: File | null | undefined) {
    setAvatarError(null);
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setAvatarError("Use a JPG, PNG or WebP image.");
      return;
    }
    if (file.size > 500 * 1024) {
      setAvatarError("Choose an image under 500 KB.");
      return;
    }
    const dataUrl = await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
    if (dataUrl) setAvatar(dataUrl);
  }

  return (
    <section className="card p-5">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <UserRound size={18} aria-hidden /> Your profile
      </h2>

      <form action={formAction} className="mt-4 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          {avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} alt="Your profile picture" className="h-16 w-16 rounded-full object-cover" />
          ) : (
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-soft text-lg font-bold text-brand-strong dark:text-brand">
              {(profile.display_name || email).slice(0, 2).toUpperCase()}
            </span>
          )}
          <div>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              aria-label="Upload profile picture"
              onChange={(event) => pickAvatar(event.target.files?.[0])}
            />
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-outline btn-sm" onClick={() => fileRef.current?.click()}>
                <Camera size={14} aria-hidden /> Change picture
              </button>
              {avatar && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={async () => {
                    await removeAvatarAction();
                    setAvatar(null);
                    router.refresh();
                  }}
                >
                  Remove
                </button>
              )}
            </div>
            {avatarError && <p className="mt-1 text-xs text-danger">{avatarError}</p>}
          </div>
        </div>
        <input type="hidden" name="avatar" value={avatar && avatar.startsWith("data:") ? avatar : ""} />

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="profile-name">
              Display name
            </label>
            <input id="profile-name" name="displayName" className="input" defaultValue={profile.display_name} required minLength={2} />
          </div>
          <div>
            <label className="label" htmlFor="profile-country">
              Country
            </label>
            <input id="profile-country" name="country" className="input" defaultValue={profile.country ?? ""} placeholder="India" />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="profile-bio">
            Short bio
          </label>
          <textarea id="profile-bio" name="bio" rows={3} maxLength={500} className="textarea" defaultValue={profile.bio ?? ""} placeholder="Home cook, weeknight vegetarian, always looking for a 20-minute dinner." />
        </div>

        <div>
          <p className="label">Email address</p>
          <div className="flex flex-wrap items-center gap-2">
            <input className="input max-w-xs" value={email} readOnly aria-label="Email address" />
            {verified ? (
              <span className="badge badge-ok">
                <MailCheck size={12} aria-hidden /> Verified
              </span>
            ) : (
              <span className="badge badge-warn">Not verified</span>
            )}
          </div>
          {!verified && (
            <button
              type="button"
              className="btn btn-ghost btn-sm mt-2"
              onClick={async () => {
                const result = await requestEmailVerificationAction();
                setVerifyState(result);
              }}
            >
              Generate verification link
            </button>
          )}
          <div className="mt-2">
            <FormMessage state={verifyState} />
          </div>
        </div>

        <FormMessage state={state} />
        <div className="flex justify-end">
          <SubmitButton>Save profile</SubmitButton>
        </div>
      </form>
    </section>
  );
}

export function ChangePasswordForm() {
  const [state, formAction] = useActionState(changePasswordAction, null);
  return (
    <section className="card p-5">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <KeyRound size={18} aria-hidden /> Change password
      </h2>
      <form action={formAction} className="mt-3 space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="currentPassword">
              Current password
            </label>
            <input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required className="input" />
          </div>
          <div>
            <label className="label" htmlFor="newPassword">
              New password
            </label>
            <input id="newPassword" name="newPassword" type="password" autoComplete="new-password" required minLength={8} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="confirmPassword">
              Confirm new password
            </label>
            <input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" required minLength={8} className="input" />
          </div>
        </div>
        <FormMessage state={state} />
        <div className="flex justify-end">
          <SubmitButton className="btn btn-outline">Update password</SubmitButton>
        </div>
      </form>
    </section>
  );
}

export function DeleteAccountCard() {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState(deleteAccountAction, null);
  return (
    <section className="card border-danger/30 p-5">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-danger">
        <TriangleAlert size={18} aria-hidden /> Delete account
      </h2>
      <p className="mt-1 text-sm text-muted">
        This permanently removes your inventory, favourites, plans, shopping lists and history. It cannot be
        undone.
      </p>
      <button type="button" className="btn btn-danger btn-sm mt-3" onClick={() => setOpen(true)}>
        <Trash2 size={14} aria-hidden /> Delete my account
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title="Delete your account" description="This action is permanent.">
        <form action={formAction} className="space-y-3">
          <div>
            <label className="label" htmlFor="delete-password">
              Confirm your password
            </label>
            <input id="delete-password" name="password" type="password" required autoComplete="current-password" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="delete-confirmation">
              Type DELETE to confirm
            </label>
            <input id="delete-confirmation" name="confirmation" required className="input" placeholder="DELETE" />
          </div>
          <FormMessage state={state} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-outline" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <SubmitButton className="btn btn-danger">Delete permanently</SubmitButton>
          </div>
        </form>
      </Modal>
    </section>
  );
}
