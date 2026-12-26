import type { ReactNode } from 'react'
import {
  accounts, explore, kes, memberships, metrics, organisationKinds, outstanding, portfolio,
  portfolioLoans, portfolioTotal, savings,
} from '@/lib/demo'

// Hand-made copies of the real admin portal and member app screens, filled
// with the fictional sample data in lib/demo.ts and placed next to each
// selling point. Colours, page names and layout follow apps/sacco-admin and
// apps/member-app (its default Midnight theme). No real SACCO or person.

const short = (n: number) => (n >= 1_000_000 ? `KES ${(n / 1_000_000).toFixed(1)}M` : kes(n))

/** The sample SACCO shown in the admin portal. */
export const adminSacco = { name: 'Horizon SACCO Society Limited', admin: 'Amina Otieno', initials: 'AO' }

// ---- Member app (Midnight theme) -------------------------------------------

const M = { bg: '#06091A', card: '#0F172A', line: 'rgba(255,255,255,0.1)', muted: 'rgba(248,250,252,0.68)', accent: '#6D28D9' }

export function Phone({ label, children }: { label: string; children: ReactNode }) {
  return (
    <figure className="mx-auto w-full max-w-[290px]">
      <div className="rounded-[34px] border-[8px] border-[#1f2937] px-3 pb-4 pt-2 text-[11px] text-[#F8FAFC] shadow-xl" style={{ background: M.bg }}>
        <div className="mx-auto mb-3 h-3.5 w-20 rounded-full bg-black" />
        {children}
      </div>
      <figcaption className="mt-3 text-center text-[11px] text-ink-soft">{label} · Sample data</figcaption>
    </figure>
  )
}

const Card = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <div className={`rounded-[14px] border p-3 ${className}`} style={{ background: 'rgba(255,255,255,0.06)', borderColor: M.line }}>{children}</div>
)

const Row = ({ k, v }: { k: string; v: string }) => (
  <div className="flex justify-between gap-2 border-b py-2 last:border-0" style={{ borderColor: M.line }}>
    <span style={{ color: M.muted }}>{k}</span>
    <strong>{v}</strong>
  </div>
)

const Header = ({ title }: { title: string }) => (
  <div className="mb-3 flex items-center justify-between">
    <strong className="text-[14px]">{title}</strong>
    <span className="flex gap-1.5">
      <span className="h-6 w-6 rounded-full" style={{ background: 'rgba(255,255,255,0.06)' }} />
      <span className="flex h-6 w-6 items-center justify-center rounded-full text-[9px] font-bold" style={{ background: M.accent }}>AW</span>
    </span>
  </div>
)

/** Member app home: every membership in one portfolio, whatever its kind. */
export function PortfolioPhone() {
  return (
    <Phone label="Member app · My portfolio">
      <Header title={`Hi, ${accounts[0].name.split(' ')[0]}`} />
      <div className="rounded-2xl p-4" style={{ background: `linear-gradient(135deg, ${M.accent}, #3B1A8A)` }}>
        <p className="text-[9.5px] uppercase tracking-wide text-white/75">Total savings and shares</p>
        <p className="my-2 text-lg font-semibold">{kes(portfolioTotal)}</p>
        <p className="text-white/80">{memberships.length} memberships · Loans {kes(portfolioLoans)}</p>
      </div>
      <div className="mt-3 space-y-2">
        {memberships.map((m) => (
          <Card key={m.name} className="flex items-center gap-2 !p-2.5">
            <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-[10px] font-bold text-white" style={{ background: m.color }}>{m.initials}</span>
            <span className="min-w-0 grow">
              <strong className="block truncate">{m.name}</strong>
              <span style={{ color: M.muted }}>{m.type}</span>
            </span>
            <strong className="text-right">{m.savings + m.shares ? short(m.savings + m.shares) : 'Loan only'}</strong>
          </Card>
        ))}
      </div>
    </Phone>
  )
}

/** One organisation's own page, in its own words. */
export function OrganisationPhone() {
  const m = memberships[1]
  return (
    <Phone label={`Member app · One ${m.type.toLowerCase()}`}>
      <Header title={m.name} />
      <div className="rounded-2xl p-4" style={{ background: m.color }}>
        <div className="flex items-center justify-between">
          <span className="text-white/80">Member {m.number}</span>
          <span className="rounded-full bg-white/20 px-2 py-0.5 text-[9.5px]">{m.type}</span>
        </div>
        <p className="mt-3 text-[9.5px] uppercase tracking-wide text-white/75">Total balance</p>
        <p className="text-lg font-semibold">{kes(m.savings + m.shares)}</p>
      </div>
      <Card className="mt-3">
        <Row k="BOSA savings" v={kes(m.savings)} />
        <Row k="Share capital" v={kes(m.shares)} />
        <Row k="Loan limit" v={kes(m.savings * 3)} />
      </Card>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        {['Pay in', 'Borrow', 'Statement'].map((a) => (
          <span key={a} className="rounded-xl py-2 font-semibold" style={{ background: M.accent }}>{a}</span>
        ))}
      </div>
      <p className="mt-3 text-[10px]" style={{ color: M.muted }}>Leaving this credit union starts a notice period set by its rules.</p>
    </Phone>
  )
}

/** Explore: one list for every kind of organisation, with a filter by kind. */
export function ExplorePhone() {
  return (
    <Phone label="Member app · Explore">
      <strong className="text-[14px]">Find an organisation to join</strong>
      <p style={{ color: M.muted }}>{explore.length} to choose from</p>
      <div className="my-2 flex flex-wrap gap-1">
        {['All types', ...organisationKinds].map((k, i) => (
          <span key={k} className="rounded-full border px-2 py-0.5 text-[9.5px]" style={i === 0 ? { background: '#F8FAFC', color: M.bg, borderColor: '#F8FAFC' } : { borderColor: M.line, color: M.muted }}>{k}</span>
        ))}
      </div>
      <div className="space-y-2">
        {explore.map((o) => (
          <Card key={o.name} className="!p-2.5">
            <strong className="block truncate">{o.name}</strong>
            <p style={{ color: M.muted }}>{o.type} · {o.sector} · {o.county}</p>
            <p className="mt-1 flex justify-between"><span>{o.members.toLocaleString('en-KE')} members</span><span>{o.rate}% p.a.</span></p>
          </Card>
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

/** A feature phone dialling the USSD menu. */
export function UssdPhone() {
  return (
    <Phone label="USSD on any phone">
      <div className="rounded-xl bg-black p-3 font-mono text-[11px] leading-relaxed">
        <p>{adminSacco.name}</p>
        <p>1. Balances</p>
        <p>2. Pay in</p>
        <p>3. Loan limit</p>
        <p>4. Mini statement</p>
        <p>5. Guarantor requests</p>
      </div>
      <Card className="mt-3"><span style={{ color: M.muted }}>Paybill · Account H001 · {kes(5000)} received. New savings balance {kes(90400)}.</span></Card>
    </Phone>
  )
}

// ---- SACCO admin portal ----------------------------------------------------

const A = { orange: '#EA580C', ink: '#111827', muted: '#6B7280', line: '#E5E7EB', mint: '#34D399' }

const GROUPS: [string, string[]][] = [
  ['Overview', ['Dashboard', 'Reports', 'Liquidity & NPL']],
  ['Members', ['Applications', 'KYC Review', 'Member requests', 'Exits & claims']],
  ['Loans and credit', ['Loan approvals', 'Disbursements', 'Collections', 'Credit Bureau']],
  ['Money in and out', ['Cash counter', 'Salaries into FOSA', 'Payroll check-off', 'Contributions']],
  ['Accounting', ['General Ledger', 'Dividends', 'Treasury & Investments', 'Welfare Fund']],
  ['Compliance and governance', ['Maker-Checker', 'Statutory Returns', 'AML & Fraud', 'AGM & Governance']],
  ['Messages and help', ['Bulk SMS', 'Contact SaccoSphere']],
  ['Settings', ['Settings', 'Roles', 'Fees']],
]

type Screen = { page: string; title: string; subtitle: string; tabs?: string[]; related?: string[]; body: ReactNode }

const Panel = ({ title, badge, children }: { title?: string; badge?: ReactNode; children: ReactNode }) => (
  <div className="rounded-xl border bg-white p-3" style={{ borderColor: A.line }}>
    {title && <div className="mb-2 flex items-center justify-between"><strong className="text-[11.5px]">{title}</strong>{badge}</div>}
    {children}
  </div>
)

const Pill = ({ children, tone = 'green' }: { children: ReactNode; tone?: 'green' | 'amber' | 'red' }) => {
  const c = { green: ['#D1FAE5', '#065F46'], amber: ['#FEF3C7', '#92400E'], red: ['#FEE2E2', '#991B1B'] }[tone]
  return <span className="rounded-full px-2 py-0.5 text-[8.5px] font-bold uppercase" style={{ background: c[0], color: c[1] }}>{children}</span>
}

const Tiles = ({ items }: { items: [string, string, string?][] }) => (
  <div className="mb-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
    {items.map(([k, v, note]) => (
      <div key={k} className="rounded-xl border bg-white p-2.5" style={{ borderColor: A.line }}>
        <p className="text-[8px] font-semibold uppercase tracking-[0.08em]" style={{ color: A.muted }}>{k}</p>
        <strong className="mt-1 block text-[14px] font-semibold">{v}</strong>
        {note && <p className="text-[8.5px]" style={{ color: '#D97706' }}>{note}</p>}
      </div>
    ))}
  </div>
)

const Lines = ({ rows }: { rows: [string, string, string?][] }) => (
  <div>
    {rows.map(([k, v, color]) => (
      <div key={k} className="flex justify-between gap-2 border-b py-1.5 last:border-0" style={{ borderColor: A.line }}>
        <span style={{ color: A.muted }}>{k}</span><strong style={color ? { color } : undefined}>{v}</strong>
      </div>
    ))}
  </div>
)

const Table = ({ head, rows, code = false }: { head: string[]; rows: (string | number)[][]; code?: boolean }) => (
  <table className="w-full text-left text-[10px]">
    <thead><tr style={{ background: '#F9FAFB', color: A.muted }}>{head.map((h) => <th key={h} className="px-2 py-1.5 text-[8.5px] font-semibold uppercase tracking-wide">{h}</th>)}</tr></thead>
    <tbody>{rows.map((r) => (
      <tr key={String(r[0])} className="border-t" style={{ borderColor: A.line }}>
        {r.map((c, i) => <td key={i} className={`px-2 py-1.5 ${code && i === 0 ? 'font-mono font-semibold' : ''}`} style={code && i === 0 ? { color: '#C2410C' } : undefined}>{c}</td>)}
      </tr>
    ))}</tbody>
  </table>
)

const Field = ({ label, value }: { label: string; value: string }) => (
  <div className="mb-2">
    <p className="mb-1 text-[9.5px]" style={{ color: A.muted }}>{label}</p>
    <div className="rounded-lg border px-2 py-1.5" style={{ borderColor: '#D1D5DB' }}>{value}</div>
  </div>
)

const Button = ({ children }: { children: ReactNode }) => (
  <div className="rounded-lg py-1.5 text-center font-semibold text-white" style={{ background: A.orange }}>{children}</div>
)

const npl = portfolio.slice(1)
const nplTone = ['#FEF3C7', '#FFF7ED', '#FEE2E2', '#FEE2E2']

export const SCREENS = {
  dashboard: {
    page: 'Dashboard', title: adminSacco.name, subtitle: 'Live SACCO Admin Data · 26 June',
    related: ['Maker-Checker', 'Applications', 'Loan approvals', 'Reports'],
    body: <>
      <Tiles items={[['Total members', metrics.total_members.toLocaleString('en-KE')], ['Total savings', short(savings)], ['Active loans', metrics.active_loans_count.toLocaleString('en-KE'), `${short(outstanding)} outstanding`], ['Default rate', `${metrics.default_rate_pct}%`]]} />
      <div className="grid gap-2.5 sm:grid-cols-2">
        <Panel title="Liquidity Status & Reserves" badge={<Pill>Healthy</Pill>}>
          <Lines rows={[['Available Reserves', short(34_300_000)], ['Pending Disbursements', short(2_150_000)], ['Reserve Utilisation', '6.3%', '#047857']]} />
        </Panel>
        <Panel title="Non-Performing Loans (NPL)" badge={<strong className="text-[10px]" style={{ color: '#B91C1C' }}>NPL Ratio: 6.00%</strong>}>
          <div className="grid grid-cols-4 gap-1.5">
            {npl.map(([k, n], i) => (
              <div key={k} className="rounded-lg p-1.5 text-center" style={{ background: nplTone[i], color: '#7F1D1D' }}>
                <p className="text-[7.5px] font-semibold uppercase">{k}</p><strong className="text-[10px]">{(n / 1_000_000).toFixed(1)}M</strong>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </>,
  },
  loans: {
    page: 'Loan approvals', title: 'Loan Approvals', subtitle: 'Loan requests waiting for a decision, plus every loan already issued.',
    tabs: ['Pending (14)', 'Approved', 'Disbursed', 'All loans'], related: ['Credit Bureau', 'Disbursements', 'Maker-Checker'],
    body: <Panel><Table head={['Member', 'Product', 'Amount', 'Guarantors', 'Status']} rows={[['Imani Otieno', 'Development loan', kes(50000), '3 of 3', 'Ready to approve'], ['Alex Kiptoo', 'Emergency loan', kes(120000), '2 of 3', 'Waiting for guarantors'], ['Zuri Kamau', 'Instant loan', kes(30000), '—', 'Credit check done'], ['Amani Wanjiru', 'School fees', kes(45000), '2 of 2', 'Ready to approve']]} /></Panel>,
  },
  collections: {
    page: 'Collections', title: 'Collections', subtitle: 'Follow-ups and call logs for members who are behind on repayments.',
    tabs: ['Behind on repayments (37)', 'Promises to pay', 'Call log'], related: ['Loan approvals', 'Bulk SMS'],
    body: <><Tiles items={[['Behind today', '37'], ['Promised to pay', '19'], ['Recovered this month', short(1_240_000)], ['Default rate', `${metrics.default_rate_pct}%`]]} />
      <Panel><Table head={['Member', 'Days late', 'Arrears', 'Next step']} rows={[['Peter Mutua', 12, kes(8400), 'Call today'], ['Grace Achieng', 34, kes(21500), 'Promise 30 Jun'], ['John Njoroge', 61, kes(47000), 'Notify guarantors']]} /></Panel></>,
  },
  counter: {
    page: 'Cash counter', title: 'Cash Counter', subtitle: 'Cash deposits and withdrawals at the branch, tills and the branch vault.',
    tabs: ['My till', 'Branch tills', 'Vault'], related: ['Fees', 'Contributions'],
    body: <><Tiles items={[['Till opened', '08:02'], ['Cash in', kes(412_500)], ['Cash out', kes(268_000)], ['Balance', kes(244_500)]]} />
      <Panel><Table head={['Time', 'Member', 'Type', 'Amount']} rows={[['09:14', 'Amani Wanjiru', 'Deposit', kes(5000)], ['09:31', 'Imani Otieno', 'Withdrawal', kes(12000)], ['10:05', 'Zuri Kamau', 'Loan repayment', kes(8400)]]} /></Panel></>,
  },
  governance: {
    page: 'AGM & Governance', title: 'AGM, Delegate & Secret Ballot Governance', subtitle: 'Statutory general meetings, quorum tracking, certified resolutions, electoral zones & secret-ballot elections.',
    tabs: ['General Meetings (2)', 'Electoral Zones & Delegates', 'Secret-Ballot Elections'], related: ['Dividends', 'Bulk SMS'],
    body: <div className="grid gap-2.5 sm:grid-cols-[1fr_1.6fr]">
      <Panel title="Schedule Meeting"><Field label="Meeting Type" value="AGM (Annual General Meeting)" /><Field label="Title" value="2026 Annual General Meeting" /><Button>Schedule Meeting</Button></Panel>
      <Panel title="Meetings & Quorum Live Tracker"><Table head={['Meeting', 'Type', 'Status', 'Quorum']} rows={[['2026 AGM', 'AGM', 'Scheduled', '1,486 / 1,205'], ['Special meeting', 'SGM', 'Held', 'Met']]} /></Panel>
    </div>,
  },
  welfare: {
    page: 'Welfare Fund', title: 'Welfare Fund', subtitle: 'A fund members pay into that helps with hardship — bereavement, medical bills — decided case by case.',
    tabs: ['Claims (3)', 'Fund Configuration', 'Contributions', 'Benefit Schedule', 'Solvency'],
    body: <div className="grid gap-2.5 sm:grid-cols-[1fr_1.4fr]">
      <Panel title="File a Claim"><Field label="Member" value="Grace Achieng · H118" /><Field label="Claim type" value="Medical" /><Field label="Requested amount" value="30,000" /><Button>File Claim</Button></Panel>
      <Panel title="Claims"><Table head={['Member', 'Type', 'Amount', 'Status']} rows={[['Peter Mutua', 'Bereavement', kes(50000), 'Paid'], ['Grace Achieng', 'Medical', kes(30000), 'Second approval'], ['Zuri Kamau', 'Hardship', kes(20000), 'New']]} /></Panel>
    </div>,
  },
  treasury: {
    page: 'Treasury & Investments', title: 'Treasury & Investments', subtitle: "A record of this SACCO's own investments — fixed deposits, bonds, shares — and the interest they earn.",
    tabs: ['Investments', 'Maturities', 'Income'],
    body: <><Tiles items={[['Invested', short(38_500_000)], ['Average return', '10.8%'], ['Maturing in 30 days', short(6_000_000)], ['Liquidity ratio', '18.4%']]} />
      <Panel><Table head={['Investment', 'Amount', 'Rate', 'Matures']} rows={[['Treasury bill 364-day', short(18_000_000), '11.2%', '14 Mar'], ['Fixed deposit', short(12_500_000), '10.5%', '30 Jul'], ['Infrastructure bond', short(8_000_000), '12.0%', '2031']]} /></Panel></>,
  },
  checkoff: {
    page: 'Payroll check-off', title: 'Payroll Check-off', subtitle: "Employers who deduct members' contributions straight from payroll and send them to this SACCO.",
    tabs: ['Employers (6)', 'Remittances', 'Exceptions (23)'], related: ['Salaries into FOSA', 'Suspense Account'],
    body: <Panel><Table head={['Employer', 'Members', 'Expected', 'Received', 'Matched']} rows={[['County Government', 812, short(4_100_000), short(4_060_000), '99%'], ['Lakeview Schools', 640, short(3_200_000), short(3_100_000), '97%'], ['Water Company', 210, short(2_120_000), short(2_120_000), '100%']]} /></Panel>,
  },
  lifecycle: {
    page: 'Exits & claims', title: 'Exits & Claims', subtitle: 'Members leaving the SACCO, and the savings/dividend payouts owed to them on exit.',
    tabs: ['Notices (9)', 'Refunds due', 'Nominee claims (2)'],
    body: <Panel><Table head={['Member', 'Notice ends', 'Refund', 'Status']} rows={[['Peter Mutua', '30 Apr', kes(184000), 'Loans cleared'], ['Grace Achieng', '12 May', kes(96500), 'Guarantor swap'], ['Estate of J. Njoroge', '—', kes(210000), 'Nominee verified']]} /></Panel>,
  },
  connect: {
    page: 'Credit Bureau', title: 'Credit Bureau', subtitle: "A member's internal credit score, a shareable repayment history, and reports sent to credit reference bureaus.",
    tabs: ['Credit score', 'Repayment history', 'Bureau reports'], related: ['Applications', 'KYC Review'],
    body: <><Tiles items={[['Checks this month', '214'], ['Average score', '681'], ['Sent to bureau', 'Monthly'], ['Last report', '30 May']]} />
      <Panel><Table head={['Member', 'Score', 'Bureau check', 'ID check']} rows={[['Imani Otieno', 742, 'Clear', 'Verified'], ['Alex Kiptoo', 655, 'Clear', 'Verified'], ['Zuri Kamau', 701, 'Clear', 'Verified']]} /></Panel></>,
  },
  intelligence: {
    page: 'Liquidity & NPL', title: 'Liquidity & NPL', subtitle: 'Early-warning view of cash on hand and loans at risk of default.',
    related: ['Collections', 'Statutory Returns'],
    body: <><Tiles items={[['Liquidity ratio', '18.4%'], ['Loans at risk', '18'], ['Savings growth', '+7.9%'], ['NPL ratio', '6.0%']]} />
      <Panel title="Early warnings"><Lines rows={[['18 loans whose repayments slowed this month', 'Call', A.orange], ['120 members with no deposit in 60 days', 'Remind', A.orange], ['Cash needed for disbursements this week', short(2_150_000)]]} /></Panel></>,
  },
  returns: {
    page: 'Statutory Returns', title: 'Statutory Returns', subtitle: 'The official reports this SACCO must file with the regulator (SASRA) on a schedule.',
    tabs: ['Due', 'Submitted', 'Past reports'], related: ['General Ledger', 'Reports'],
    body: <Panel><Table head={['Return', 'Period', 'Due', 'Status']} rows={[['Capital adequacy', 'Q2', '15 Jul', 'Ready to submit'], ['Liquidity', 'June', '10 Jul', 'Submitted'], ['Portfolio at risk', 'Q2', '15 Jul', 'Second approval'], ['Deposit return', 'June', '10 Jul', 'Submitted']]} /></Panel>,
  },
  ledger: {
    page: 'General Ledger', title: 'General Ledger & Double-Entry Accounting', subtitle: 'Inspect live journal entries, running balances, financial statements, and account postings.',
    tabs: ['General Ledger Journal Entries', 'Financial Statement & PDF Export', 'Trial Balance & Reconciliation'], related: ['Reports', 'Statutory Returns', 'Suspense Account'],
    body: <Panel title="Trial Balance" badge={<Pill>Balanced</Pill>}><Table code head={['Code', 'Account', 'Type', 'Debit', 'Credit']} rows={[['1000', 'Bank', 'Asset', short(21_400_000), '—'], ['1010', 'M-Pesa Paybill Clearing', 'Asset', short(1_250_000), '—'], ['1100', 'Loans Receivable - Control', 'Asset', short(outstanding), '—'], ['2000', 'Member Deposits (BOSA)', 'Liability', '—', short(savings)]]} /></Panel>,
  },
  approvals: {
    page: 'Maker-Checker', title: 'Maker-Checker Governance & Approvals', subtitle: 'Financial controls queue, multi-approver authorizations, step-up verifications, and support grants.',
    tabs: ['Pending Approvals Queue', 'Approval Audit History', 'Support Access Grants'], related: ['Roles', 'Dashboard'],
    body: <Panel><Table head={['Action type', 'Amount', 'Approvals', 'Submitted']} rows={[['Loan disbursement', kes(50000), '1 of 2', 'Today 09:40'], ['Welfare claim', kes(30000), '1 of 2', 'Today 10:12'], ['Fee change', '—', '0 of 2', 'Yesterday']]} /></Panel>,
  },
} satisfies Record<string, Screen>

export type ScreenName = keyof typeof SCREENS

/** The SACCO admin portal: its grouped menu with one area open, and a page. */
export function AdminPreview({ screen }: { screen: ScreenName }) {
  const s: Screen = SCREENS[screen]
  const open = GROUPS.find(([, pages]) => pages.includes(s.page)) ?? GROUPS[0]
  return (
    <figure>
      <div className="overflow-hidden rounded-xl border text-[10.5px] shadow-xl" style={{ borderColor: A.line, color: A.ink }}>
        <div className="grid grid-cols-[128px_1fr]">
          <nav aria-label="Sample menu" className="flex flex-col bg-[#0C1228] p-2 text-[9px] text-white/60">
            <p className="font-serif text-[12px] font-bold text-white">SaccoSphere</p>
            <p className="mb-2 text-[8px]">SACCO Admin Portal</p>
            <div className="mb-2 rounded-lg border border-[#064E3B]/70 bg-[#0B1F1D] p-1.5">
              <p className="text-[8.5px] font-bold uppercase leading-tight" style={{ color: A.mint }}>{adminSacco.name}</p>
              <p className="text-[7.5px]">{adminSacco.admin} · Admin</p>
            </div>
            {GROUPS.map(([g, pages]) => (
              <div key={g}>
                <p className={`flex justify-between rounded-md px-1.5 py-1 font-semibold uppercase tracking-wide ${g === open[0] ? 'border border-white/70 text-white' : 'text-white/80'}`}>
                  <span className="truncate">{g}</span><span>{g === open[0] ? '⌄' : '›'}</span>
                </p>
                {g === open[0] && pages.map((p) => (
                  <p key={p} className="ml-2 truncate rounded-md px-1.5 py-1" style={p === s.page ? { background: 'rgba(6,78,59,0.45)', color: A.mint, fontWeight: 600 } : undefined}>{p}</p>
                ))}
              </div>
            ))}
            <div className="mt-auto flex items-center gap-1.5 pt-3">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#047857] text-[7.5px] font-bold text-white">{adminSacco.initials}</span>
              <span className="text-white/80">{adminSacco.admin}</span>
            </div>
          </nav>
          <div className="min-w-0 p-2.5" style={{ background: 'linear-gradient(135deg, #FDF2EE 0%, #F7F7FB 35%)' }}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="truncate" style={{ color: A.muted }}>{open[0]} › <strong style={{ color: A.ink }}>{s.page}</strong> <span style={{ color: '#F59E0B' }}>☆</span></span>
              <span className="hidden rounded-full border bg-white px-2 py-0.5 sm:inline" style={{ borderColor: A.line }}>Find a page <span className="font-mono text-[8px]">Ctrl K</span></span>
            </div>
            {s.related && (
              <p className="mb-2 flex flex-wrap items-center gap-1" style={{ color: A.muted }}>Related:
                {s.related.map((r) => <span key={r} className="rounded-full border bg-white px-1.5 py-0.5" style={{ borderColor: A.line, color: A.ink }}>{r}</span>)}
              </p>
            )}
            <div className="mb-2 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[13px] font-semibold leading-tight">{s.title}</p>
                <p className="truncate text-[9px]" style={{ color: A.muted }}>{s.subtitle}</p>
              </div>
              {screen === 'dashboard' && <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[9px]" style={{ color: '#047857' }}>● Live</span>}
            </div>
            {s.tabs && (
              <div className="mb-2.5 flex gap-3 overflow-hidden border-b text-[9.5px]" style={{ borderColor: A.line }}>
                {s.tabs.map((t, i) => <span key={t} className="whitespace-nowrap pb-1" style={i === 0 ? { color: A.orange, borderBottom: `2px solid ${A.orange}` } : { color: A.muted }}>{t}</span>)}
              </div>
            )}
            {s.body}
          </div>
        </div>
      </div>
      <figcaption className="mt-3 text-center text-[11px] text-ink-soft">SACCO admin portal · {s.page} · Sample data</figcaption>
    </figure>
  )
}
