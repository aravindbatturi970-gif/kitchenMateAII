"use client";

import { useEffect } from "react";
import Link from "next/link";
import { TriangleAlert } from "lucide-react";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("KitchenMate error boundary:", error.message);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-danger-soft text-danger">
        <TriangleAlert size={26} aria-hidden />
      </span>
      <h1 className="mt-4 text-3xl">Something burned in the kitchen</h1>
      <p className="mt-2 max-w-md text-sm text-muted">
        The page hit an unexpected error. Your saved data is safe — try again, and if it keeps happening check the
        server logs.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <button type="button" className="btn btn-primary" onClick={reset}>
          Try again
        </button>
        <Link href="/dashboard" className="btn btn-outline">
          Go to dashboard
        </Link>
      </div>
    </div>
  );
}
