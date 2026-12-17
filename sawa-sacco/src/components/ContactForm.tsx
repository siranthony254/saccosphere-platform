"use client";

import { useState } from "react";
import { site } from "@/lib/site";

/**
 * Opens the member's email app with a pre-filled message to the Sacco.
 * Phase 2: replace with a server action that sends via Resend / SendGrid.
 */
export function ContactForm() {
  const [sent, setSent] = useState(false);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const subject = encodeURIComponent(`${f.get("topic")} enquiry from ${f.get("name")}`);
    const body = encodeURIComponent(`${f.get("message")}\n\nName: ${f.get("name")}\nPhone: ${f.get("phone")}`);
    window.location.href = `mailto:${site.email}?subject=${subject}&body=${body}`;
    setSent(true);
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className="text-sm font-semibold">Full name</label>
          <input id="name" name="name" required className="field mt-1.5" autoComplete="name" />
        </div>
        <div>
          <label htmlFor="phone" className="text-sm font-semibold">Phone number</label>
          <input id="phone" name="phone" type="tel" required className="field mt-1.5" autoComplete="tel" />
        </div>
      </div>
      <div>
        <label htmlFor="topic" className="text-sm font-semibold">What is your question about?</label>
        <select id="topic" name="topic" className="field mt-1.5">
          <option>Joining Sawa</option>
          <option>A loan</option>
          <option>My savings</option>
          <option>Forms and documents</option>
          <option>Something else</option>
        </select>
      </div>
      <div>
        <label htmlFor="message" className="text-sm font-semibold">Message</label>
        <textarea id="message" name="message" required rows={5} className="field mt-1.5" />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className="btn btn-primary">Send message</button>
        {sent && <p role="status" className="text-sm text-leaf">Your email app should open with the message ready to send.</p>}
      </div>
    </form>
  );
}
