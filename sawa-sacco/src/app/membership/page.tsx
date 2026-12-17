import type { Metadata } from "next";
import Link from "next/link";
import { Check, FileText, MapPin } from "lucide-react";
import { PageHero } from "@/components/PageHero";
import { site } from "@/lib/site";
import { kes } from "@/lib/format";

export const metadata: Metadata = {
  title: "Join Sawa",
  description: "Who can join Sawa Sacco, what it costs, and the documents you need to apply.",
};

const eligibility = [
  "You are within the FCS Group of Companies, or a former FCS Group employee.",
  "You are 18 years of age or older.",
  "You are a person of good character.",
  "Your employment, occupation or profession is within the Sacco's area of operation.",
];

const steps = [
  "Download the membership application form and the beneficiary declaration form.",
  "Complete both forms.",
  "Attach a copy of your KRA PIN certificate and your national ID card.",
  "Submit everything at the Sawa Sacco office. You can also visit us first to ask questions.",
];

const benefits = [
  ["Easy loan applications", "A short process, with forms you can download."],
  ["Low interest on loans", "One percent a month on a reducing balance."],
  ["A strong capital base", "Deposits of over KSh 304 million as at December 2021."],
  ["Friendly, dedicated staff", "People who know the FCS Group community."],
  ["A strong, active membership", "458 members as at December 2021."],
  ["A common bond", "You save and borrow alongside colleagues you already know."],
];

export default function Membership() {
  return (
    <>
      <PageHero title="Join Sawa" lead="Membership is open to the FCS Group community. Here is who qualifies, what it costs and what to bring.">
        <div className="flex flex-wrap gap-3">
          <Link href="/downloads" className="btn btn-primary">Download the forms</Link>
          <Link href="/contact" className="btn btn-outline">Ask a question</Link>
        </div>
      </PageHero>

      <div className="wrap grid gap-12 py-16 lg:grid-cols-2">
        <section>
          <h2 className="h-section text-maroon">Who can join</h2>
          <ul className="mt-6 space-y-4">
            {eligibility.map((e) => (
              <li key={e} className="flex gap-3"><Check size={22} className="mt-0.5 shrink-0 text-leaf" aria-hidden />{e}</li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="h-section text-maroon">What it costs</h2>
          <dl className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl bg-blush p-6"><dt className="text-muted">Registration fee, non-refundable</dt><dd className="mt-1 font-display text-3xl text-maroon">{kes(site.fees.registration)}</dd></div>
            <div className="rounded-2xl bg-blush p-6"><dt className="text-muted">Minimum share contribution</dt><dd className="mt-1 font-display text-3xl text-maroon">{kes(site.fees.minimumShare)}</dd></div>
          </dl>
        </section>
      </div>

      <section className="bg-paper">
        <div className="wrap grid gap-12 py-16 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <h2 className="h-section text-maroon">How to apply</h2>
            <ol className="mt-8 space-y-6">
              {steps.map((s, i) => (
                <li key={s} className="flex gap-5">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sawa font-display text-lg text-white" aria-hidden>{i + 1}</span>
                  <p className="pt-1.5 text-lg">{s}</p>
                </li>
              ))}
            </ol>
          </div>
          <div className="self-start rounded-3xl bg-white p-7">
            <h3 className="h-card flex items-center gap-2 text-maroon"><MapPin size={22} className="text-sawa" aria-hidden /> Submit your forms at</h3>
            <address className="mt-4 not-italic leading-relaxed">
              {site.address.lines.map((l) => <span key={l} className="block">{l}</span>)}
              <span className="block">{site.address.postal}, {site.address.city}</span>
            </address>
            <p className="mt-4 text-muted">Open {site.hours}.</p>
            <p className="mt-4 flex items-start gap-2 text-sm text-muted"><FileText size={18} className="mt-0.5 shrink-0" aria-hidden />Bring the original ID card for verification.</p>
          </div>
        </div>
      </section>

      <section className="wrap py-16">
        <h2 className="h-section text-maroon">Why members join</h2>
        <ul className="mt-8 grid gap-x-10 gap-y-6 md:grid-cols-2 lg:grid-cols-3">
          {benefits.map(([t, d]) => (
            <li key={t} className="border-t-2 border-sawa pt-4"><p className="font-display text-lg text-maroon">{t}</p><p className="mt-1 text-muted">{d}</p></li>
          ))}
        </ul>
      </section>
    </>
  );
}
