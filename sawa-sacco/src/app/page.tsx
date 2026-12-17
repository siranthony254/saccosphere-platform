import Link from "next/link";
import { ArrowRight, Download } from "lucide-react";
import { Bars } from "@/components/Bars";
import { LoanCalculator } from "@/components/LoanCalculator";
import { DocRow } from "@/components/DocRow";
import { CtaBand } from "@/components/CtaBand";
import { products } from "@/lib/products";
import { documents } from "@/lib/documents";
import { site } from "@/lib/site";
import { kes } from "@/lib/format";

const steps = [
  { title: "Download the forms", text: "Get the membership application and the beneficiary declaration form." },
  { title: "Fill them in", text: "Complete both forms, one for you and one naming your beneficiaries." },
  { title: "Attach your documents", text: "A copy of your KRA PIN certificate and your national ID card." },
  { title: "Bring them to our office", text: `${site.address.lines[0]}, ${site.address.city}. Open ${site.hours}.` },
];

export default function Home() {
  const [featured, ...others] = products;
  const latest = documents.filter((d) => d.year === 2025);

  return (
    <>
      {/* Hero: the calculator is the memorable thing on this page */}
      <section className="relative overflow-hidden bg-maroon text-white">
        <Bars animated className="absolute inset-y-0 left-0 hidden h-full pl-6 xl:flex" />
        <div className="wrap relative grid items-center gap-12 py-16 lg:grid-cols-[1.05fr_1fr] lg:py-24">
          <div>
            <h1 className="h-display">Save together. Borrow fairly.</h1>
            <p className="mt-6 max-w-xl text-lg text-white/80 md:text-xl">
              Sawa is a savings and credit co-operative for the FCS Group community. Your savings give your colleagues a fair-rate loan, and theirs do the same for you.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/membership" className="btn btn-primary">How to join</Link>
              <Link href="/products" className="btn btn-outline">See loans and savings</Link>
            </div>
            <p className="mt-8 text-sm text-white/65">
              Member-owned since {site.founded}. Registered under the Co-operative Societies Act, Cap 490.
            </p>
          </div>
          <LoanCalculator />
        </div>
      </section>

      {/* Growth story */}
      <section className="bg-white">
        <div className="wrap grid gap-10 py-20 md:grid-cols-[1fr_1.4fr] md:items-center">
          <h2 className="h-section text-maroon">From 62 colleagues to a Sacco with over KSh 300 million in deposits</h2>
          <div className="prose-sawa text-lg text-muted">
            <p>
              Sawa was registered in June 1983 with 62 members, all drawn from ICEA staff. Deposits then were about {kes(50000)}.
            </p>
            <p>
              By 31 December 2021 the Sacco had grown to <strong className="text-ink">458 members</strong> across the FCS Group and
              related companies, with deposits of <strong className="text-ink">{kes(304897995)}</strong>.
            </p>
            <p><Link href="/about" className="font-semibold text-sawa-dark underline underline-offset-4">Read our story</Link></p>
          </div>
        </div>
      </section>

      {/* Products */}
      <section className="bg-paper">
        <div className="wrap py-20">
          <div className="max-w-2xl">
            <h2 className="h-section text-maroon">Loans and savings built around members</h2>
            <p className="mt-3 text-lg text-muted">Every loan is priced at a fair rate and secured by fellow members. Start with the one that fits your need.</p>
          </div>
          <div className="mt-10 grid gap-5 lg:grid-cols-[1.1fr_1fr]">
            <Link href={`/products/${featured.slug}`} className="group flex flex-col justify-between rounded-3xl bg-maroon p-8 text-white transition-colors hover:bg-maroon-deep">
              <div>
                <p className="text-sm font-semibold text-gold">Our main loan</p>
                <h3 className="mt-2 font-display text-3xl">{featured.name}</h3>
                <p className="mt-3 max-w-md text-white/80">{featured.intro}</p>
              </div>
              <div className="mt-10 flex items-end justify-between gap-4">
                <p className="font-display text-4xl text-gold">{featured.keyFact}</p>
                <span className="inline-flex items-center gap-2 font-semibold">View details <ArrowRight size={18} aria-hidden className="transition-transform group-hover:translate-x-1" /></span>
              </div>
            </Link>
            <ul className="divide-y divide-line rounded-3xl border border-line bg-white">
              {others.map((p) => (
                <li key={p.slug}>
                  <Link href={`/products/${p.slug}`} className="flex items-center justify-between gap-4 p-5 transition-colors hover:bg-blush/60 sm:px-7">
                    <span>
                      <span className="block font-display text-lg text-maroon">{p.name}</span>
                      <span className="block text-[0.95rem] text-muted">{p.short}</span>
                    </span>
                    <span className="hidden shrink-0 rounded-full bg-blush px-3 py-1 text-sm font-semibold text-sawa-dark sm:block">{p.keyFact}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <p className="mt-8"><Link href="/lending-policy" className="font-semibold text-sawa-dark underline underline-offset-4">Read the full lending policy</Link></p>
        </div>
      </section>

      {/* Joining */}
      <section className="bg-white">
        <div className="wrap grid gap-12 py-20 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <h2 className="h-section text-maroon">Joining takes four steps</h2>
            <p className="mt-3 max-w-md text-lg text-muted">
              Open to people within the FCS Group of Companies, former FCS Group employees, and anyone aged 18 or over of good character whose work is within our area of operation.
            </p>
            <dl className="mt-8 grid max-w-md grid-cols-2 gap-4">
              <div className="rounded-2xl bg-blush p-5"><dt className="text-sm text-muted">Registration fee, non-refundable</dt><dd className="mt-1 font-display text-2xl text-maroon">{kes(site.fees.registration)}</dd></div>
              <div className="rounded-2xl bg-blush p-5"><dt className="text-sm text-muted">Minimum share contribution</dt><dd className="mt-1 font-display text-2xl text-maroon">{kes(site.fees.minimumShare)}</dd></div>
            </dl>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/membership" className="btn btn-primary">Membership details</Link>
              <Link href="/downloads" className="btn btn-outline text-maroon"><Download size={18} aria-hidden /> Forms</Link>
            </div>
          </div>
          <ol className="space-y-0">
            {steps.map((s, i) => (
              <li key={s.title} className="flex gap-5 border-b border-line py-6 first:pt-0 last:border-b-0">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-sawa font-display text-xl text-white" aria-hidden>{i + 1}</span>
                <div>
                  <h3 className="h-card text-maroon">{s.title}</h3>
                  <p className="mt-1 text-muted">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Notices */}
      <section className="bg-paper">
        <div className="wrap grid gap-10 py-20 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <h2 className="h-section text-maroon">Latest notices and reports</h2>
            <p className="mt-3 max-w-sm text-lg text-muted">Invitations, minutes and accounts from the most recent annual general meeting.</p>
            <p className="mt-6"><Link href="/notices" className="font-semibold text-sawa-dark underline underline-offset-4">All notices and past years</Link></p>
          </div>
          <ul className="rounded-3xl border border-line bg-white px-6">
            {latest.map((d) => (
              <DocRow key={d.file} title={d.title} file={d.file} dir="documents" meta={d.kind} />
            ))}
          </ul>
        </div>
      </section>

      <CtaBand />
    </>
  );
}
