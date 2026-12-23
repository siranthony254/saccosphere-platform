import type { Metadata } from 'next'
import { PageHero } from '@/components/PageHero'
import { InPageNav } from '@/components/InPageNav'
import { SectionLabel } from '@/components/SectionLabel'
import { CTABand } from '@/components/CTABand'
import {
  IconLedger,
  IconFourEyes,
  IconChainHash,
  IconArchive,
  IconShield,
  IconScale,
  IconMail,
  IconCheck,
} from '@/components/icons'
import { CONTACT, mailto } from '@/lib/constants'
import { isLive, whenLive } from '@/lib/releases'

export const metadata: Metadata = {
  title: 'Security & Compliance',
  description: 'How SaccoSphere keeps SACCO records safe, protects member data, and fits within Kenyan regulation.',
}

const NAV_ITEMS = [
  { id: 'position', label: 'Who holds the money' },
  { id: 'architecture', label: 'How records stay safe' },
  { id: 'data-protection', label: 'Data protection' },
  { id: 'licences', label: 'Regulatory framework' },
  { id: 'commitments', label: 'Commitments' },
]

const COMMITMENTS = [
  'Our contract sets a 99.5% monthly uptime target.',
  'Member funds never pass through SaccoSphere. They move straight between the member’s M-Pesa and the SACCO’s own M-Pesa account.',
  isLive('ussdFees')
    ? 'Every fee is shown to the member before they confirm a payment, in the app or on USSD, and every charge to a SACCO is itemised on its invoice.'
    : 'Every fee is shown to the member in the app before they confirm a payment, and every charge to a SACCO is itemised on its invoice.',
  ...whenLive('adminAi', 'AI never changes a record by itself. A person approves every action it suggests.'),
  'If a SACCO leaves, its data is exported to it with transition support, under the terms of its contract.',
  'We do not claim endorsement from SASRA, the Central Bank of Kenya, or the Data Protection Commissioner.',
]

const BADGES = [
  { icon: IconLedger, title: 'Balances can’t be typed over', body: 'Nobody can simply edit a member’s balance. Every shilling in or out is recorded as an entry, and balances are worked out from those entries.' },
  { icon: IconFourEyes, title: 'Two people for every money action', body: 'The person who approves a loan cannot be the person who pays it out. Money actions always need a second person to check them.' },
  { icon: IconChainHash, title: 'Tampering shows up', body: 'Every important change is linked to the one before it. If anyone changes a record behind the system’s back, the next check exposes it.' },
  { icon: IconArchive, title: 'Records kept safely for years', body: 'A copy of the activity log is saved every day to storage that cannot be changed or deleted, so records last as long as regulators expect.' },
  { icon: IconShield, title: 'Private data is locked', body: 'Members’ personal details, credit reports and payment settings are stored encrypted, so they can’t be read if copied.' },
]

const LICENCES = [
  { name: 'Company registration', regulator: 'Business Registration Service', why: 'Lets SaccoSphere sign contracts with SACCOs and operate bank accounts.' },
  { name: 'KRA PIN and VAT registration', regulator: 'Kenya Revenue Authority', why: 'Lets SaccoSphere invoice SACCOs and remit taxes.' },
  { name: 'Data protection registration', regulator: 'Office of the Data Protection Commissioner', why: 'Needed to handle members’ personal data under the Data Protection Act 2019.' },
  { name: 'Payment service provider licence', regulator: 'Central Bank of Kenya', why: 'Needed to charge service fees on payments.' },
  { name: 'SASRA licence', regulator: 'SASRA', why: 'Not required: SaccoSphere is not a SACCO.' },
  { name: 'Banking licence', regulator: 'Central Bank of Kenya', why: 'Not required: SaccoSphere holds no deposits.' },
]

export default function SecurityPage() {
  return (
    <main>
      <PageHero
        eyebrow="Security & compliance"
        title="Your members’ money and records, kept safe"
        subtitle="Members’ money moves straight between their M-Pesa and their SACCO. SaccoSphere never holds it. We keep the records, and we keep them carefully."
      />

      <InPageNav items={NAV_ITEMS} />

      <section id="position" className="scroll-mt-28 border-b border-rule py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>Who holds the money</SectionLabel>
          <h2 className="max-w-xl font-serif text-[2rem] leading-tight text-ink sm:text-[2.2rem]">
            We provide the software. Your SACCO holds the money.
          </h2>
          <div className="mt-10 grid gap-5 sm:grid-cols-2">
            <div className="rounded-card border border-violet/30 bg-violet/[0.04] p-7">
              <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-violet">
                What SaccoSphere is
              </div>
              <div className="mb-3 text-[15px] font-semibold text-ink">A technology and infrastructure provider</div>
              <p className="text-[13px] leading-relaxed text-ink-soft">
                SaccoSphere provides the software your SACCO runs on: records, approvals,
                reports and M-Pesa connections. Your SACCO stays the licensed institution that
                holds members&rsquo; money, just as with any other SACCO software.
              </p>
            </div>
            <div className="rounded-card border border-accent/30 bg-accent/5 p-7">
              <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-accent-dark">
                What SaccoSphere is not
              </div>
              <div className="mb-3 text-[15px] font-semibold text-ink">A bank or a SACCO</div>
              <p className="text-[13px] leading-relaxed text-ink-soft">
                SaccoSphere does not hold members&rsquo; savings and does not lend its own money.
                Because we charge small fees on payments, we need a payment service licence
                from the Central Bank, not a banking or SASRA licence.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="architecture" className="scroll-mt-28 border-b border-rule bg-surface py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>How records stay safe</SectionLabel>
          <h2 className="max-w-xl font-serif text-[2rem] leading-tight text-ink sm:text-[2.2rem]">
            Five safeguards, always on
          </h2>
          <figure className="mt-8 rounded-2xl bg-navy p-6 text-white">
            <figcaption className="mb-5 font-semibold">Example · Who can review a loan?</figcaption>
            <ol className="grid gap-5 sm:grid-cols-3">
              {[
                ['SACCO selection','The officer selects an institution they administer.'],
                ['Review permission','A reviewer can examine the application. Approval requires a separate grant.'],
                ['Approval controls','Where a second decision is required, the request stays pending until another authorised person acts.'],
              ].map(([name,body],i)=><li key={name}>
                <div className="mb-2 text-xs font-bold uppercase tracking-wider text-accent">0{i+1} · {name}</div>
                <p className="text-sm text-white/80">{body}</p>
              </li>)}
            </ol>
          </figure>
          <div
            className="mt-10 grid gap-3"
            style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}
          >
            {BADGES.map((b) => (
              <div key={b.title} className="rounded-card border border-rule bg-white p-6">
                <b.icon className="mb-4 h-6 w-6 text-indigo" />
                <div className="mb-2 text-[13.5px] font-semibold leading-snug text-ink">{b.title}</div>
                <p className="text-[12.5px] leading-relaxed text-ink-soft">{b.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="data-protection" className="scroll-mt-28 border-b border-rule py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>Data protection</SectionLabel>
          <h2 className="max-w-xl font-serif text-[2rem] leading-tight text-ink sm:text-[2.2rem]">
            Members stay in control of their data
          </h2>
          <p className="mt-4 max-w-2xl text-[14px] leading-relaxed text-ink-soft">
            We follow Kenya&rsquo;s Data Protection Act 2019. Members are asked before their data is used,
            can ask what we hold about them, and can ask for it to be deleted. Deletion follows a
            set process and is recorded, while records the law says must be kept are kept for the
            required time. Each SACCO owns its members&rsquo; data, and nothing about a member is
            shared with another SACCO unless that member agrees.
          </p>
        </div>
      </section>

      <section id="licences" className="scroll-mt-28 border-b border-rule bg-surface py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>Licences &amp; registration</SectionLabel>
          <h2 className="max-w-xl font-serif text-[2rem] leading-tight text-ink sm:text-[2.2rem]">
            The regulatory framework we operate in
          </h2>
          <p className="mt-4 max-w-2xl text-[14px] leading-relaxed text-ink-soft">
            The registrations that apply to a company providing software and payment connections to SACCOs, and the ones that don&rsquo;t.
          </p>
          <div className="mt-10 overflow-x-auto rounded-card border border-rule bg-white">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-rule bg-surface text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-soft">
                  <th className="px-5 py-3">Licence or registration</th>
                  <th className="px-5 py-3">Regulator</th>
                  <th className="px-5 py-3">Why it applies</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {LICENCES.map((l) => (
                  <tr key={l.name}>
                    <td className="px-5 py-3.5 font-medium text-ink">{l.name}</td>
                    <td className="px-5 py-3.5 text-ink-soft">{l.regulator}</td>
                    <td className="px-5 py-3.5 text-ink-soft">{l.why}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section id="commitments" className="scroll-mt-28 border-b border-rule py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>Commitments</SectionLabel>
          <h2 className="max-w-xl font-serif text-[2rem] leading-tight text-ink sm:text-[2.2rem]">
            What we commit to, in writing
          </h2>
          <div className="mt-8 max-w-2xl space-y-3 rounded-card border border-rule bg-surface p-7">
            {COMMITMENTS.map((item) => (
              <div key={item} className="flex gap-2.5 text-[13.5px] leading-relaxed text-ink-soft">
                <IconCheck className="mt-0.5 h-4 w-4 flex-shrink-0 text-violet" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-rule py-16">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <div className="flex flex-wrap items-center justify-between gap-5 rounded-card border border-rule bg-white p-7">
            <div className="flex items-start gap-3">
              <IconScale className="mt-0.5 h-5 w-5 flex-shrink-0 text-violet" />
              <p className="max-w-md text-[13.5px] leading-relaxed text-ink-soft">
                Checking us out before you sign? Ask for our full security and compliance overview
                and we&rsquo;ll email it to you.
              </p>
            </div>
            <a
              href={mailto(CONTACT.email, 'Security overview request')}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-navy px-5 py-3 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
            >
              <IconMail className="h-4 w-4" />
              Request the overview
            </a>
          </div>
        </div>
      </section>

      <CTABand
        title={<>Got a question about <em className="italic text-violet-light">safety or compliance?</em></>}
        body="Ask us directly. We'll give you a straight answer."
        buttons={[{ label: 'Email us', href: mailto(CONTACT.email, 'Security question') }]}
      />
    </main>
  )
}
