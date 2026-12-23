import type { Metadata } from 'next'
import { PageHero } from '@/components/PageHero'
import { SectionLabel } from '@/components/SectionLabel'
import { CTABand } from '@/components/CTABand'
import { DataFlywheel } from '@/components/DataFlywheel'
import { IconLink, IconUsers, IconScore, IconPortfolio, IconCheck } from '@/components/icons'

export const metadata: Metadata = {
  title: 'Network',
  description: 'What becomes possible when many SACCOs use the same platform, with members in control of their data.',
}

const ONLY_TOGETHER = [
  'Show a member everything they hold across all their SACCOs',
  'Recognise members who have saved and repaid well for years',
  'Help people find a SACCO that suits them',
  'Spot fraud that moves from one SACCO to another',
  'Let members guarantee each other across SACCOs',
  'Share running costs, so each SACCO pays less',
]

const CONSENT_RULES = [
  'Each SACCO owns its own members’ records.',
  'Nothing about a member is shared with another SACCO unless that member agrees.',
  'A member can see what they have agreed to share, and withdraw their agreement.',
]

function Feature({
  icon: Icon,
  tone,
  title,
  body,
  example,
  surface,
}: {
  icon: typeof IconLink
  tone: 'violet' | 'indigo'
  title: string
  body: string
  example?: string
  surface?: boolean
}) {
  const box = tone === 'violet' ? 'bg-violet/10' : 'bg-indigo/10'
  const text = tone === 'violet' ? 'text-violet' : 'text-indigo'
  const card = tone === 'violet' ? 'border-violet/20 bg-violet/[0.04]' : 'border-indigo/20 bg-indigo/[0.04]'
  return (
    <section className={`border-b border-rule py-16 ${surface ? 'bg-surface' : ''}`}>
      <div className="mx-auto max-w-page px-6 sm:px-10">
        <div className="grid gap-8 sm:grid-cols-[auto_1fr] sm:items-start">
          <div className={`flex h-12 w-12 items-center justify-center rounded-[10px] ${box}`}>
            <Icon className={`h-6 w-6 ${text}`} />
          </div>
          <div>
            <h2 className="font-serif text-[1.6rem] text-ink">{title}</h2>
            <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-ink-soft">{body}</p>
            {example && (
              <div className={`mt-5 max-w-xl rounded-card border p-5 ${card}`}>
                <div className={`mb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] ${text}`}>For example</div>
                <p className="text-[13px] leading-relaxed text-ink-soft">{example}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

export default function NetworkPage() {
  return (
    <main>
      <PageHero
        eyebrow="The network"
        title="Stronger together, with members in control"
        subtitle="When many SACCOs use the same platform, they can do things no SACCO can do alone. Members decide what is shared."
      />

      <section className="border-b border-rule bg-surface py-12">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>Members come first</SectionLabel>
          <ul className="mt-2 grid gap-3 sm:grid-cols-3">
            {CONSENT_RULES.map((rule) => (
              <li key={rule} className="flex gap-2.5 rounded-lg border border-rule bg-white p-4 text-[13.5px] leading-relaxed text-ink-soft">
                <IconCheck className="mt-0.5 h-4 w-4 flex-shrink-0 text-violet" />
                <span>{rule}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <Feature
        icon={IconLink}
        tone="violet"
        title="See loans at other SACCOs before lending"
        body="With the member’s agreement, a loan officer can see what the member already owes at other SACCOs on the network before approving a new loan. A SACCO working alone cannot see this."
        example="A member is behind on a loan at one SACCO and applies for a new loan at another SACCO the same month. Working alone, the second SACCO sees a clean record. On the network, it can see the existing loan first and lend a safer amount."
      />

      <Feature
        icon={IconUsers}
        tone="indigo"
        surface
        title="Guarantors from any SACCO"
        body="A member can be guaranteed by someone who belongs to a different SACCO on the network. “Not enough guarantors” is one of the most common reasons loans are turned down, and this helps fix it."
        example="A member of a small 400-member SACCO can ask a cousin at another SACCO to guarantee their loan. The system still checks everything the cousin has already guaranteed, so nobody ends up guaranteeing more than they can cover."
      />

      <Feature
        icon={IconScore}
        tone="violet"
        title="Credit for good behaviour"
        body="Credit bureaus mostly record missed payments. They don’t record a member who has saved KSh 5,000 every month for six years without missing once. With the member’s agreement, SaccoSphere can show that good record to the SACCOs they apply to."
      />

      <Feature
        icon={IconPortfolio}
        tone="indigo"
        surface
        title="Everything a member has, in one place"
        body="Savings, loans and dividends from every SACCO a member belongs to, on one phone."
      />

      <section className="border-b border-rule py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>Only possible together</SectionLabel>
          <h2 className="max-w-xl font-serif text-[2rem] leading-tight text-ink sm:text-[2.2rem]">
            Things one SACCO&rsquo;s system can never do on its own
          </h2>
          <p className="mt-4 max-w-2xl text-[14px] leading-relaxed text-ink-soft">
            However good it is, a system used by one SACCO only sees that SACCO. These need more
            than one SACCO on the same platform.
          </p>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2">
            {ONLY_TOGETHER.map((item) => (
              <li key={item} className="flex gap-3 rounded-lg border border-rule bg-white p-4 text-[13.5px] text-ink-soft">
                <IconCheck className="mt-0.5 h-4 w-4 flex-shrink-0 text-violet" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="border-b border-rule bg-surface py-20">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <div className="grid gap-10 sm:grid-cols-[1fr_auto] sm:items-center">
            <div>
              <SectionLabel>Growing together</SectionLabel>
              <h2 className="max-w-md font-serif text-[2rem] leading-tight text-ink sm:text-[2.2rem]">
                Every SACCO that joins makes the network better for all
              </h2>
              <p className="mt-4 max-w-md text-[14px] leading-relaxed text-ink-soft">
                Each new SACCO helps share the running costs and, where members agree, gives
                every SACCO a clearer picture when making lending decisions.
              </p>
            </div>
            <DataFlywheel />
          </div>
        </div>
      </section>

      <CTABand
        title={<>Whichever side you&rsquo;re on, <em className="italic text-violet-light">the network works for you</em></>}
        body="See what changes for your SACCO, or find out if yours is already on SaccoSphere."
        buttons={[
          { label: 'For SACCOs', href: '/for-saccos' },
          { label: 'For members', href: '/for-members', variant: 'secondary' },
        ]}
      />
    </main>
  )
}
