import type { Metadata } from "next";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { PageHero } from "@/components/PageHero";
import { ContactForm } from "@/components/ContactForm";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact us",
  description: "Visit, call or email Sawa Sacco in Parklands, Nairobi.",
};

export default function Contact() {
  const rows = [
    { icon: MapPin, label: "Visit us", body: (<>{site.address.lines.map((l) => <span key={l} className="block">{l}</span>)}<span className="block">{site.address.postal}, {site.address.city}</span></>) },
    { icon: Phone, label: "Call us", body: (<>{site.phones.map((p) => <a key={p.href} href={p.href} className="block font-semibold text-sawa-dark hover:underline">{p.label}</a>)}</>) },
    { icon: Mail, label: "Email us", body: <a href={`mailto:${site.email}`} className="break-all font-semibold text-sawa-dark hover:underline">{site.email}</a> },
    { icon: Clock, label: "Business hours", body: <>{site.hours}</> },
  ];
  return (
    <>
      <PageHero title="Talk to us" lead="Questions about joining, a loan or your savings? We are happy to help." />
      <div className="wrap grid gap-12 py-16 lg:grid-cols-[1fr_1.2fr]">
        <ul className="space-y-7">
          {rows.map(({ icon: Icon, label, body }) => (
            <li key={label} className="flex gap-4">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-blush text-sawa-dark" aria-hidden><Icon size={22} /></span>
              <div><h2 className="font-display text-lg text-maroon">{label}</h2><div className="mt-0.5">{body}</div></div>
            </li>
          ))}
        </ul>
        <div className="rounded-3xl border border-line bg-white p-7 sm:p-9">
          <h2 className="h-card text-maroon">Send us a message</h2>
          <div className="mt-6"><ContactForm /></div>
        </div>
      </div>
    </>
  );
}
