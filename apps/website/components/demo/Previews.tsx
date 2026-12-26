import type { ReactNode } from 'react'
import { explore, institution, kes, memberships, organisationKinds, portfolioLoans, portfolioTotal } from '@/lib/demo'

// Still pictures of the real screens, filled with the fictional sample data in
// lib/demo.ts, placed next to each selling point. They show what the apps look
// like; the Explorer and MemberTour are the ones visitors can click through.

const short = (n: number) => (n >= 1_000_000 ? `KES ${(n / 1_000_000).toFixed(1)}M` : kes(n))

export function Phone({ label, children }: { label: string; children: ReactNode }) {
  return (
    <figure className="mx-auto w-full max-w-[290px]">
      <div className="rounded-[34px] border-[8px] border-navy bg-surface px-3 pb-4 pt-2 text-[11px] text-ink shadow-xl">
        <div className="mx-auto mb-3 h-3.5 w-20 rounded-full bg-navy" />
        {children}
      </div>
      <figcaption className="mt-3 text-center text-[11px] text-ink-soft">{label} · Sample data</figcaption>
    </figure>
  )
}

const Row = ({ k, v }: { k: string; v: string }) => (
  <div className="flex justify-between gap-2 border-b border-rule py-2 last:border-0">
    <span className="text-ink-soft">{k}</span>
    <strong>{v}</strong>
  </div>
)

const Badge = ({ children }: { children: ReactNode }) => (
  <span className="rounded-full bg-violet/10 px-2 py-0.5 text-[9.5px] font-semibold text-violet">{children}</span>
)

/** Member app home: every membership in one portfolio, whatever its kind. */
export function PortfolioPhone() {
  return (
    <Phone label="Member app · My portfolio">
      <div className="rounded-2xl bg-indigo p-4 text-white">
        <p className="text-[9.5px] uppercase tracking-wide text-white/75">Total savings and shares</p>
        <p className="my-2 text-lg font-semibold">{kes(portfolioTotal)}</p>
        <p className="text-white/80">{memberships.length} memberships · Loans {kes(portfolioLoans)}</p>
      </div>
      <div className="mt-3 space-y-2">
        {memberships.map((m) => (
          <div key={m.name} className="flex items-center gap-2 rounded-xl border border-rule bg-white p-2.5">
            <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-[10px] font-bold text-white" style={{ background: m.color }}>{m.initials}</span>
            <span className="min-w-0 grow">
              <strong className="block truncate">{m.name}</strong>
              <span className="text-ink-soft">{m.type}</span>
            </span>
            <strong className="text-right">{m.savings + m.shares ? short(m.savings + m.shares) : 'Loan only'}</strong>
          </div>
        ))}
      </div>
    </Phone>
  )
}

/** One organisation's own page, in its own words: a credit union says
 *  "credit union", not "SACCO". */
export function OrganisationPhone() {
  const m = memberships[1]
  return (
    <Phone label={`Member app · One ${m.type.toLowerCase()}`}>
      <div className="rounded-2xl p-4 text-white" style={{ background: m.color }}>
        <div className="flex items-center justify-between">
          <strong>{m.name}</strong>
          <span className="rounded-full bg-white/20 px-2 py-0.5 text-[9.5px]">{m.type}</span>
        </div>
        <p className="mt-1 text-white/80">Member {m.number}</p>
        <p className="mt-3 text-lg font-semibold">{kes(m.savings + m.shares)}</p>
      </div>
      <div className="mt-3 rounded-xl border border-rule bg-white p-3">
        <Row k="Savings" v={kes(m.savings)} />
        <Row k="Share capital" v={kes(m.shares)} />
        <Row k="Loan limit" v={kes(m.savings * 3)} />
        <Row k="Dividend last year" v="11%" />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        {['Pay in', 'Borrow', 'Statement'].map((a) => (
          <span key={a} className="rounded-lg bg-violet py-2 font-semibold text-white">{a}</span>
        ))}
      </div>
      <p className="mt-3 rounded-lg bg-white p-2 text-ink-soft">Leaving this credit union starts a notice period set by its rules.</p>
    </Phone>
  )
}

/** Explore: one list for every kind of organisation, with a filter by kind. */
export function ExplorePhone() {
  return (
    <Phone label="Member app · Explore">
      <strong className="text-[13px]">Find an organisation to join</strong>
      <p className="text-ink-soft">{organisationKinds.join(', ')}</p>
      <div className="my-2 flex flex-wrap gap-1">
        {['All types', ...organisationKinds].map((k, i) => (
          <span key={k} className={`rounded-full border px-2 py-0.5 text-[9.5px] ${i === 0 ? 'border-navy bg-navy text-white' : 'border-rule bg-white text-ink-soft'}`}>{k}</span>
        ))}
      </div>
      <div className="space-y-2">
        {explore.map((o) => (
          <div key={o.name} className="rounded-xl border border-rule bg-white p-2.5">
            <div className="flex items-center justify-between gap-1">
              <strong className="truncate">{o.name}</strong>
              <Badge>{o.type}</Badge>
            </div>
            <p className="text-ink-soft">{o.sector} · {o.county}</p>
            <p className="mt-1 flex justify-between"><span>{o.members.toLocaleString('en-KE')} members</span><span>{o.rate}% p.a.</span></p>
          </div>
        ))}
      </div>
    </Phone>
  )
}

/** Three phones side by side: the whole portfolio, one organisation, Explore. */
export function MemberAppShowcase({ title = 'One app for every membership', tone = 'white' }: { title?: string; tone?: 'white' | 'surface' }) {
  return (
    <section className={`border-b border-rule py-16 ${tone === 'surface' ? 'bg-surface' : 'bg-white'}`}>
      <div className="mx-auto max-w-page px-6 sm:px-10">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-violet">Member app · Sample screens</p>
        <h2 className="max-w-2xl font-serif text-[1.9rem] leading-tight text-ink">{title}</h2>
        <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-ink-soft">
          SACCOs, credit unions, cooperatives and microfinance lenders each show up in their own words. A member sees
          all of them together, opens one to see its detail, and finds new ones in Explore.
        </p>
        <div className="mt-10 grid gap-10 md:grid-cols-3">
          <PortfolioPhone />
          <OrganisationPhone />
          <ExplorePhone />
        </div>
      </div>
    </section>
  )
}

// ---- Admin console ----------------------------------------------------------

const AREAS = ['Overview', 'Members', 'Loans and credit', 'Money in and out', 'Accounting', 'Compliance and governance', 'Sector tools', 'Messages and help', 'Settings'] as const
type Area = (typeof AREAS)[number]

type Screen = { area: Area; pages: string[]; page: string; body: ReactNode }

const Table = ({ head, rows }: { head: string[]; rows: (string | number)[][] }) => (
  <table className="w-full text-left text-[10.5px]">
    <thead><tr className="text-ink-soft">{head.map((h) => <th key={h} className="border-b border-rule py-1.5 font-medium">{h}</th>)}</tr></thead>
    <tbody>{rows.map((r) => <tr key={String(r[0])}>{r.map((c, i) => <td key={i} className="border-b border-rule py-1.5">{c}</td>)}</tr>)}</tbody>
  </table>
)

const Tiles = ({ items }: { items: [string, string][] }) => (
  <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
    {items.map(([k, v]) => (
      <div key={k} className="rounded-lg border border-rule bg-white p-2">
        <p className="text-[9.5px] text-ink-soft">{k}</p>
        <strong className="text-[12px]">{v}</strong>
      </div>
    ))}
  </div>
)

const Bars = ({ items }: { items: [string, number][] }) => {
  const top = Math.max(...items.map(([, n]) => n))
  return (
    <div className="space-y-1.5">
      {items.map(([k, n]) => (
        <div key={k} className="flex items-center gap-2 text-[10px]">
          <span className="w-24 text-ink-soft">{k}</span>
          <span className="h-2 grow rounded bg-surface"><span className="block h-full rounded bg-violet" style={{ width: `${(100 * n) / top}%` }} /></span>
          <span className="w-16 text-right">{short(n)}</span>
        </div>
      ))}
    </div>
  )
}

export const SCREENS = {
  loans: {
    area: 'Loans and credit', pages: ['Applications', 'Guarantors', 'Credit bureau', 'Loan products'], page: 'Applications',
    body: <><Tiles items={[['Waiting for review', '14'], ['Approved this week', '22'], ['Disbursed', short(4_860_000)], ['Average decision', '1.6 days']]} />
      <Table head={['Ref', 'Member', 'Amount', 'Score', 'Status']} rows={[['LN-024', 'Imani Otieno', kes(50000), 'A', 'Ready to approve'], ['LN-025', 'Alex Kiptoo', kes(120000), 'B', 'Guarantors 2/3'], ['LN-026', 'Zuri Kamau', kes(30000), 'A', 'Bureau check done']]} /></>,
  },
  collections: {
    area: 'Loans and credit', pages: ['Applications', 'Late loans', 'Recovery plans'], page: 'Late loans',
    body: <><Tiles items={[['Late today', '37'], ['Promised to pay', '19'], ['Recovered this month', short(1_240_000)], ['Default rate', '2.1%']]} />
      <Bars items={[['1-30 days', 2_380_000], ['31-60 days', 1_120_000], ['61-90 days', 640_000], ['Over 90 days', 310_000]]} /></>,
  },
  counter: {
    area: 'Money in and out', pages: ['Cash counter', 'Teller tills', 'Payouts', 'Fees'], page: 'Cash counter',
    body: <><Tiles items={[['Till opened', '08:02'], ['Cash in', kes(412_500)], ['Cash out', kes(268_000)], ['Balance', kes(244_500)]]} />
      <Table head={['Time', 'Member', 'Type', 'Amount']} rows={[['09:14', 'Amani Wanjiru', 'Deposit', kes(5000)], ['09:31', 'Imani Otieno', 'Withdrawal', kes(12000)], ['10:05', 'Zuri Kamau', 'Loan repayment', kes(8400)]]} /></>,
  },
  governance: {
    area: 'Compliance and governance', pages: ['Meetings and AGMs', 'Elections', 'Resolutions'], page: 'Meetings and AGMs',
    body: <><Tiles items={[['Next AGM', '14 March'], ['Members notified', '4,820'], ['Quorum needed', '1,205'], ['Confirmed', '1,486']]} />
      <Table head={['Item', 'Owner', 'Status']} rows={[['Notice and agenda', 'Secretary', 'Sent'], ['Accounts for approval', 'Treasurer', 'Ready'], ['Board election', 'Returning officer', 'Nominations open']]} /></>,
  },
  welfare: {
    area: 'Members', pages: ['Member list', 'Applications', 'Welfare fund'], page: 'Welfare fund',
    body: <><Tiles items={[['Fund balance', short(2_640_000)], ['Claims this year', '41'], ['Paid out', short(1_030_000)], ['Waiting', '3']]} />
      <Table head={['Claim', 'Reason', 'Amount', 'Status']} rows={[['WF-118', 'Bereavement', kes(50000), 'Paid'], ['WF-119', 'Hospital bill', kes(30000), 'Second approval'], ['WF-120', 'School fees', kes(20000), 'New']]} /></>,
  },
  treasury: {
    area: 'Accounting', pages: ['Ledger', 'Investments', 'Liquidity'], page: 'Investments',
    body: <><Tiles items={[['Invested', short(38_500_000)], ['Average return', '10.8%'], ['Maturing in 30 days', short(6_000_000)], ['Liquidity ratio', '18.4%']]} />
      <Bars items={[['Treasury bills', 18_000_000], ['Fixed deposits', 12_500_000], ['Bonds', 8_000_000]]} /></>,
  },
  checkoff: {
    area: 'Money in and out', pages: ['Salary deductions', 'Employer files', 'Exceptions'], page: 'Salary deductions',
    body: <><Tiles items={[['Employers', '6'], ['Expected', short(9_420_000)], ['Received', short(9_180_000)], ['To follow up', '23']]} />
      <Table head={['Employer', 'Members', 'Expected', 'Matched']} rows={[['County Government', 812, short(4_100_000), '99%'], ['Lakeview Schools', 640, short(3_200_000), '97%'], ['Water Company', 210, short(2_120_000), '100%']]} /></>,
  },
  lifecycle: {
    area: 'Members', pages: ['Member list', 'Exits and refunds', 'Nominees'], page: 'Exits and refunds',
    body: <><Tiles items={[['Notices open', '9'], ['Refunds due', short(1_860_000)], ['Nominee claims', '2'], ['Average days', '58']]} />
      <Table head={['Member', 'Notice ends', 'Refund', 'Status']} rows={[['Peter Mutua', '30 Apr', kes(184000), 'Loans cleared'], ['Grace Achieng', '12 May', kes(96500), 'Guarantor swap'], ['Estate of J. Njoroge', '—', kes(210000), 'Nominee verified']]} /></>,
  },
  connect: {
    area: 'Settings', pages: ['Organisation', 'Connected services', 'Staff and roles'], page: 'Connected services',
    body: <Table head={['Service', 'Used for', 'Status']} rows={[['M-Pesa Paybill', 'Deposits and repayments', 'Connected'], ['Credit bureau', 'Loan checks', 'Connected'], ['ID checks (IPRS)', 'New members', 'Connected'], ['SMS', 'Reminders', 'Connected'], ['Bank', 'Payouts', 'Waiting for bank']]} />,
  },
  intelligence: {
    area: 'Overview', pages: ['Dashboard', 'Insights', 'Reports'], page: 'Insights',
    body: <><Tiles items={[['Members at risk of leaving', '62'], ['Loans likely to fall late', '18'], ['Savings growth', '+7.9%'], ['Suggested actions', '5']]} />
      <ul className="space-y-1.5 text-[10.5px]">{['Call 18 members whose repayments slowed this month', 'Offer a top-up to 40 members with strong savings', 'Remind 120 members with no deposit in 60 days'].map((t) => <li key={t} className="rounded-lg border border-rule bg-white p-2">{t}</li>)}</ul></>,
  },
  returns: {
    area: 'Compliance and governance', pages: ['Regulator returns', 'Report archive', 'Audit trail'], page: 'Regulator returns',
    body: <Table head={['Return', 'Period', 'Due', 'Status']} rows={[['Capital adequacy', 'Q2', '15 Jul', 'Ready to submit'], ['Liquidity', 'June', '10 Jul', 'Submitted'], ['Loan classification', 'Q2', '15 Jul', 'Checker review'], ['Deposit return', 'June', '10 Jul', 'Submitted']]} />,
  },
} satisfies Record<string, Screen>

export type ScreenName = keyof typeof SCREENS

/** The admin console with its grouped menu: one area open, the page beside it. */
export function AdminPreview({ screen }: { screen: ScreenName }) {
  const s: Screen = SCREENS[screen]
  return (
    <figure>
      <div className="overflow-hidden rounded-xl border border-rule bg-white text-[11px] text-ink shadow-xl">
        <div className="flex items-center gap-1.5 border-b border-rule bg-surface px-3 py-2">
          {['#E99A36', '#C3A5FF', '#6D27DA'].map((c) => <span key={c} className="h-2 w-2 rounded-full" style={{ background: c }} />)}
          <span className="ml-3 truncate text-ink-soft">{institution} · Admin console</span>
        </div>
        <div className="grid grid-cols-[132px_1fr]">
          <nav aria-label="Sample menu" className="border-r border-rule bg-navy p-2 text-[10px] text-white/70">
            {AREAS.map((a) => (
              <div key={a}>
                <p className={`rounded px-2 py-1 ${a === s.area ? 'font-semibold text-white' : ''}`}>{a === s.area ? '▾' : '▸'} {a}</p>
                {a === s.area && s.pages.map((p) => (
                  <p key={p} className={`ml-3 rounded px-2 py-1 ${p === s.page ? 'bg-white/15 text-white' : ''}`}>{p}</p>
                ))}
              </div>
            ))}
          </nav>
          <div className="min-w-0 bg-surface p-3">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="truncate text-ink-soft">{s.area} › <strong className="text-ink">{s.page}</strong></span>
              <span className="hidden rounded border border-rule bg-white px-2 py-0.5 text-ink-soft sm:inline">Find a page · Ctrl K</span>
            </div>
            {s.body}
          </div>
        </div>
      </div>
      <figcaption className="mt-3 text-center text-[11px] text-ink-soft">Admin console · {s.page} · Sample data</figcaption>
    </figure>
  )
}

/** A feature phone dialling the USSD menu. */
export function UssdPhone() {
  return (
    <Phone label="USSD on any phone">
      <div className="rounded-xl bg-navy p-3 font-mono text-[11px] leading-relaxed text-white">
        <p>{institution}</p>
        <p>1. Balances</p>
        <p>2. Pay in</p>
        <p>3. Loan limit</p>
        <p>4. Mini statement</p>
        <p>5. Guarantor requests</p>
      </div>
      <p className="mt-3 rounded-lg bg-white p-2 text-ink-soft">Paybill · Account H001 · {kes(5000)} received. New savings balance {kes(90400)}.</p>
    </Phone>
  )
}
