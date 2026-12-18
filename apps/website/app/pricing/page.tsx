import type { Metadata } from 'next'
import { PageHero } from '@/components/PageHero'
import { InPageNav } from '@/components/InPageNav'
import { SectionLabel } from '@/components/SectionLabel'
import { CTABand } from '@/components/CTABand'
import { IconCheck } from '@/components/icons'
import { Plans, ConnectServices } from '@/components/PricingCatalog'
import { getPricingCatalog } from '@/lib/api'

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'Compare monthly subscriptions, one-time onboarding fees and Connect service rates.',
}

const NAV_ITEMS = [
  { id: 'subscription', label: 'Subscription' },
  { id: 'setup', label: 'Connect services' },
  { id: 'payments', label: 'Payment fees' },
  { id: 'contract', label: 'Contract terms' },
  { id: 'faq', label: 'Questions' },
]

const INCLUDED = [
  'Member app and admin portal',
  'KYC review',
  'Loans and guarantors',
  'Contributions and ledger',
  'Statements',
  'Dividends workflow',
  'SASRA return drafts',
  'Bulk SMS tools (billed by use)',
  'Audit trail, roles & permissions',
  'Standard support',
]

const CONTRACT_TERMS = [
  'The first term is 12 months and renews each year. Either side can end it with 60 days’ notice before the term ends.',
  'Recurring invoices include the subscription, applicable transaction charges and billable Connect services. Onboarding is invoiced separately.',
  'We give 60 days’ written notice of any price change, and review prices once a year.',
  'Your data stays yours. If you leave, we return it within 14 days.',
  'Full terms are in the Master Service Agreement, which we send before you commit.',
]

const PRICING_FAQ = [
  {
    q: 'When does billing start?',
    a: 'Billing starts when your payment setup is first approved. The subscription is waived for that calendar month. Onboarding, transaction and Connect charges may still apply.',
  },
  {
    q: 'Do members pay anything?',
    a: 'No. The app is free for members.',
  },
  {
    q: 'Are there other fees?',
    a: 'Connect services may carry activation, base or usage fees. Check your agreement for transaction and provider charges.',
  },
  {
    q: 'Why is pricing based on member count?',
    a: 'Our cost to run the platform for you grows with your members, and a flat tier is easier for a board to budget than a per-transaction charge.',
  },
  {
    q: 'Can we cancel during the pilot?',
    a: 'Yes, at any time, at no charge.',
  },
  {
    q: 'Do you discount for unions or groups of SACCOs?',
    a: 'We’re open to it for apex bodies, unions and groups onboarding several SACCOs together — ask us.',
  },
] as const

export default async function PricingPage() {
  const catalog = await getPricingCatalog()
  return (
    <main>
      <PageHero
        eyebrow="Pricing"
        title="Simple pricing, set by your member count"
        subtitle="Compare monthly subscriptions and one-time onboarding fees. Your SACCO’s agreement may include custom pricing."
      />

      <InPageNav items={NAV_ITEMS} />

      <section id="subscription" className="scroll-mt-28 border-b border-rule py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>Monthly subscription</SectionLabel>
          <h2 className="max-w-xl font-serif text-[2rem] leading-tight text-ink sm:text-[2.2rem]">
            Plans by billable membership
          </h2>
          <p className="mt-4 max-w-2xl text-sm text-ink-soft">
            Approved, suspended and exiting memberships count. For group memberships, the declared number of
            members counts, or one if the number is missing.
          </p>
          <Plans catalog={catalog} />
          <ul className="mt-8 grid gap-2 text-sm sm:grid-cols-2">
            {INCLUDED.map((item) => (
              <li key={item} className="flex gap-2">
                <IconCheck className="h-4 w-4 text-mint" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section id="setup" className="scroll-mt-28 border-b border-rule bg-surface py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>Connect services</SectionLabel>
          <h2 className="font-serif text-[2rem] text-ink">Activation, monthly and usage charges</h2>
          <p className="mt-3 max-w-2xl text-sm text-ink-soft">
            Request a quote where no standard price is published. Your SACCO can confirm which services apply
            before activation.
          </p>
          {catalog ? (
            <ConnectServices catalog={catalog} />
          ) : (
            <p className="mt-6">Connect prices are currently unavailable.</p>
          )}
        </div>
      </section>
      <section id="payments" className="scroll-mt-28 border-b border-rule py-16">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>Payment fees</SectionLabel>
          <p className="max-w-2xl text-sm text-ink-soft">
            Payment processing fees depend on the transaction and the SACCO’s agreement. Confirm provider
            charges separately when comparing plans.
          </p>
        </div>
      </section>

      <section id="contract" className="scroll-mt-28 border-b border-rule py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>Contract terms, in plain language</SectionLabel>
          <h2 className="max-w-xl font-serif text-[2rem] leading-tight text-ink sm:text-[2.2rem]">
            No surprises in the fine print
          </h2>
          <ul className="mt-8 max-w-2xl space-y-3 border-t border-rule pt-6">
            {CONTRACT_TERMS.map((t) => (
              <li key={t} className="flex gap-2.5 text-[13.5px] leading-relaxed text-ink-soft">
                <IconCheck className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-mint" />
                <span>{t}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 max-w-2xl text-[12.5px] text-ink-soft">Prices are in Kenya shillings.</p>
        </div>
      </section>

      <section id="faq" className="scroll-mt-28 border-b border-rule bg-surface py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>Pricing questions</SectionLabel>
          <div className="mt-8 divide-y divide-rule">
            {PRICING_FAQ.map((item) => (
              <div key={item.q} className="py-5">
                <div className="mb-2 text-[14.5px] font-semibold text-ink">{item.q}</div>
                <p className="text-[13.5px] leading-relaxed text-ink-soft">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <CTABand
        title={
          <>
            See it with <em className="italic text-violet-light">your own</em> loan products
          </>
        }
        body="Book a 45-minute walkthrough. We reply within two working days."
        buttons={[
          { label: 'Book a demo', href: '/for-saccos#demo' },
          {
            label: 'Start a pilot',
            href: 'mailto:anthony@saccosphere.co.ke?subject=Pilot%20programme',
            variant: 'secondary',
          },
        ]}
      />
    </main>
  )
}
