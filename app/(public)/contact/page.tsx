import type { Metadata } from "next";
import Link from "next/link";
import { Mail, MessageSquare } from "lucide-react";
import { ContactForm } from "@/components/contact-form";

export const metadata: Metadata = { title: "Contact" };

export default function ContactPage() {
  return (
    <div className="container-page max-w-3xl py-12">
      <p className="eyebrow">Contact</p>
      <h1 className="mt-2 text-4xl">Tell us what to fix</h1>
      <p className="mt-3 text-muted">
        Recipe error, account question or a feature request — messages go to the admin inbox of this
        installation.
      </p>

      <div className="mt-6 grid gap-5 md:grid-cols-[1fr_260px]">
        <ContactForm />

        <aside className="space-y-3">
          <div className="card p-4">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <MessageSquare size={15} aria-hidden /> Signed-in shortcuts
            </p>
            <p className="mt-1 text-xs text-muted">
              Report a specific recipe directly from its page so the recipe name is attached automatically.
            </p>
            <Link href="/recipes" className="btn btn-outline btn-sm mt-2 w-full">
              Browse recipes
            </Link>
          </div>
          <div className="card p-4">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <Mail size={15} aria-hidden /> Email delivery
            </p>
            <p className="mt-1 text-xs text-muted">
              This installation does not have an email provider connected. Messages are stored in the database
              for administrators; no automatic reply is sent.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
