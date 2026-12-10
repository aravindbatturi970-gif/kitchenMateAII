import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, XCircle } from "lucide-react";
import { verifyEmailAction } from "@/app/actions/auth";

export const metadata: Metadata = { title: "Verify email" };
export const dynamic = "force-dynamic";

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const params = await searchParams;
  const result = params.token
    ? await verifyEmailAction(params.token)
    : { ok: false, message: "This verification link is missing its token." };

  return (
    <div className="text-center">
      <span
        className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${
          result.ok ? "bg-ok-soft text-ok" : "bg-danger-soft text-danger"
        }`}
      >
        {result.ok ? <CheckCircle2 size={26} aria-hidden /> : <XCircle size={26} aria-hidden />}
      </span>
      <h1 className="mt-4 text-2xl">{result.ok ? "Email verified" : "Verification failed"}</h1>
      <p className="mt-2 text-sm text-muted">{result.message}</p>
      <Link href="/login" className="btn btn-primary mt-6 w-full">
        Go to login
      </Link>
    </div>
  );
}
