"use client";

import { useActionState } from "react";
import { submitContactMessageAction } from "@/app/actions/contact";
import { FormMessage, SubmitButton } from "@/components/ui";

export function ContactForm() {
  const [state, formAction] = useActionState(submitContactMessageAction, null);
  return (
    <form action={formAction} className="card space-y-3 p-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="contact-name">
            Your name
          </label>
          <input id="contact-name" name="name" className="input" required minLength={2} />
        </div>
        <div>
          <label className="label" htmlFor="contact-email">
            Email address
          </label>
          <input id="contact-email" name="email" type="email" className="input" required />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="contact-message">
          Message
        </label>
        <textarea id="contact-message" name="message" rows={5} className="textarea" required minLength={10} maxLength={2000} />
      </div>
      <FormMessage state={state} />
      <SubmitButton className="btn btn-primary w-full">Send message</SubmitButton>
      <p className="text-xs text-muted">
        Messages are stored securely in the application database and shown to administrators. Do not include
        passwords or payment details.
      </p>
    </form>
  );
}
