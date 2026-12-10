"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Eye, EyeOff, LogIn, UserPlus } from "lucide-react";
import {
  loginAction,
  registerAction,
  requestPasswordResetAction,
  resetPasswordAction,
} from "@/app/actions/auth";
import { FormMessage, SubmitButton } from "@/components/ui";

function PasswordField({
  name,
  label,
  autoComplete,
  hint,
}: {
  name: string;
  label: string;
  autoComplete: string;
  hint?: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label className="label" htmlFor={name}>
        {label}
      </label>
      <div className="relative">
        <input
          id={name}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          required
          minLength={8}
          className="input pr-11"
          aria-describedby={hint ? `${name}-hint` : undefined}
        />
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          className="absolute right-1 top-1/2 -translate-y-1/2 rounded-full p-2 text-muted hover:text-ink"
          aria-label={visible ? "Hide password" : "Show password"}
        >
          {visible ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
        </button>
      </div>
      {hint && (
        <p id={`${name}-hint`} className="mt-1 text-xs text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

export function LoginForm({ notice }: { notice?: string }) {
  const [state, formAction] = useActionState(loginAction, null);
  return (
    <div>
      <h1 className="text-3xl">Welcome back</h1>
      <p className="mt-1.5 text-sm text-muted">Log in to see what your kitchen can make today.</p>

      {notice && (
        <p className="mt-4 rounded-xl border border-ok/30 bg-ok-soft px-3 py-2 text-sm text-ok">{notice}</p>
      )}

      <form action={formAction} className="mt-6 space-y-4">
        <div>
          <label className="label" htmlFor="email">
            Email address
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            className="input"
            placeholder="you@example.com"
          />
        </div>

        <PasswordField name="password" label="Password" autoComplete="current-password" />

        <div className="flex items-center justify-between text-sm">
          <Link href="/forgot-password" className="link-underline text-muted hover:text-brand">
            Forgot password?
          </Link>
        </div>

        <FormMessage state={state} />

        <SubmitButton className="btn btn-primary w-full">
          <LogIn size={16} aria-hidden /> Log in
        </SubmitButton>
      </form>

      <p className="mt-5 text-sm text-muted">
        New here?{" "}
        <Link href="/register" className="link-underline font-semibold text-ink">
          Create an account
        </Link>
      </p>
    </div>
  );
}

export function RegisterForm() {
  const [state, formAction] = useActionState(registerAction, null);
  return (
    <div>
      <h1 className="text-3xl">Create your kitchen</h1>
      <p className="mt-1.5 text-sm text-muted">
        One account, one private inventory. Free to start.
      </p>

      <form action={formAction} className="mt-6 space-y-4">
        <div>
          <label className="label" htmlFor="displayName">
            Your name
          </label>
          <input
            id="displayName"
            name="displayName"
            type="text"
            autoComplete="name"
            required
            minLength={2}
            className="input"
            placeholder="Aarav Sharma"
          />
        </div>
        <div>
          <label className="label" htmlFor="email">
            Email address
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            className="input"
            placeholder="you@example.com"
          />
        </div>
        <PasswordField
          name="password"
          label="Password"
          autoComplete="new-password"
          hint="At least 8 characters."
        />
        <PasswordField name="confirmPassword" label="Confirm password" autoComplete="new-password" />

        <FormMessage state={state} />

        <SubmitButton className="btn btn-primary w-full">
          <UserPlus size={16} aria-hidden /> Create account
        </SubmitButton>
      </form>

      <p className="mt-3 text-xs text-muted">
        By creating an account you agree to our{" "}
        <Link href="/terms" className="link-underline">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="link-underline">
          Privacy Policy
        </Link>
        .
      </p>
      <p className="mt-4 text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="link-underline font-semibold text-ink">
          Log in
        </Link>
      </p>
    </div>
  );
}

export function ForgotPasswordForm() {
  const [state, formAction] = useActionState(requestPasswordResetAction, null);
  return (
    <div>
      <h1 className="text-3xl">Reset your password</h1>
      <p className="mt-1.5 text-sm text-muted">
        Enter the email you registered with and we will create a secure reset link.
      </p>

      <form action={formAction} className="mt-6 space-y-4">
        <div>
          <label className="label" htmlFor="email">
            Email address
          </label>
          <input id="email" name="email" type="email" autoComplete="email" required className="input" />
        </div>
        <FormMessage state={state} />
        {state?.link && (
          <Link href={state.link} className="btn btn-outline w-full">
            Open reset link
          </Link>
        )}
        <SubmitButton className="btn btn-primary w-full">Create reset link</SubmitButton>
      </form>

      <p className="mt-5 text-sm text-muted">
        Remembered it?{" "}
        <Link href="/login" className="link-underline font-semibold text-ink">
          Back to login
        </Link>
      </p>
    </div>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction] = useActionState(resetPasswordAction, null);
  return (
    <div>
      <h1 className="text-3xl">Choose a new password</h1>
      <p className="mt-1.5 text-sm text-muted">Your other sessions will be signed out for safety.</p>

      <form action={formAction} className="mt-6 space-y-4">
        <input type="hidden" name="token" value={token} />
        {!token && (
          <p className="rounded-xl border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger">
            This link is missing its token. Request a new reset link.
          </p>
        )}
        <PasswordField
          name="password"
          label="New password"
          autoComplete="new-password"
          hint="At least 8 characters."
        />
        <PasswordField name="confirmPassword" label="Confirm new password" autoComplete="new-password" />
        <FormMessage state={state} />
        <SubmitButton className="btn btn-primary w-full">Update password</SubmitButton>
      </form>

      <p className="mt-5 text-sm text-muted">
        <Link href="/forgot-password" className="link-underline">
          Request a new link
        </Link>
      </p>
    </div>
  );
}
