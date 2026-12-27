import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  intelligence, type InstitutionalData, type IntelligenceModuleRow, type MemberData, type PortfolioData,
  type RiskData, type TreasuryData,
} from '@saccosphere/api-client'
import { RedWarning, PillTabs } from '@saccosphere/ui'
import { formatMoney } from '@saccosphere/config'
import { errorMessage } from '../../hooks/apiErrors'
import { usePermission } from '../../hooks/useCapabilities'
import { RiskScores, RiskSettings } from './RiskScores'
import { History, RiskProof } from './History'

const button = 'rounded bg-violet-600 px-3 py-2 text-sm text-white disabled:opacity-50'
const quiet = 'rounded border px-3 py-2 text-sm disabled:opacity-50'
const card = 'rounded-xl border border-border bg-surface p-4 shadow-sm'
const th = 'px-2 py-1.5 text-left text-xs font-semibold text-ink-muted'
const td = 'px-2 py-1.5 text-sm'

type Computed = 'PORTFOLIO' | 'RISK' | 'TREASURY' | 'MEMBER' | 'INSTITUTIONAL'
const SLUGS: Record<string, Computed> = {
  portfolio: 'PORTFOLIO', risk: 'RISK', treasury: 'TREASURY', member: 'MEMBER', institutional: 'INSTITUTIONAL',
}

/** /intelligence and /intelligence/:module (F-37). */
export function Intelligence() {
  const { module } = useParams()
  if (module === 'network') return <NetworkConsent />
  if (module && SLUGS[module]) return <ModulePage module={SLUGS[module]} />
  return <Overview />
}

function Overview() {
  const data = useQuery({ queryKey: ['intelligence', 'modules'], queryFn: intelligence.modules, retry: false })
  return <section className="grid gap-5 p-6">
    <header className="grid gap-1">
      <h1 className="text-lg font-semibold">Intelligence</h1>
      <p className="text-sm text-ink-muted">Deeper views of your loans, risk, cash, members and board measures, worked out every night.
        It comes in packs (Insight, Foresight or both): turn one on in <Link className="underline" to="/settings/add-ons">Settings, Add-ons</Link>.</p>
    </header>
    {data.isLoading && <p className="text-sm">Loading…</p>}
    {data.error && <p role="alert" className="text-sm text-red-700">{errorMessage(data.error)}</p>}
    {data.data && <div className="grid gap-4 md:grid-cols-2">
      {data.data.modules.filter(row => !row.is_pack && row.code !== 'ADMIN_AI').map(row => <ModuleCard key={row.code} row={row} />)}
    </div>}
    {data.data?.modules.some(row => row.enabled && !row.is_pack && row.code !== 'ADMIN_AI' && row.code !== 'NETWORK') && <History />}
  </section>
}

function ModuleCard({ row }: { row: IntelligenceModuleRow }) {
  const to = row.code === 'ADMIN_AI' ? '/ask' : '/intelligence/' + row.slug
  return <article className={card + ' grid gap-2'}>
    <div className="flex items-start justify-between gap-3">
      <h2 className="font-semibold">{row.label}</h2>
      <span className={'rounded-full px-2 py-0.5 text-xs ' + (row.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600')}>
        {row.enabled ? 'In your plan' : row.code === 'NETWORK' ? 'Not available yet' : 'Not in your plan'}
      </span>
    </div>
    <p className="text-sm text-ink-muted">{row.description}</p>
    {row.warning && row.code === 'NETWORK' && <RedWarning>{row.warning}</RedWarning>}
    {row.last_run && <p className="text-xs text-ink-muted">Figures as of {row.last_run.business_date}</p>}
    <div className="flex flex-wrap gap-2">
      {(row.enabled || row.code === 'NETWORK') && <Link className={quiet} to={to}>{row.code === 'NETWORK' ? 'Consent' : 'Open'}</Link>}
    </div>
    <RequestBox row={row} />
  </article>
}

const fee = (value: string | null) => value === null ? 'price not set yet' : `${formatMoney(value)} a month`

/** Ask SaccoSphere to start or stop a module. Nothing changes until SaccoSphere approves. */
function RequestBox({ row }: { row: IntelligenceModuleRow }) {
  const cache = useQueryClient()
  const allowed = usePermission('INTELLIGENCE_MODULE_REQUEST')
  const [open, setOpen] = useState(false)
  const [accept, setAccept] = useState(false)
  const [note, setNote] = useState('')
  const refresh = () => { setOpen(false); setAccept(false); setNote(''); cache.invalidateQueries({ queryKey: ['intelligence'] }) }
  const ask = useMutation({ mutationFn: () => intelligence.ask({ module: row.code, action: row.held ? 'OFF' : 'ON', accept_price: accept, note }),
    onSuccess: refresh })
  const withdraw = useMutation({ mutationFn: (id: string) => intelligence.withdrawRequest(id), onSuccess: refresh })
  const pending = row.open_request
  // F-41: SACCOs buy packs in Settings, Add-ons; a module held on its own can still be stopped here.
  if (!row.held && !pending) return row.blocked ? null
    : <p className="text-sm text-ink-muted">{row.covered_by ? 'In your pack.' : <>Comes with a pack: <Link className="underline" to="/settings/add-ons">see Add-ons</Link>.</>}</p>
  if (pending) return <div className="grid gap-1 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
    <p>You asked to {pending.action === 'ON' ? 'start using' : 'stop using'} this module on {pending.requested_at.slice(0, 10)}.
      Waiting for SaccoSphere to approve.</p>
    {allowed && <button className={quiet + ' justify-self-start'} disabled={withdraw.isPending} onClick={() => withdraw.mutate(pending.id)}>Withdraw request</button>}
    {withdraw.isError && <p role="alert" className="text-red-700">{errorMessage(withdraw.error)}</p>}
  </div>
  if (row.blocked || !allowed) return row.held ? null : <p className="text-sm text-ink-muted">Price: {fee(row.price.monthly_fee)}</p>
  if (!open) return <div className="flex flex-wrap items-center gap-2 text-sm">
    {!row.held && <span>Price: <strong>{fee(row.price.monthly_fee)}</strong>{row.price.is_placeholder && <span className="ml-1 text-xs font-semibold text-red-700">to be confirmed</span>}</span>}
    <button className={row.held ? quiet : button} onClick={() => setOpen(true)}>{row.held ? 'Ask to stop using it' : 'Ask to use it'}</button>
  </div>
  return <div className="grid gap-2 rounded-lg border p-3 text-sm">
    {!row.held && <>
      <p>{row.label} costs <strong>{fee(row.price.monthly_fee)}</strong>, added to your monthly SaccoSphere invoice from the month it is switched on.</p>
      {row.price.is_placeholder && <RedWarning>This price is not final. SaccoSphere will confirm it with you before approving.</RedWarning>}
      <label className="flex items-center gap-2"><input type="checkbox" checked={accept} onChange={e => setAccept(e.target.checked)} />
        We accept this price on behalf of the SACCO</label>
    </>}
    {row.held && <p>Your figures stay readable after it is switched off. Billing stops from the month it is switched off.</p>}
    <input className="rounded border p-2" placeholder="Note to SaccoSphere (optional)" value={note} onChange={e => setNote(e.target.value)} />
    <div className="flex gap-2">
      <button className={button} disabled={(!row.held && !accept) || ask.isPending} onClick={() => ask.mutate()}>Send request</button>
      <button className={quiet} onClick={() => setOpen(false)}>Cancel</button>
    </div>
    {ask.isError && <p role="alert" className="text-red-700">{errorMessage(ask.error)}</p>}
  </div>
}

function useDownload(module: Computed) {
  return useMutation({
    mutationFn: () => intelligence.download(module),
    onSuccess: ({ blob, filename }) => {
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      link.click()
      URL.revokeObjectURL(url)
    },
  })
}

function ModulePage({ module }: { module: Computed }) {
  const client = useQueryClient()
  const key = ['intelligence', module]
  const view = useQuery({ queryKey: key, queryFn: () => intelligence.view(module), retry: false })
  const canRun = usePermission('INTELLIGENCE_RUN')
  const refresh = useMutation({ mutationFn: () => intelligence.refresh(module),
    onSuccess: () => setTimeout(() => client.invalidateQueries({ queryKey: key }), 4000) })
  const download = useDownload(module)
  const [picked, setPicked] = useState(0)
  const views = view.data?.views ?? []
  const current = views[Math.min(picked, Math.max(0, views.length - 1))]
  return <section className="grid gap-5 p-6">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="grid gap-1">
        <Link to="/intelligence" className="text-xs text-ink-muted">← Intelligence</Link>
        <h1 className="text-lg font-semibold">{view.data?.label ?? 'Intelligence'}</h1>
        {view.data?.run && <p className="text-xs text-ink-muted">Figures as of {view.data.run.business_date}. Worked out every night.</p>}
      </div>
      {canRun && <div className="flex gap-2">
        <button className={quiet} disabled={refresh.isPending} onClick={() => refresh.mutate()}>
          {refresh.isSuccess ? 'Refreshing…' : 'Refresh now'}</button>
        <button className={button} disabled={download.isPending || !view.data?.run} onClick={() => download.mutate()}>Download CSV</button>
      </div>}
    </header>
    {view.data?.warning && <RedWarning>{view.data.warning}</RedWarning>}
    {view.isLoading && <p className="text-sm">Loading…</p>}
    {view.error && <p role="alert" className="text-sm text-red-700">{errorMessage(view.error)}</p>}
    {(refresh.error || download.error) && <p role="alert" className="text-sm text-red-700">{errorMessage(refresh.error ?? download.error)}</p>}
    {view.data && !view.data.run && <p className="text-sm">No figures yet. They are worked out tonight{canRun ? ', or press Refresh now' : ''}.</p>}
    {views.length > 1 && <PillTabs label="Whole SACCO or one branch" value={views[picked]?.branch?.id ?? 'all'}
      onChange={key => setPicked(Math.max(0, views.findIndex(v => (v.branch?.id ?? 'all') === key)))}
      tabs={views.map(v => ({ key: v.branch?.id ?? 'all', label: v.branch?.name ?? 'Whole SACCO' }))} />}
    {current && module === 'PORTFOLIO' && <Portfolio data={current.data as PortfolioData} />}
    {current && module === 'RISK' && <><Risk data={current.data as RiskData} /><RiskScores /><RiskProof /><RiskSettings /></>}
    {current && module === 'TREASURY' && <Treasury data={current.data as TreasuryData} />}
    {current && module === 'MEMBER' && <Members data={current.data as MemberData} />}
    {current && module === 'INSTITUTIONAL' && <><Institutional data={current.data as InstitutionalData} /><Targets /></>}
  </section>
}

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return <div className="overflow-x-auto"><table className="w-full">
    <thead><tr className="border-b">{head.map(h => <th key={h} className={th}>{h}</th>)}</tr></thead>
    <tbody>{rows.map((row, i) => <tr key={i} className="border-b last:border-0">{row.map((cell, j) => <td key={j} className={td}>{cell}</td>)}</tr>)}</tbody>
  </table></div>
}

function Tile({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return <div className={card}><div className="text-xs text-ink-muted">{label}</div><div className="text-xl font-semibold">{value}</div>
    {hint && <div className="text-xs text-ink-muted">{hint}</div>}</div>
}

const pct = (value: string | null | undefined) => value == null ? '—' : value + '%'

function Bar({ value, max, tone = 'bg-violet-500' }: { value: number; max: number; tone?: string }) {
  const width = max > 0 ? Math.max(2, Math.round((value / max) * 100)) : 0
  return <div className="h-2 w-full rounded bg-gray-100"><div className={'h-2 rounded ' + tone} style={{ width: width + '%' }} /></div>
}

function Portfolio({ data }: { data: PortfolioData }) {
  const months = ['1', '3', '6', '9', '12']
  const maxBalance = Math.max(0, ...data.trend.map(p => Number(p.balance ?? 0)))
  return <div className="grid gap-5">
    <div className="grid gap-3 md:grid-cols-4">
      <Tile label="Loans" value={data.totals.loans} />
      <Tile label="Loan book" value={formatMoney(data.totals.balance)} />
      <Tile label="30+ days late" value={pct(data.totals.par30_pct)} hint="Share of the loan book" />
      <Tile label="Non-performing" value={pct(data.totals.npl_pct)} hint="Your SASRA bands" />
    </div>
    <div className={card}><h2 className="mb-2 font-semibold">By product</h2>
      <Table head={['Product', 'Loans', 'Balance', '30+ days late', 'Non-performing']}
        rows={data.by_product.map(g => [g.name, g.loans, formatMoney(g.balance), pct(g.par30_pct), pct(g.npl_pct)])} /></div>
    {data.by_branch && <div className={card}><h2 className="mb-2 font-semibold">By branch</h2>
      <Table head={['Branch', 'Loans', 'Balance', '30+ days late', 'Non-performing']}
        rows={data.by_branch.map(g => [g.name, g.loans, formatMoney(g.balance), pct(g.par30_pct), pct(g.npl_pct)])} /></div>}
    <div className={card}><h2 className="font-semibold">Months of lending</h2>
      <p className="mb-2 text-xs text-ink-muted">For loans paid out in each month, the share more than 30 days late after 1 to 12 months.</p>
      <Table head={['Paid out in', 'Loans', 'Paid out', ...months.map(m => `After ${m} mo`)]}
        rows={data.vintages.filter(v => v.loans > 0).map(v => [v.month, v.loans, formatMoney(v.paid_out),
          ...months.map(m => pct(v.late_30_pct_after[m]))])} /></div>
    <div className={card}><h2 className="font-semibold">How late loans moved</h2>
      {data.roll_rates.matrix.length === 0 ? <p className="text-sm text-ink-muted">{data.roll_rates.note ?? 'No movement to show yet.'}</p> : <>
        <p className="mb-2 text-xs text-ink-muted">From {data.roll_rates.from_date} to {data.roll_rates.to_date}: where loans in each class went.</p>
        <Table head={['From', 'Loans', 'Went to']} rows={data.roll_rates.matrix.map(r => [r.from, r.loans,
          Object.entries(r.to).map(([to, share]) => `${to} ${share}%`).join(', ')])} /></>}
    </div>
    <div className={card}><h2 className="mb-2 font-semibold">Last 12 months</h2>
      <div className="grid gap-1.5">{data.trend.map(p => <div key={p.month} className="grid grid-cols-[70px_1fr_120px_70px] items-center gap-2 text-sm">
        <span>{p.month}</span><Bar value={Number(p.balance ?? 0)} max={maxBalance} />
        <span className="text-right">{p.balance ? formatMoney(p.balance) : '—'}</span><span className="text-right">{pct(p.npl_pct)}</span>
      </div>)}</div></div>
  </div>
}

function Risk({ data }: { data: RiskData }) {
  const tone = { HIGH: 'text-red-700', MEDIUM: 'text-amber-700', LOW: 'text-emerald-700' } as const
  return <div className="grid gap-3">
    <div className="grid gap-3 md:grid-cols-3">{data.bands.map(b => <Tile key={b.band}
      label={b.band === 'HIGH' ? 'High risk' : b.band === 'MEDIUM' ? 'Medium risk' : 'Low risk'}
      value={<span className={tone[b.band]}>{b.loans}</span>} hint={formatMoney(b.balance) + ' outstanding'} />)}</div>
    <p className="text-sm text-ink-muted">{data.method === 'RULES_AND_MODEL'
      ? `Scores combine rule points with the statistical model approved as version ${data.model_version}.`
      : 'Scores use rule points only. The statistical model counts once it is trained on enough history and a second person approves it.'}
</p>
  </div>
}

function Treasury({ data }: { data: TreasuryData }) {
  const [code, setCode] = useState('BASE')
  const scenario = data.scenarios.find(s => s.code === code) ?? data.scenarios[0]
  const max = Math.max(0, ...scenario.weeks.map(w => Math.abs(Number(w.closing_cash))))
  return <div className="grid gap-5">
    <div className="grid gap-3 md:grid-cols-4">
      <Tile label="Cash today" value={formatMoney(data.opening_cash)} />
      <Tile label="Approved, not yet paid out" value={formatMoney(data.pending_payouts)} />
      <Tile label="Collected of what fell due" value={pct(data.collection_rate_pct)} hint="Last 12 weeks" />
      <Tile label="Member savings" value={formatMoney(data.member_savings)} />
    </div>
    {data.bank_statement && <p className="text-sm text-ink-muted">
      Last bank statement ({data.bank_statement.bank_name}{data.bank_statement.account_last4 && ` ····${data.bank_statement.account_last4}`},
      {' '}{data.bank_statement.as_of}): closing balance <strong>{formatMoney(data.bank_statement.closing_balance)}</strong>
      {data.bank_statement.difference && Number(data.bank_statement.difference) !== 0 &&
        <span className="text-red-700">, {formatMoney(data.bank_statement.difference)} different from your books</span>}.{' '}
      <Link className="underline" to="/bank-statements">Bank account statements</Link></p>}
    <div role="tablist" className="flex flex-wrap gap-2">{data.scenarios.map(s =>
      <button key={s.code} role="tab" aria-selected={s.code === code} className={s.code === code ? button : quiet} onClick={() => setCode(s.code)}>{s.label}</button>)}</div>
    {scenario.first_week_short && <p role="alert" className="text-sm font-semibold text-red-700">Cash runs short in the week of {scenario.first_week_short}.</p>}
    {scenario.first_week_below_minimum && <p className="text-sm text-amber-700">Liquidity falls below {data.liquidity_minimum_pct}% in the week of {scenario.first_week_below_minimum}.</p>}
    <div className={card}><h2 className="mb-2 font-semibold">Next 13 weeks</h2>
      <Table head={['Week of', 'Repayments', 'Deposits', 'Investments', 'Withdrawals', 'Lending', 'Cash at week end', 'Liquidity', '']}
        rows={scenario.weeks.map(w => [w.week_start, formatMoney(w.repayments), formatMoney(w.deposits), formatMoney(w.maturing),
          formatMoney(w.withdrawals), formatMoney(w.lending), formatMoney(w.closing_cash), pct(w.liquidity_pct),
          <div className="w-24"><Bar value={Math.abs(Number(w.closing_cash))} max={max} tone={Number(w.closing_cash) < 0 ? 'bg-red-500' : 'bg-emerald-500'} /></div>])} />
    </div>
    <p className="text-xs text-ink-muted">Deposits, withdrawals and lending use the weekly average of the last {data.history_days} days of records.</p>
  </div>
}

function Members({ data }: { data: MemberData }) {
  const top = Math.max(0, ...data.trend.map(p => p.members ?? 0))
  return <div className="grid gap-5">
    <div className="grid gap-3 md:grid-cols-4">{data.segments.map(s => <Tile key={s.segment} label={s.label} value={s.members} hint={s.share_pct + '% of members'} />)}</div>
    <div className="grid gap-4 md:grid-cols-2">
      <div className={card}><h2 className="mb-2 font-semibold">Savings</h2>
        <Table head={['Saved', 'Members']} rows={data.saving_bands.map(b => [b.band, b.members])} /></div>
      <div className={card}><h2 className="mb-2 font-semibold">Borrowing</h2>
        <Table head={['Owed', 'Members']} rows={data.borrowing_bands.map(b => [b.band, b.members])} /></div>
    </div>
    <div className={card}><h2 className="mb-2 font-semibold">Last 12 months</h2>
      <div className="grid gap-1.5">{data.trend.map(p => <div key={p.month} className="grid grid-cols-[70px_1fr_80px_90px] items-center gap-2 text-sm">
        <span>{p.month}</span><Bar value={p.members ?? 0} max={top} /><span className="text-right">{p.members ?? '—'}</span>
        <span className="text-right text-ink-muted">+{p.joined} joined</span></div>)}</div></div>
  </div>
}

function measureValue(kind: string, value: number | string | null) {
  if (value == null) return '—'
  if (kind === 'money') return formatMoney(String(value))
  if (kind === 'pct') return value + '%'
  return String(value)
}

function Institutional({ data }: { data: InstitutionalData }) {
  return <div className={card}><h2 className="mb-2 font-semibold">Board measures</h2>
    <Table head={['Measure', 'Now', 'On last month', 'On last year', 'Target', '']} rows={data.measures.map(m => [
      m.label, measureValue(m.kind, m.value), m.change_month ?? '—', m.change_year ?? '—',
      m.target ? `${m.target.direction === 'AT_LEAST' ? 'At least' : 'At most'} ${m.target.value}` : '—',
      m.target_status ? <span className={m.target_status === 'MET' ? 'text-emerald-700' : 'text-red-700'}>
        {m.target_status === 'MET' ? 'On target' : 'Off target'}</span> : '',
    ])} /></div>
}

function Targets() {
  const client = useQueryClient()
  const canManage = usePermission('INTELLIGENCE_TARGETS_MANAGE')
  const data = useQuery({ queryKey: ['intelligence', 'targets'], queryFn: intelligence.targets, retry: false })
  const [draft, setDraft] = useState<Record<string, { target: string; direction: 'AT_LEAST' | 'AT_MOST' }>>({})
  const save = useMutation({
    mutationFn: () => intelligence.saveTargets(Object.entries(draft).map(([measure, d]) =>
      ({ measure, target: d.target.trim() === '' ? null : d.target.trim(), direction: d.target.trim() === '' ? null : d.direction }))),
    onSuccess: () => { setDraft({}); client.invalidateQueries({ queryKey: ['intelligence'] }) },
  })
  if (!canManage || !data.data) return null
  return <div className={card + ' grid gap-3'}><h2 className="font-semibold">Board targets</h2>
    <p className="text-xs text-ink-muted">The figure each measure should reach. The table above compares the latest month with it.</p>
    {data.data.targets.map(t => {
      const value = draft[t.measure] ?? { target: t.target ?? '', direction: t.direction ?? 'AT_LEAST' }
      const set = (next: Partial<typeof value>) => setDraft({ ...draft, [t.measure]: { ...value, ...next } })
      return <label key={t.measure} className="grid grid-cols-[1fr_120px_140px] items-center gap-2 text-sm">
        <span>{t.label}</span>
        <select className="rounded border p-1.5" value={value.direction} onChange={e => set({ direction: e.target.value as 'AT_LEAST' | 'AT_MOST' })}>
          <option value="AT_LEAST">At least</option><option value="AT_MOST">At most</option></select>
        <input className="rounded border p-1.5" inputMode="decimal" placeholder="No target" value={value.target} onChange={e => set({ target: e.target.value })} />
      </label>
    })}
    {save.error && <p role="alert" className="text-sm text-red-700">{errorMessage(save.error)}</p>}
    <div><button className={button} disabled={!Object.keys(draft).length || save.isPending} onClick={() => save.mutate()}>Save targets</button></div>
  </div>
}

function NetworkConsent() {
  const client = useQueryClient()
  const canManage = usePermission('INTELLIGENCE_NETWORK_CONSENT')
  const key = ['intelligence', 'network']
  const data = useQuery({ queryKey: key, queryFn: intelligence.networkConsent, retry: false })
  const [reference, setReference] = useState('')
  const [scope, setScope] = useState('')
  const [reason, setReason] = useState('')
  const done = () => { setReference(''); setScope(''); setReason(''); client.invalidateQueries({ queryKey: key }) }
  const give = useMutation({ mutationFn: () => intelligence.giveConsent(reference, scope), onSuccess: done })
  const withdraw = useMutation({ mutationFn: () => intelligence.withdrawConsent(reason), onSuccess: done })
  return <section className="grid gap-5 p-6">
    <header className="grid gap-1"><Link to="/intelligence" className="text-xs text-ink-muted">← Intelligence</Link>
      <h1 className="text-lg font-semibold">Network Intelligence</h1>
      <p className="text-sm text-ink-muted">Shared risk signals from SACCOs that choose to take part, with no member or SACCO named.</p></header>
    {data.isLoading && <p className="text-sm">Loading…</p>}
    {data.error && <p role="alert" className="text-sm text-red-700">{errorMessage(data.error)}</p>}
    {data.data && <>
      <RedWarning>{data.data.warning}</RedWarning>
      {data.data.current ? <div className={card + ' grid gap-2'}>
        <h2 className="font-semibold">Your board agreed to take part</h2>
        <p className="text-sm">{data.data.current.scope}</p>
        <p className="text-xs text-ink-muted">Board minute {data.data.current.board_reference}, recorded by {data.data.current.given_by ?? '—'} on {data.data.current.given_at.slice(0, 10)}.</p>
        {canManage && <div className="flex flex-wrap gap-2">
          <input className="flex-1 rounded border p-2 text-sm" placeholder="Why the board is withdrawing" value={reason} onChange={e => setReason(e.target.value)} />
          <button className={quiet} disabled={!reason.trim() || withdraw.isPending} onClick={() => withdraw.mutate()}>Withdraw consent</button></div>}
      </div> : canManage ? <div className={card + ' grid gap-2'}>
        <h2 className="font-semibold">Record your board's consent</h2>
        <input className="rounded border p-2 text-sm" placeholder="Board minute, for example Minute 7/2027" value={reference} onChange={e => setReference(e.target.value)} />
        <textarea className="rounded border p-2 text-sm" rows={3} placeholder="What your SACCO agreed to share" value={scope} onChange={e => setScope(e.target.value)} />
        <div><button className={button} disabled={!reference.trim() || !scope.trim() || give.isPending} onClick={() => give.mutate()}>Record consent</button></div>
      </div> : <p className="text-sm">Your SACCO has not recorded consent.</p>}
      {(give.error || withdraw.error) && <p role="alert" className="text-sm text-red-700">{errorMessage(give.error ?? withdraw.error)}</p>}
      {data.data.history.filter(c => c.withdrawn_at).length > 0 && <div className={card}><h2 className="mb-2 font-semibold">Earlier decisions</h2>
        <Table head={['Board minute', 'Recorded', 'Withdrawn', 'Why']} rows={data.data.history.filter(c => c.withdrawn_at).map(c =>
          [c.board_reference, c.given_at.slice(0, 10), c.withdrawn_at?.slice(0, 10) ?? '', c.withdraw_reason])} /></div>}
    </>}
  </section>
}
