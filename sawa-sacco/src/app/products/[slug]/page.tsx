import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import { PageHero } from "@/components/PageHero";
import { DocRow } from "@/components/DocRow";
import { getProduct, products } from "@/lib/products";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return products.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = getProduct((await params).slug);
  return product ? { title: product.name, description: product.short } : {};
}

export default async function ProductPage({ params }: Props) {
  const product = getProduct((await params).slug);
  if (!product) notFound();
  const related = (product.related ?? []).map(getProduct).filter((p) => p !== undefined);

  return (
    <>
      <PageHero title={product.name} lead={product.intro}>
        <Link href="/membership" className="btn btn-primary">Join to apply</Link>
      </PageHero>

      <div className="wrap grid gap-12 py-16 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <h2 className="h-section text-maroon">The terms at a glance</h2>
          <dl className="mt-6 divide-y divide-line rounded-3xl border border-line">
            {product.facts.map((f) => (
              <div key={f.label} className="grid gap-1 p-5 sm:grid-cols-[1fr_1.6fr] sm:gap-6 sm:px-7">
                <dt className="text-muted">{f.label}</dt>
                <dd className="font-semibold">{f.value}</dd>
              </div>
            ))}
          </dl>

          <h2 className="h-section mt-14 text-maroon">Good to know</h2>
          <ul className="mt-6 space-y-4">
            {product.conditions.map((c) => (
              <li key={c} className="flex gap-3">
                <Check size={22} className="mt-0.5 shrink-0 text-leaf" aria-hidden />
                <span>{c}</span>
              </li>
            ))}
          </ul>
          <p className="mt-8 text-muted">
            Every loan also follows the Sacco&apos;s general rules on eligibility, repayment and guarantors. <Link href="/lending-policy" className="font-semibold text-sawa-dark underline underline-offset-4">Read the lending policy</Link>.
          </p>
        </div>

        <aside className="space-y-8">
          {product.form && (
            <div className="rounded-3xl bg-blush p-6">
              <h2 className="h-card text-maroon">Apply</h2>
              <p className="mt-2 text-muted">Download the form, complete it and submit it at our office.</p>
              <ul className="mt-2"><DocRow title={product.form.title} file={product.form.file} dir="forms" /></ul>
            </div>
          )}
          {related.length > 0 && (
            <div className="rounded-3xl border border-line p-6">
              <h2 className="h-card text-maroon">You may also need</h2>
              <ul className="mt-3 divide-y divide-line">
                {related.map((r) => (
                  <li key={r.slug}><Link href={`/products/${r.slug}`} className="block py-3 font-semibold hover:text-sawa-dark">{r.name}<span className="block text-sm font-normal text-muted">{r.keyFact}</span></Link></li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
