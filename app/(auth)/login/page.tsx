import type { Metadata } from "next";
import { LoginForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reset?: string; verify?: string }> }) {
  const params = await searchParams;
  const notice = params.reset
    ? "Your password was updated. Log in with your new password."
    : params.verify
      ? "Email verified. You can log in now."
      : undefined;
  return <LoginForm notice={notice} />;
}
