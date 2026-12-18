import { Plans } from '@/components/PricingCatalog'
import { getPricingCatalog } from '@/lib/api'
import type { Metadata } from 'next'
import { PageHero } from '@/components/PageHero'
import { SectionLabel } from '@/components/SectionLabel'
import { CTABand } from '@/components/CTABand'
import { IconDesktop, IconPaperStack, IconSplit } from '@/components/icons'
import { ONBOARDING_STEPS, SACCO_FAQ } from '@/lib/constants'

export const metadata: Metadata = {
  title: 'For SACCOs',
  description: 'What changes for your SACCO, how onboarding works, and what it costs.',
}

const OUTCOMES = [
  {
    icon: IconDesktop,
    title: 'Close the books same-day',
    body: 'Numbers the board can see the morning after month-end, not two weeks later.',
  },
  {
    icon: IconPaperStack,
    title: 'Cut loan-committee time',
    body: 'CRB score, guarantor status and cross-SACCO exposure, on the screen before the meeting starts.',
  },
  {
    icon: IconSplit,
    title: 'Stop losing to hidden debt',
    body: 'See a member’s exposure at every other SACCO on the network before you approve, not after.',
  },
]

export default async function ForSaccosPage() {
  const catalog = await getPricingCatalog()
  return (
    <main>
      <PageHero
        eyebrow="For SACCOs"
        title="Everything your SACCO runs on a desktop today, running properly instead"
        subtitle="Membership, loans, savings, dividends and SASRA returns — on one platform, with a ledger that closes itself."
      />

      {/* Outcomes */}
      <section className="border-b border-rule py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>What changes</SectionLabel>
          <h2 className="max-w-xl font-serif text-[2rem] leading-tight text-ink sm:text-[2.4rem]">
            Three things every board notices in month one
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
        </div>
      </section>

      {/* Onboarding */}
      <section className="border-b border-rule bg-surface py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>Getting started</SectionLabel>
          <h2 className="max-w-xl font-serif text-[2rem] leading-tight text-ink sm:text-[2.4rem]">
            Onboarding, not a migration project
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
            Compare monthly fees and one-time onboarding costs. Connect services and transaction fees may also
            apply.
          </p>
          <Plans catalog={catalog} />

          <a
            href="/pricing"
            className="mt-6 inline-flex items-center gap-2 text-[13px] font-semibold text-violet hover:underline"
          >
            See the full pricing breakdown, setup fees and usage costs →
          </a>
        </div>
      </section>

      {/* Case study placeholder */}
      <section className="border-b border-rule bg-surface py-16">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <div className="rounded-card border border-dashed border-rule bg-white px-6 py-10 text-center">
            <p className="text-[13px] text-ink-soft">
              The first SACCO case study — member count, time-to-close, loan-book growth — goes here once we
              have one to tell properly.
            </p>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-b border-rule py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>Questions boards ask first</SectionLabel>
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
        body="Bring your member count and current pain points — we'll tell you honestly whether you're a fit before we show you anything."
        buttons={[{ label: 'Request a demo', href: 'mailto:anthony@saccosphere.co.ke' }]}
      />
    </main>
  )
}
