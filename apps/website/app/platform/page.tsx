import { Explorer } from '@/components/demo/Explorer'
import { AdminPreview, MemberAppShowcase, PortfolioPhone, UssdPhone } from '@/components/demo/Previews'
import type { Metadata } from 'next'
import Link from 'next/link'
import { PageHero } from '@/components/PageHero'
import { InPageNav } from '@/components/InPageNav'
import { FeatureSection } from '@/components/FeatureSection'
import { CTABand } from '@/components/CTABand'
import { SectionLabel } from '@/components/SectionLabel'
import {
  IconPortfolio,
  IconScore,
  IconPhoneCall,
  IconFourEyes,
  IconDoorExit,
  IconBuilding,
  IconLink,
  IconTarget,
  IconUsers,
  IconHeartHand,
  IconCalendarSteps,
  IconSend,
  IconArrowRight,
  IconShield,
} from '@/components/icons'
import { SECTOR_PACKS } from '@/lib/constants'
import { whenLive } from '@/lib/releases'

export const metadata: Metadata = {
  title: 'Platform',
  description:
    'Everything SaccoSphere does for your members, your staff and your board, explained in plain language.',
}

const NAV_ITEMS = [
  { id: 'members', label: 'For members' },
  { id: 'loans', label: 'Loans' },
  { id: 'collections', label: 'Late loans' },
  { id: 'office', label: 'Running the office' },
  { id: 'governance', label: 'AGMs & elections' },
  { id: 'welfare', label: 'Welfare' },
  { id: 'treasury', label: 'Investments' },
  { id: 'checkoff', label: 'Payroll deductions' },
  { id: 'lifecycle', label: 'Leaving & nominees' },
  { id: 'sectors', label: 'Your sector' },
  { id: 'channels', label: 'App, USSD & Paybill' },
  { id: 'connect', label: 'Connect services' },
  { id: 'intelligence', label: 'Intelligence' },
  { id: 'network', label: 'The network' },
]

export default function PlatformPage() {
  return (
    <main>
      <PageHero
        eyebrow="The platform"
        title="Everything your SACCO does, in one place"
        subtitle="One AI-powered platform: your members use an app, your staff use an admin portal, and both see the same records. Nothing to copy between systems, and nothing to reconcile at month-end."
      />

      <InPageNav items={NAV_ITEMS} />
      <Explorer initial="Dashboard" />

      <FeatureSection
        id="members"
        preview={<PortfolioPhone />}
        icon={IconPortfolio}
        eyebrow="For members"
        title="Their whole SACCO life, on their phone"
        intro="Members see every SACCO they belong to in one app, without a separate login for each."
        features={[
          'Savings, loans and dividends from every SACCO in one view',
          'Pay in from M-Pesa with one prompt on the phone, and see it recorded at once',
          'Move money between savings, loan repayments and shares',
          'Set up automatic monthly payments',
          'Download statements any time, no trip to the office',
          'Ask, accept or decline to guarantee a loan, right in the app',
        ]}
      />

      <MemberAppShowcase tone="surface" title="Every membership, in its own words" />

      <FeatureSection
        id="loans"
        preview={<AdminPreview screen="loans" />}
        icon={IconScore}
        eyebrow="Loans"
        title="Loan decisions members can understand"
        intro="Members can check what they qualify for before applying, and they see the full cost of a loan before any money is paid out."
        tone="surface"
        features={[
          'A “what can I borrow?” calculator, before anyone applies',
          'Credit bureau checks built into the loan review',
          'The full yearly cost of each loan, shown before payout',
          ...whenLive('bankPayouts', 'Loans paid out to M-Pesa or to a bank account, checked by a second person'),
          'Guarantors can’t promise more than they can cover, even across SACCOs',
          'Restructure, top up or buy off loans, and waive penalties, with approval',
          'Loan risk grades and provisions calculated the way SASRA requires',
        ]}
      />

      <FeatureSection
        id="collections"
        preview={<AdminPreview screen="collections" />}
        icon={IconPhoneCall}
        eyebrow="Late loans"
        title="Follow up late loans before they become losses"
        intro="Your team sees the most overdue loans first, logs every call, and watches the numbers improve as they work, not weeks later."
        features={[
          'A list of late loans, most overdue first',
          'A record of every call and message that can’t be edited later',
          'Promises to pay, checked automatically each night',
          'Reports showing how much of the loan book is late, and by how long',
          'Recovering from guarantors always needs a second person’s approval',
          'Reminder messages on a schedule you set, with quiet hours',
        ]}
      />

      <FeatureSection
        id="office"
        preview={<AdminPreview screen="counter" />}
        icon={IconFourEyes}
        eyebrow="Running the office"
        title="Good controls, built into the system"
        intro="The person who approves a loan can’t also be the person who pays it out. Not because a policy says so, but because the system won’t allow it."
        tone="surface"
        features={[
          'Two people must approve every payment and sensitive change',
          'A queue for new member applications and ID checks',
          'Dividends declared and approved by different people',
          'Bulk SMS, member import and a full record of every approval',
          'SASRA statutory returns produced from your own records',
          'Staff roles with only the access each job needs',
          'Alerts for unusual transactions that may need reporting',
        ]}
      />

      <FeatureSection
        id="governance"
        preview={<AdminPreview screen="governance" />}
        icon={IconUsers}
        eyebrow="AGMs and elections"
        title="Run meetings and elections properly"
        intro="Plan your AGM, take attendance, vote on motions and keep the minutes, all on the same platform."
        features={[
          'Meetings with agendas, attendance and check-in',
          'Motions and resolutions, with results recorded',
          'Elections by zone, with candidates and results',
          'Minutes stored with the meeting they belong to',
          'Members can start a recall petition where the by-laws allow',
        ]}
      />

      <FeatureSection
        id="welfare"
        preview={<AdminPreview screen="welfare" />}
        icon={IconHeartHand}
        eyebrow="Welfare and benevolent funds"
        title="Look after members when it matters"
        intro="Collect welfare contributions, set the benefits, and pay claims quickly and fairly, including through a partner insurer."
        tone="surface"
        features={[
          'Welfare contributions collected alongside savings',
          'A clear list of benefits and what each one pays',
          'Claims with a document checklist and approval',
          'Payouts recorded through the same ledger as everything else',
          'Premiums sent to partner insurers, with records kept',
        ]}
      />

      <FeatureSection
        id="treasury"
        preview={<AdminPreview screen="treasury" />}
        icon={IconTarget}
        eyebrow="Investments"
        title="Keep track of where the SACCO’s money is invested"
        intro="Record fixed deposits, treasury bills and bonds, and other investments, see the interest they earn, and get reminded before they mature."
        features={[
          'Every investment and the institution holding it',
          'Interest earned, worked out automatically',
          'Reminders before an investment matures',
          'A view of how much money the SACCO can use right now',
        ]}
      />

      <FeatureSection
        id="checkoff"
        preview={<AdminPreview screen="checkoff" />}
        icon={IconBuilding}
        eyebrow="Payroll deductions"
        title="Employer deductions, matched for you"
        intro="When employers deduct savings and loan payments from salaries, SaccoSphere checks what was sent against what was expected and shows you any difference."
        tone="surface"
        features={[
          'Employers and each member’s deduction instructions',
          'Monthly deduction lists you can lock and send',
          'Upload the employer’s payment file and it matches line by line',
          'A list of under- and over-deductions to sort out',
          'See which employers pay late, and by how much',
        ]}
      />

      <FeatureSection
        id="lifecycle"
        preview={<AdminPreview screen="lifecycle" />}
        icon={IconDoorExit}
        eyebrow="Leaving and nominees"
        title="The parts of membership other systems skip"
        intro="A member leaving, naming a nominee or passing away each has its own rules. SaccoSphere handles them properly."
        features={[
          'Notice periods for leaving, with loans set off against savings',
          'Shares transferred to another member when someone leaves',
          'A nominee list, including guardians for children',
          'Claims for members who have died, with a document checklist',
          'Every payout still goes through the same ledger',
        ]}
      />

      <section id="sectors" className="scroll-mt-28 border-b border-rule bg-surface py-16">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>Built for your sector</SectionLabel>
          <h2 className="max-w-xl font-serif text-[2rem] leading-tight text-ink">
            Extra tools for the way your members earn
          </h2>
          <p className="mt-4 max-w-2xl text-[14px] leading-relaxed text-ink-soft">
            Switch on the pack that matches your members. It adds to the Core platform and doesn&rsquo;t
            replace anything.
          </p>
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

      <FeatureSection
        id="channels"
        preview={<UssdPhone />}
        icon={IconSend}
        eyebrow="App, USSD and Paybill"
        title="Reach every member, whatever phone they have"
        intro="Members with smartphones use the app. Everyone else can still save and check balances from any phone."
        features={[
          'The member app for smartphones',
          'A USSD menu that works on any phone',
          ...whenLive('ussdFees', 'Every fee shown on the USSD menu before a member confirms, just like in the app'),
          'Pay in through your SACCO’s Paybill from the M-Pesa menu',
          'SMS receipts and reminders',
          'A free AI assistant in the app that answers members’ questions from their own records',
        ]}
      />

      <FeatureSection
        id="connect"
        preview={<AdminPreview screen="connect" />}
        icon={IconLink}
        eyebrow="Connect services"
        title="Switch on the connections you need"
        intro="Optional links to the services your SACCO already relies on. Each one is switched on per SACCO, with its price agreed first."
        tone="surface"
        features={[
          'Payments: M-Pesa payments in and out of your SACCO',
          'Messages: SMS alerts, one-time codes, receipts and reminders',
          'USSD: SACCO services on any phone',
          'ID checks: confirm a member’s national ID with the government register (IPRS)',
          'Credit checks: check a borrower with a credit bureau (CRB)',
          {
            text: 'AI for admin dashboards: reading documents, explaining reports and answering staff questions (the members’ assistant stays free)',
            release: 'adminAi',
          },
        ]}
      />

      <FeatureSection
        id="intelligence"
        preview={<AdminPreview screen="intelligence" />}
        icon={IconTarget}
        eyebrow="Intelligence"
        title="See problems coming, not just what happened"
        intro="Optional reports and forecasts for your board and managers, worked out every night from your own records, on top of the standard reports every SACCO gets. Choose Insight, Foresight or both. The AI assistant for staff is a separate add-on."
        features={[
          { text: 'Portfolio: which kinds of loans carry the most risk', release: 'portfolioIntelligence' },
          { text: 'Risk: early warning of members likely to fall behind, for your staff to review', release: 'riskIntelligence' },
          { text: 'Treasury: how much cash you’ll have, and when', release: 'treasuryIntelligence' },
          { text: 'Members: who is active, who is going quiet, and how members save and borrow', release: 'memberIntelligence' },
          { text: 'Institution: board dashboards with trends, targets and progress', release: 'institutionalIntelligence' },
          { text: 'Network: shared warning signs from SACCOs that choose to take part, without naming any member', release: 'networkIntelligence' },
        ]}
      />

      <section id="network" className="scroll-mt-28 border-b border-rule bg-surface py-16">
        <div className="mx-auto max-w-page px-6 sm:px-10">
          <SectionLabel>The network</SectionLabel>
          <h2 className="max-w-xl font-serif text-[2rem] leading-tight text-ink">
            Stronger together than any SACCO alone
          </h2>
          <p className="mt-4 max-w-2xl text-[14px] leading-relaxed text-ink-soft">
            Because many SACCOs use SaccoSphere, a loan officer can see whether a borrower already owes
            money at another SACCO, a member can be guaranteed by someone from a different SACCO, and a
            good saver builds a record that follows them. Members&rsquo; information is shared only with
            their recorded consent, and only what a lender needs to decide.
          </p>
          <Link href="/network" className="mt-5 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-violet">
            How the network works
            <IconArrowRight className="arrow-nudge h-3 w-3" />
          </Link>
        </div>
      </section>

      <section className="border-b border-rule py-14">
        <div className="mx-auto flex max-w-page flex-wrap items-center justify-between gap-5 px-6 sm:px-10">
          <div className="flex items-start gap-3">
            <IconShield className="mt-0.5 h-5 w-5 flex-shrink-0 text-violet" />
            <p className="max-w-md text-[13.5px] leading-relaxed text-ink-soft">
              Want to know how we keep records safe and correct? Our security page explains it in plain
              language.
            </p>
          </div>
          <Link href="/security" className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-violet">
            Security and compliance
            <IconArrowRight className="arrow-nudge h-3 w-3" />
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-page px-6 py-14 sm:px-10">
        <p className="text-sm font-semibold text-violet">Coming next</p>
        <h2 className="mt-3 font-serif text-[2rem] text-ink">Cooperatives and microfinance lenders</h2>
        <p className="mt-4 max-w-2xl text-ink-soft">Registration is currently open to SACCOs. Support for other cooperatives and lending-only microfinance institutions is planned.</p>
      </section>
      <CTABand
        title={<>See it with <em className="italic text-violet-light">your own SACCO&rsquo;s numbers</em></>}
        body="On a demo we walk through your member count, your loans and what’s slowing you down today."
        buttons={[
          { label: 'Request a demo', href: '/for-saccos#demo' },
          { label: 'See pricing', href: '/pricing', variant: 'secondary' },
        ]}
      />
    </main>
  )
}
