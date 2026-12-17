import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/PageHero";
import { CtaBand } from "@/components/CtaBand";
import { products } from "@/lib/products";

export const metadata: Metadata = {
  title: "Loans and savings",
  description: "Development, education, emergency and Quick Cash loans, holiday savings and special projects from Sawa Sacco.",
};

export default function Products() {
  const groups = [
    { title: "Loans", items: products.filter((p) => p.kind === "Loan") },
    { title: "Savings", items: products.filter((p) => p.kind === "Savings") },
  ];
  return (
    <>
      <PageHero title="Loans and savings built around members" lead="Fair rates, clear terms and guarantors you choose from among your colleagues.">
        <Link href="/lending-policy" className="btn btn-light">Read the lending policy</Link>
      </PageHero>

      <div className="wrap py-16">
        {groups.map((g) => (
          <section key={g.title} className="mb-14 last:mb-0">
            <h2 className="h-section text-maroon">{g.title}</h2>
            <div className="mt-6 grid gap-5 md:grid-cols-2">
              {g.items.map((p) => (
                <Link key={p.slug} href={`/products/${p.slug}`} className="group flex flex-col rounded-3xl border border-line bg-white p-7 transition-colors hover:border-sawa">
                  <p className="font-display text-3xl text-sawa">{p.keyFact}</p>
                  <h3 className="mt-3 h-card text-maroon group-hover:underline underline-offset-4">{p.name}</h3>
                  <p className="mt-2 text-muted">{p.short}</p>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>

      <section className="bg-paper">
        <div className="wrap py-14">
          <h2 className="h-card text-maroon">Rules that apply to every loan</h2>
          <ul className="mt-5 grid gap-4 md:grid-cols-3">
            {[
              ["Six months first", "You need at least six months of membership before you borrow."],
              ["Three times your deposits", "Your total loans cannot exceed three times your deposits."],
              ["Two thirds of salary", "Savings and repayments together stay within two thirds of gross pay."],
            ].map(([t, d]) => (
              <li key={t} className="rounded-2xl bg-white p-6"><p className="font-display text-lg text-maroon">{t}</p><p className="mt-1 text-muted">{d}</p></li>
            ))}
          </ul>
        </div>
      </section>
      <CtaBand title="Not sure which loan fits?" text="Try the loan calculator on the home page, or call the office and we will walk you through it." />
    </>
  );
}
