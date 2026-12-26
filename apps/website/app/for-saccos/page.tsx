import { Plans } from '@/components/PricingCatalog'
import { AdminPreview } from '@/components/demo/Previews'
import { getPricingCatalog } from '@/lib/api'
import type { Metadata } from 'next'
import { PageHero } from '@/components/PageHero'
import { SectionLabel } from '@/components/SectionLabel'
import { CTABand } from '@/components/CTABand'
import { IconDesktop, IconPaperStack, IconSplit, IconCheck } from '@/components/icons'
import { CORE_CAPABILITIES } from '@/lib/pricing'
import { ONBOARDING_STEPS, SACCO_FAQ, SECTOR_PACKS, CONTACT } from '@/lib/constants'
import { DemoRequestForm } from '@/components/DemoRequestForm'

export const metadata: Metadata = {
  title: 'For SACCOs',
  description: 'What changes for your SACCO, what every package includes, how onboarding works, and what it costs.',
}

const OUTCOMES = [
  {
    icon: IconDesktop,
    title: 'Reports in minutes, not weeks',
    body: 'Month-end numbers are ready for the board straight away, because every payment is recorded as it happens.',
  },
  {
    icon: IconPaperStack,
    title: 'Faster loan decisions',
    body: 'The credit check, the guarantors and what the member owes elsewhere are on one screen before the committee meets.',
  },
  {
    icon: IconSplit,
    title: 'Fewer bad loans',
    body: 'See what a borrower already owes at other SACCOs on SaccoSphere before you approve, with their consent.',
  },
]

export default async function ForSaccosPage() {
  const catalog = await getPricingCatalog()
  return (
    <main>
      <PageHero photo="officer"
        eyebrow="For SACCOs"
        title="Everything your SACCO does, on one platform"
        subtitle="From membership applications to SASRA reports, see how your team can manage everyday work in one place."
      />

      {/* Outcomes */}
      <section className="border-b border-rule py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>What changes</SectionLabel>
          <h2 className="max-w-xl font-serif text-[2rem] leading-tight text-ink sm:text-[2.4rem]">
            What your board will notice
          </h2>
          <div className="mt-10 grid gap-5 sm:grid-cols-3">
            {OUTCOMES.map((o) => (
              <div key={o.title} className="rounded-card border border-rule bg-white p-7">
                <o.icon className="mb-5 h-7 w-7 text-violet" />
                <div className="mb-2 text-[15px] font-semibold text-ink">{o.title}</div>
                <p className="text-[13px] leading-relaxed text-ink-soft">{o.body}</p>
              </div>
            ))}
          </div>
          <div className="mt-12 grid gap-8 lg:grid-cols-3">
            <AdminPreview screen="dashboard" />
            <AdminPreview screen="approvals" />
            <AdminPreview screen="ledger" />
          </div>
          <p className="mt-4 text-[12.5px] text-ink-soft">Staff see the menu areas their role allows. Related pages link to each other, and any page is one search away.</p>
        </div>
      </section>

      {/* Onboarding */}
      <section className="border-b border-rule bg-surface py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>Getting started</SectionLabel>
          <h2 className="max-w-xl font-serif text-[2rem] leading-tight text-ink sm:text-[2.4rem]">
            Four steps to go live
          </h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-4">
            {ONBOARDING_STEPS.map((s) => (
              <div key={s.step} className="rounded-card border border-rule bg-white p-6">
                <div className="mb-3 font-serif text-2xl text-violet/40">{s.step}</div>
                <div className="mb-2 text-[14px] font-semibold text-ink">{s.title}</div>
                <p className="text-[12.5px] leading-relaxed text-ink-soft">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="border-b border-rule py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>Pricing</SectionLabel>
          <h2 className="max-w-xl font-serif text-[2rem] leading-tight text-ink sm:text-[2.4rem]">
            Subscription plans by member count
          </h2>
          <p className="mt-4 max-w-2xl text-sm text-ink-soft">
            You pay a monthly fee based on your number of members, plus a one-time setup fee. Extra services
            are optional, and a small fee applies to payments made through the platform.
          </p>
          <Plans catalog={catalog} compact />

          <a
            href="/pricing"
            className="mt-6 inline-flex items-center gap-2 text-[13px] font-semibold text-violet hover:underline"
          >
            See setup fees and all prices →
          </a>
        </div>
      </section>

      {/* Included in every package */}
      <section className="border-b border-rule bg-surface py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>Included in every package</SectionLabel>
          <h2 className="max-w-xl font-serif text-[2rem] leading-tight text-ink sm:text-[2.4rem]">
            The whole operating platform, whatever your size
          </h2>
          <p className="mt-4 max-w-2xl text-sm text-ink-soft">
            A 400-member SACCO and a 40,000-member SACCO get the same core capabilities. Accounting, audit,
            governance and standard reporting are never reserved for larger packages.
          </p>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2">
            {CORE_CAPABILITIES.map((c) => (
              <li key={c.area} className="flex gap-2.5 rounded-lg border border-rule bg-white p-4 text-[13.5px] text-ink">
                <IconCheck className="mt-0.5 h-4 w-4 flex-shrink-0 text-violet" />
                <span>
                  <span className="font-semibold">{c.area}</span>
                  <span className="block text-[12.5px] text-ink-soft">{c.items.slice(0, 3).join(' · ')}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Sector packs */}
      <section className="border-b border-rule py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>Built for your sector</SectionLabel>
          <h2 className="max-w-xl font-serif text-[2rem] leading-tight text-ink sm:text-[2.4rem]">
            Extra tools for the way your members earn
          </h2>
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {SECTOR_PACKS.map((p) => (
              <div key={p.name} className="rounded-lg border border-rule bg-white p-4">
                <div className="mb-1 text-[14px] font-semibold text-ink">{p.name}</div>
                <p className="text-[13px] leading-snug text-ink-soft">{p.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-b border-rule bg-surface py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>Common questions</SectionLabel>
          <div className="mt-8 divide-y divide-rule">
            {SACCO_FAQ.map((item) => (
              <div key={item.q} className="py-5">
                <div className="mb-2 text-[14.5px] font-semibold text-ink">{item.q}</div>
                <p className="text-[13.5px] leading-relaxed text-ink-soft">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <CTABand
        id="demo"
        title={
          <>
            Talk to us about <em className="italic text-violet-light">your SACCO</em>
          </>
        }
        body="Tell us a little about your SACCO and we’ll set up a demo using your own numbers. We’ll tell you honestly if we’re not the right fit."
      >
        <DemoRequestForm to={CONTACT.salesEmail} phone={CONTACT.phone} whatsapp={CONTACT.whatsapp} />
      </CTABand>
    </main>
  )
}
