import type { Metadata } from 'next'
import { PageHero } from '@/components/PageHero'
import { InPageNav } from '@/components/InPageNav'
import { SectionLabel } from '@/components/SectionLabel'
import { CTABand } from '@/components/CTABand'
import { IconCheck } from '@/components/icons'
import { Plans } from '@/components/PricingCatalog'
import { getPricingCatalog } from '@/lib/api'
import { CONTACT, mailto } from '@/lib/constants'
import {
  PRICING_PILLARS,
  CORE_CAPABILITIES,
  PACKAGE_DIFFERENCES,
  ONBOARDING_COVERS,
  ADDITIONAL_IMPLEMENTATION,
  CONNECT_CHARGE_TYPES,
  CONNECT_SERVICES,
  INTELLIGENCE_MODULES,
  INTELLIGENCE_PACKS,
  PROFESSIONAL_SERVICES,
  SUPPORT_UPGRADES,
  BILLING_STRUCTURE,
  ILLUSTRATIVE_INVOICE,
  CONTRACT_DOCUMENTS,
  TOTAL_COST,
  PRICING_COMMITMENT,
} from '@/lib/pricing'
import { ComingSoon } from '@/components/ComingSoon'
import { isLive, whenLive } from '@/lib/releases'

export const metadata: Metadata = {
  title: 'Pricing',
  description:
    'Core subscription by membership size, one-time onboarding, optional Connect services, transaction service fees, Intelligence modules and professional services.',
}

const NAV_ITEMS = [
  { id: 'overview', label: 'How we charge' },
  { id: 'core', label: 'Core subscription' },
  { id: 'onboarding', label: 'Onboarding' },
  { id: 'connect', label: 'Connect services' },
  { id: 'transactions', label: 'Transaction fees' },
  { id: 'intelligence', label: 'Intelligence' },
  { id: 'professional', label: 'Professional services' },
  { id: 'billing', label: 'Billing & contract' },
  { id: 'total', label: 'Total cost' },
]

const TRANSACTION_FEE_MODEL = [
  {
    title: 'Deposits and loan repayments',
    body: 'A small percentage platform fee is added on top of the amount the member pays in, so the SACCO receives the full amount requested.',
  },
  {
    title: 'Loan disbursements',
    body: 'A flat platform fee, tiered by loan size and capped, is deducted from the approved amount before it is sent to the member’s M-Pesa.',
  },
  {
    title: 'Savings withdrawals',
    body: 'A flat platform fee, tiered by withdrawal size and capped, is deducted from the amount requested.',
  },
  {
    title: 'Safaricom’s charges on payouts',
    body: 'When money is sent to a member’s M-Pesa, Safaricom charges its own fee. A SACCO can choose to pass that fee on to the member, and if it does, the member sees it as a separate line.',
  },
] as const

const SYSTEM_RULES = [
  {
    title: 'Non-custodial',
    body: 'SaccoSphere never holds member funds. Payments move directly between the member’s M-Pesa and the SACCO’s own M-Pesa account.',
  },
  {
    title: 'Fee preview before every payment',
    body: isLive('ussdFees')
      ? 'Before a member confirms, in the app or on USSD, they see the gross amount, the net amount and the platform fee.'
      : 'Before a member confirms, the app shows the gross amount, the net amount and the platform fee.',
  },
  {
    title: 'An immutable record',
    body: 'Every successful transaction records an append-only line item with its gross amount, net amount, fee and the rate applied.',
  },
  {
    title: 'One monthly invoice',
    body: 'On the 1st of each month, the subscription, Connect usage and transaction fees are combined into a single invoice, due within 7 days.',
  },
  ...whenLive('billSoFar', {
    title: 'See your bill before month-end',
    body: 'Your admin portal shows what has been recorded so far, what is still to come, and how much included usage you have left.',
  }),
  ...whenLive('taxOnInvoices', {
    title: 'Tax on its own line',
    body: 'Every invoice shows the amount before tax, the tax and the total, and what each charge was for.',
  }),
] as const

const PRICING_FAQ = [
  {
    q: 'Is AI included?',
    a: isLive('adminAi')
      ? 'Your members’ AI assistant in the app is free and never billed. The AI assistant for your SACCO staff is an optional paid add-on, priced by your number of members and shown before it is switched on. Intelligence is a separate add-on. You set a monthly limit, so AI can never lead to a surprise bill. Later we plan to offer members optional paid AI plans for deeper analysis.'
      : 'Your members’ AI assistant in the app is free and never billed. AI for your SACCO admin dashboards is coming soon as an optional paid add-on, quoted before it is switched on. Later we plan to offer members optional paid AI plans for deeper analysis.',
  },
  {
    q: 'How do we know which package applies?',
    a: isLive('agreedSize')
      ? 'Your package is set by the number of members agreed in your subscription. If you grow past it, nothing stops working and your price does not change on its own. We send you an offer for the next size, and it applies once you accept it.'
      : 'Your package is set by your SACCO’s registered membership capacity under your subscription agreement. If your membership grows past your tier, you move to the next one.',
  },
  {
    q: 'Do we have to buy every service?',
    a: 'No. Every SACCO pays for the Core platform and onboarding. Connect services, Intelligence modules and professional services are optional and only charged once you activate them.',
  },
  {
    q: 'Are accounting, audit and governance tools extra?',
    a: 'No. Essential accounting, audit, governance, financial controls and standard reporting are part of the Core platform in every package.',
  },
  {
    q: 'Do members pay anything?',
    a: 'The member app is free. Transaction service fees apply to payments made through the platform, and the member sees the exact fee before confirming any payment.',
  },
  {
    q: 'Can we pay annually?',
    a: isLive('yearlyBilling')
      ? 'Yes. You can pay for the Core subscription monthly or once a year. Usage such as SMS is still billed each month, and you are never charged twice for the same period.'
      : 'Yes. The Core subscription can be billed monthly or on an agreed annual basis.',
  },
  {
    q: 'Are prices VAT-inclusive?',
    a: 'Your commercial quotation states clearly whether each price is VAT-inclusive or VAT-exclusive. Statutory taxes and third-party charges are shown separately where required.',
  },
  ...whenLive('includedUsage', {
    q: 'Can our package include some SMS or credit checks?',
    a: 'Yes, if it is in your agreement. The included amount is used first, and you pay only for what goes beyond it.',
  }),
  ...whenLive('agreements', {
    q: 'What happens when our agreement ends?',
    a: 'We remind you before the renewal date. You can renew, change your package or leave. If you leave, you get an export of your SACCO’s data and a final bill for what you used.',
  }),
] as const

function RowTable({
  head,
  rows,
  soon = [],
}: {
  head: [string, string]
  rows: readonly (readonly [string, string])[]
  /** Names of rows to mark "Coming soon". */
  soon?: string[]
}) {
  return (
    <div className="mt-6 overflow-x-auto rounded-card border border-rule bg-white">
      <table className="w-full min-w-[440px] text-left text-[13.5px]">
        <thead>
          <tr className="bg-navy text-[11.5px] uppercase tracking-[0.08em] text-white/80">
            <th className="px-5 py-3 font-semibold">{head[0]}</th>
            <th className="px-5 py-3 font-semibold">{head[1]}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-rule">
          {rows.map(([a, b]) => (
            <tr key={a} className="even:bg-surface">
              <td className="px-5 py-3 font-medium text-ink">
                {a}
                {soon.includes(a) && (
                  <span className="mt-1 block">
                    <ComingSoon />
                  </span>
                )}
              </td>
              <td className="px-5 py-3 text-ink-soft">{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Checklist({ items, cols = 2 }: { items: readonly string[]; cols?: 1 | 2 }) {
  return (
    <ul className={`mt-6 grid gap-2.5 text-[13.5px] text-ink-soft ${cols === 2 ? 'sm:grid-cols-2' : ''}`}>
      {items.map((item) => (
        <li key={item} className="flex gap-2.5">
          <IconCheck className="mt-0.5 h-4 w-4 flex-shrink-0 text-violet" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  )
}

function PartHeading({ part, title, intro }: { part: string; title: string; intro?: string }) {
  return (
    <>
      <SectionLabel>{part}</SectionLabel>
      <h2 className="max-w-2xl font-serif text-[2rem] leading-tight text-ink sm:text-[2.2rem]">{title}</h2>
      {intro && <p className="mt-4 max-w-2xl text-[14px] leading-relaxed text-ink-soft">{intro}</p>}
    </>
  )
}

export default async function PricingPage() {
  const catalog = await getPricingCatalog()
  return (
    <main>
      <PageHero
        eyebrow="Pricing"
        title={
          <>
            One platform. Flexible services. <em className="italic text-violet-light">Transparent pricing.</em>
          </>
        }
        subtitle="Pay for the Core platform by membership size, then add only the services your SACCO needs."
      />

      <InPageNav items={NAV_ITEMS} />

      {/* 1. How SaccoSphere charges */}
      <section id="overview" className="scroll-mt-28 border-b border-rule py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <PartHeading
            part="How SaccoSphere charges"
            title="A modular model: the Core, plus what you choose"
            intro="A SACCO pays for the Core platform according to its membership size, then selects additional services depending on its operational needs. It never has to buy every service."
          />
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {PRICING_PILLARS.map((p) => (
              <div key={p.n} className="rounded-card border border-rule bg-white p-6">
                <div className="mb-3 font-serif text-3xl text-violet">{p.n}</div>
                <div className="mb-2 text-[15px] font-semibold text-ink">{p.title}</div>
                <p className="text-[13px] leading-relaxed text-ink-soft">{p.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Part A — Core subscription */}
      <section id="core" className="scroll-mt-28 border-b border-rule bg-surface py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <PartHeading
            part="Part A · Core subscription"
            title="Subscription by membership capacity"
            intro="The Core Subscription gives your SACCO the complete SaccoSphere operating platform. Your package is set by your registered membership capacity."
          />
          <Plans catalog={catalog} />
          <p className="mt-3 text-[12.5px] text-ink-soft">
            Prices in Kenya shillings. Onboarding is a one-time fee, covered in Part B.
          </p>

          <h3 className="mt-14 font-serif text-[1.5rem] text-ink">Included in every package</h3>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {CORE_CAPABILITIES.map((c) => (
              <div key={c.area} className="rounded-card border border-rule bg-white p-6">
                <div className="mb-3 text-[14px] font-semibold text-ink">{c.area}</div>
                <ul className="space-y-1.5 text-[13px] text-ink-soft">
                  {c.items.map((i) => (
                    <li key={i} className="flex gap-2">
                      <IconCheck className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-violet" />
                      <span>{i}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="mt-6 rounded-card border-l-4 border-violet bg-white p-5 text-[13.5px] leading-relaxed text-ink-soft">
            <strong className="text-ink">Essential capabilities are never tiered.</strong> Accounting, audit,
            governance, financial controls and standard reporting are part of the Core platform in every
            package, not reserved for larger SACCOs.
          </div>

          <h3 className="mt-14 font-serif text-[1.5rem] text-ink">How packages differ</h3>
          <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-ink-soft">
            Every package has the same fundamental capabilities. They differ in the scale of resources and
            service around them:
          </p>
          <Checklist items={PACKAGE_DIFFERENCES} />
          <p className="mt-5 text-[13px] text-ink-soft">
            Any additional capacity or specialised service is agreed with your SACCO before it is charged.
          </p>
        </div>
      </section>

      {/* Part B — Onboarding */}
      <section id="onboarding" className="scroll-mt-28 border-b border-rule py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <PartHeading
            part="Part B · Onboarding and implementation"
            title="Set up properly, once"
            intro="Every SACCO goes through an implementation process that configures its platform and prepares it for live operation. The one-time onboarding fee for each package is listed in Part A."
          />
          <h3 className="mt-10 text-[15px] font-semibold text-ink">What onboarding covers</h3>
          <ol className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {ONBOARDING_COVERS.map((item, i) => (
              <li key={item} className="flex gap-3 text-[13.5px] text-ink-soft">
                <span className="w-5 flex-shrink-0 font-semibold text-violet">{i + 1}</span>
                <span>{item}</span>
              </li>
            ))}
          </ol>

          <h3 className="mt-12 text-[15px] font-semibold text-ink">Work quoted separately</h3>
          <p className="mt-2 max-w-2xl text-[13.5px] text-ink-soft">
            Some SACCOs have more complex needs. You receive an implementation scope and cost estimate before
            any of this work begins.
          </p>
          <RowTable head={['Service', 'Pricing basis']} rows={ADDITIONAL_IMPLEMENTATION} />
        </div>
      </section>

      {/* Part C — Connect services */}
      <section id="connect" className="scroll-mt-28 border-b border-rule bg-surface py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <PartHeading
            part="Part C · Connect services"
            title="Integrations you switch on when you need them"
            intro="Connect services link SaccoSphere to external providers and channels. They are optional, and your SACCO receives the applicable pricing before activating any of them."
          />
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {CONNECT_CHARGE_TYPES.map((t) => (
              <div key={t.title} className="rounded-card border-t-2 border-violet bg-white p-5">
                <div className="mb-1.5 text-[14px] font-semibold text-ink">{t.title}</div>
                <p className="text-[12.5px] leading-relaxed text-ink-soft">{t.body}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {CONNECT_SERVICES.map((s) => (
              <article key={s.name} className="rounded-card border border-rule bg-white p-6">
                <h3 className="flex flex-wrap items-center gap-2 text-[15px] font-semibold text-ink">
                  {s.name}
                  {s.release && !isLive(s.release) && <ComingSoon />}
                </h3>
                <p className="mt-1 text-[13px] text-ink-soft">{s.provides}</p>
                <div className="mt-4 rounded-lg bg-violet/[0.06] px-3.5 py-2.5 text-[13px] font-medium text-violet">
                  {s.basis}
                </div>
                <p className="mt-3 text-[12.5px] leading-relaxed text-ink-soft">{s.detail}</p>
              </article>
            ))}
          </div>
          <p className="mt-6 max-w-2xl text-[12.5px] leading-relaxed text-ink-soft">
            ID-check and credit-check rates are estimates. The customer rate is confirmed against the provider agreement and
            disclosed before use. Standard member and admin platform access, including push notifications, is
            part of the Core platform and never becomes a paid Connect service.
          </p>
        </div>
      </section>

      {/* Part D — Transaction service fees */}
      <section id="transactions" className="scroll-mt-28 border-b border-rule py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <PartHeading
            part="Part D · Transaction service fees"
            title="Small, disclosed fees on money that moves through the platform"
            intro="Separately from the subscription and Safaricom’s own tariffs, SaccoSphere charges a platform service fee on financial transactions processed through the platform. The exact rates are set out in your SACCO’s transaction fee terms."
          />
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {TRANSACTION_FEE_MODEL.map((f) => (
              <div key={f.title} className="rounded-card border border-rule bg-white p-6">
                <div className="mb-2 text-[14.5px] font-semibold text-ink">{f.title}</div>
                <p className="text-[13px] leading-relaxed text-ink-soft">{f.body}</p>
              </div>
            ))}
          </div>

          <h3 className="mt-12 text-[15px] font-semibold text-ink">How the system enforces it</h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {SYSTEM_RULES.map((r) => (
              <div key={r.title} className="flex gap-3 rounded-card bg-surface p-5">
                <IconCheck className="mt-0.5 h-4 w-4 flex-shrink-0 text-violet" />
                <div>
                  <div className="mb-1 text-[13.5px] font-semibold text-ink">{r.title}</div>
                  <p className="text-[12.5px] leading-relaxed text-ink-soft">{r.body}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-6 max-w-2xl text-[12.5px] leading-relaxed text-ink-soft">
            Amounts are calculated to whole shillings, so M-Pesa requests always match exactly.
          </p>
        </div>
      </section>

      {/* Part E — Intelligence */}
      <section id="intelligence" className="scroll-mt-28 border-b border-rule bg-surface py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <PartHeading
            part="Part E · Intelligence"
            title="Decision support beyond standard reporting"
            intro="Optional packs that help SACCO leadership understand performance, spot risk early and make better-informed decisions. Intelligence is worked out from your own records and is separate from the AI assistant."
          />
          <RowTable head={['Pack', 'What it includes']} rows={INTELLIGENCE_PACKS.map(([name, body]) => [name, body])} />
          <div className="mt-6" />
          <RowTable
            head={['Module', 'What it tells you']}
            rows={INTELLIGENCE_MODULES.map(([name, body]) => [name, body])}
            soon={INTELLIGENCE_MODULES.filter(([, , release]) => !isLive(release)).map(([name]) => name)}
          />
          <p className="mt-6 max-w-2xl text-[13.5px] leading-relaxed text-ink-soft">
            Each pack has a monthly price set by your SACCO’s number of members, shown in your admin portal before you turn it on.
            A pack starts once the first month’s invoice is paid. If you have both Intelligence and the AI assistant, the assistant can
            use your Intelligence figures in its answers. Standard loan reports, late-loan tracking and management dashboards stay part of the Core.
          </p>
        </div>
      </section>

      {/* Part F — Professional services */}
      <section id="professional" className="scroll-mt-28 border-b border-rule py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <PartHeading
            part="Part F · Professional services"
            title="Specialist help, scoped before it starts"
            intro="For SACCOs that need more than the standard subscription and onboarding. Every engagement has an agreed scope, deliverables, timeline and fee before work begins."
          />
          <RowTable head={['Service', 'Pricing basis']} rows={PROFESSIONAL_SERVICES} />
          {isLive('projectWork') && (
            <p className="mt-6 max-w-2xl text-[13.5px] leading-relaxed text-ink-soft">
              You can follow the agreed work in your admin portal. A stage is billed only after you accept it.
            </p>
          )}
        </div>
      </section>

      {/* Part G — Support, billing and contract */}
      <section id="billing" className="scroll-mt-28 border-b border-rule bg-surface py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <PartHeading
            part="Part G · Support, billing and customer management"
            title="One clear bill, and support that scales with you"
          />

          <h3 className="mt-10 text-[15px] font-semibold text-ink">Support and maintenance</h3>
          <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-ink-soft">
            The Core Subscription includes standard platform maintenance, updates and support. SACCOs that need
            more can add a service-level package with:
          </p>
          <Checklist items={SUPPORT_UPGRADES} />

          <h3 className="mt-12 text-[15px] font-semibold text-ink">What appears on your bill</h3>
          <RowTable head={['Charge', 'Billing frequency']} rows={BILLING_STRUCTURE} />

          <h3 className="mt-12 text-[15px] font-semibold text-ink">Example: a Medium-package SACCO</h3>
          <div className="mt-6 overflow-x-auto rounded-card border border-rule bg-white">
            <table className="w-full min-w-[440px] text-left text-[13.5px]">
              <tbody className="divide-y divide-rule">
                {ILLUSTRATIVE_INVOICE.map(([d, a]) => (
                  <tr key={d}>
                    <td className="px-5 py-3 text-ink">{d}</td>
                    <td className="px-5 py-3 text-right text-ink-soft">{a}</td>
                  </tr>
                ))}
                <tr className="bg-navy text-white">
                  <td className="px-5 py-3 font-semibold">Total</td>
                  <td className="px-5 py-3 text-right font-semibold">Calculated from activated services and usage</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[12.5px] text-ink-soft">
            Every invoice comes with a breakdown. No optional service is charged just because it exists on the
            platform.
          </p>

          <h3 className="mt-12 text-[15px] font-semibold text-ink">Before activation, your SACCO receives</h3>
          <Checklist items={CONTRACT_DOCUMENTS} />
          <p className="mt-5 max-w-2xl text-[13.5px] leading-relaxed text-ink-soft">
            A change in membership capacity may move your SACCO to a different tier, and every additional
            service is authorised before it is activated. The contract also sets out payment dates, renewal,
            suspension for non-payment, termination, data export, transition support and notice periods.
          </p>
          <p className="mt-4 max-w-2xl text-[13.5px] leading-relaxed text-ink-soft">
            Your quotation states whether each price is VAT-inclusive or VAT-exclusive, and shows statutory
            taxes and third-party charges separately where required.
          </p>
        </div>
      </section>

      {/* Part H — Total cost */}
      <section id="total" className="scroll-mt-28 border-b border-rule py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <PartHeading
            part="Part H · Your total cost"
            title="Four components, nothing hidden"
            intro="A SACCO that only needs the Core platform pays its subscription and onboarding fee. A SACCO that needs more pays for those services under its agreed schedule."
          />
          <RowTable head={['Component', 'What it covers']} rows={TOTAL_COST} />
          <p className="mt-3 text-[12.5px] text-ink-soft">
            Payment-provider charges and statutory taxes are shown separately where they apply.
          </p>

          <h3 className="mt-12 text-[15px] font-semibold text-ink">Our pricing commitment</h3>
          <Checklist items={PRICING_COMMITMENT} />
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
            Get a quotation for <em className="italic text-violet-light">your SACCO</em>
          </>
        }
        body="Tell us your membership size and the services you need. We’ll send a full breakdown before anything is activated."
        buttons={[
          { label: 'Request a quotation', href: mailto(CONTACT.salesEmail, 'SaccoSphere quotation') },
          { label: 'Book a demo', href: '/for-saccos#demo', variant: 'secondary' },
        ]}
      />
    </main>
  )
}
