import type { Metadata } from 'next'
import { Plans } from '@/components/PricingCatalog'
import { SectionLabel } from '@/components/SectionLabel'
import { IconCheck } from '@/components/icons'
import { JoinForm, ReplyForm } from '@/components/PilotForms'
import { DeclineLink, DemoButton, PilotPage } from '@/components/PilotPage'
import { getPricingCatalog } from '@/lib/api'

// A private page: kept out of search engines, and its address (which holds
// the SACCO's key) is never passed on to the sites it links to.
export const metadata: Metadata = {
  title: 'Pilot program',
  description: 'An invitation to join the SaccoSphere pilot program.',
  robots: { index: false, follow: false },
  referrer: 'strict-origin',
}

const OFFER = [
  {
    title: 'One month free',
    body: 'Your first monthly fee is for your second month. The free month starts on the day you go live.',
  },
  {
    title: 'The same price for 12 months',
    body: 'Your monthly price does not change for 12 months from the day you go live.',
  },
  { title: 'Training and moving your records', body: 'We train your staff and help bring your existing records in.' },
  {
    title: 'A direct line to our founders',
    body: 'You speak to the people building SaccoSphere, so your needs are heard first.',
  },
]

const PEOPLE = [
  {
    who: 'Your members',
    points: [
      'See savings, loans and dividends on their phone, and download statements.',
      'Apply for loans and answer guarantor requests in the app.',
      'Save from M-Pesa with one prompt, once your Paybill is connected.',
      'Ask a free AI assistant about their own account.',
    ],
  },
  {
    who: 'Your staff',
    points: [
      'Handle members, savings, loans, dividends and payroll deductions in one place.',
      'See the guarantors and what a borrower already owes before deciding on a loan.',
      'Follow up late loans from one list, most overdue first.',
    ],
  },
  {
    who: 'Your board',
    points: [
      'Get month-end figures from records that are updated as payments happen.',
      'Know that money actions need a second person to approve them.',
      'Produce SASRA returns from your own records.',
      'Run meetings, votes and elections, with the results kept.',
    ],
  },
]

const SAFE = [
  'SaccoSphere keeps the records and never holds your money. Payments move between the member’s M-Pesa and your SACCO’s own account.',
  'Nobody can simply type over a member’s balance. It comes from the entries behind it.',
  'Important actions are logged in a way that shows later tampering.',
  'Each SACCO sees only its own records, and private details are encrypted when stored.',
]

const STEPS = [
  ['Join the pilot', 'You tell us you are interested and what your SACCO needs.'],
  ['Meet us', 'We visit you or call, show you the system and answer your board’s questions.'],
  ['Written price', 'You get a quotation for your SACCO.'],
  [
    'Contract, in January',
    'It comes with our company and data protection documents for your board to check. Only now does anything become binding.',
  ],
  ['Setup', 'We move your records in, check the opening balances with you and train your staff.'],
  ['Go live', 'You choose the date once you are satisfied with the checks. Your free month starts that day.'],
]

type SectionProps = { id?: string; label: string; title: string; tinted?: boolean; children: React.ReactNode }

function Section({ id, label, title, tinted, children }: SectionProps) {
  return (
    <section id={id} className={`scroll-mt-16 border-b border-rule py-16 sm:py-20 ${tinted ? 'bg-surface' : ''}`}>
      <div className="mx-auto max-w-page px-6 sm:px-10">
        <SectionLabel>{label}</SectionLabel>
        <h2 className="max-w-xl font-serif text-[1.9rem] leading-tight text-ink sm:text-[2.3rem]">{title}</h2>
        {children}
      </div>
    </section>
  )
}

const text = 'text-[15px] leading-relaxed text-ink-soft'

export default async function PilotInvitationPage({ params }: { params: { token: string } }) {
  const catalog = await getPricingCatalog()
  return (
    <PilotPage token={params.token}>
      <Section label="Our offer" title="What pilot SACCOs get">
        <div className="mt-9 grid gap-5 sm:grid-cols-2">
          {OFFER.map((o) => (
            <div key={o.title} className="rounded-card border border-rule bg-white p-6">
              <p className="text-[16px] font-semibold text-ink">{o.title}</p>
              <p className="mt-1.5 text-[14.5px] leading-relaxed text-ink-soft">{o.body}</p>
            </div>
          ))}
        </div>
        <p className={`mt-7 ${text}`}>
          Joining now costs nothing and does not bind you. Contracts are signed in January, after you have seen the
          system and your board has agreed.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <a
            href="#reply"
            className="rounded-lg bg-violet px-5 py-3 text-[14px] font-semibold text-white hover:opacity-90"
          >
            Ask a question or book a meeting
          </a>
          <a
            href="#join"
            className="rounded-lg border border-violet/40 px-5 py-3 text-[14px] font-semibold text-violet hover:bg-violet/5"
          >
            Join the pilot
          </a>
        </div>
      </Section>

      <Section label="The platform" title="One set of records for members, staff and board" tinted>
        <div className="mt-9 grid gap-5 sm:grid-cols-3">
          {PEOPLE.map((group) => (
            <div key={group.who} className="rounded-card border border-rule bg-white p-6">
              <p className="text-[16px] font-semibold text-ink">{group.who}</p>
              <ul className="mt-4 space-y-3">
                {group.points.map((point) => (
                  <li key={point} className="flex gap-2.5 text-[14px] leading-relaxed text-ink-soft">
                    <IconCheck className="mt-1 h-3.5 w-3.5 shrink-0 text-mint" />
                    {point}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className={`mt-7 ${text}`}>
          There are also extra tools for SACCOs in farming, education, transport, health, government, trade and
          technology. M-Pesa, SMS, USSD, ID checks and credit checks are each connected with their provider during your
          setup. Pilot SACCOs will be the first to use SaccoSphere in daily work.
        </p>
        <DemoButton />
      </Section>

      <Section label="Safety" title="How your money and records stay safe">
        <ul className="mt-8 space-y-4">
          {SAFE.map((point) => (
            <li key={point} className={`flex gap-3 ${text}`}>
              <IconCheck className="mt-1.5 h-4 w-4 shrink-0 text-mint" />
              {point}
            </li>
          ))}
        </ul>
      </Section>

      <Section label="Cost" title="What it will cost" tinted>
        <p className={`mt-5 ${text}`}>
          You pay one setup fee after you sign the contract. Your first month is free, and the monthly fee starts in
          your second month.
        </p>
        <Plans catalog={catalog} />
        <p className={`mt-5 ${text}`}>
          Every package includes accounts, approvals, audit, governance and standard reports. SMS, ID checks, credit
          checks and payment connections cost extra, and only if you use them. See the{' '}
          <a href="/pricing" target="_blank" className="text-violet underline">
            full price list
          </a>
          . Your quotation will say how tax applies.
        </p>
      </Section>

      <Section label="Next steps" title="From saying yes to going live">
        <ol className="mt-8 space-y-5">
          {STEPS.map(([title, body], i) => (
            <li key={title} className="flex gap-4">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet/10 text-[14px] font-semibold text-violet">
                {i + 1}
              </span>
              <p className={`pt-1 ${text}`}>
                <strong className="font-semibold text-ink">{title}.</strong> {body}
              </p>
            </li>
          ))}
        </ol>
        <p className={`mt-7 ${text}`}>
          You can stop at any step before the contract, at no cost. We expect setup for a single-branch SACCO with clean
          records to take two to four weeks. If our launch date moves, we will tell you in writing.
        </p>
      </Section>

      <Section id="reply" label="Talk to us" title="Tell us what would help your SACCO" tinted>
        <p className={`mb-8 mt-4 ${text}`}>Ask anything, or choose a time to see the system with us.</p>
        <ReplyForm />
      </Section>

      <Section id="join" label="Join" title="Join the pilot program">
        <p className={`mb-8 mt-4 ${text}`}>
          There is nothing to print or download. Type your name, then confirm with a code we email you.
        </p>
        <JoinForm />
        <div className="mt-8">
          <DeclineLink />
        </div>
      </Section>
    </PilotPage>
  )
}
