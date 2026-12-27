import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { prices, type PriceChange, type PriceSection, type PriceValues } from '@saccosphere/api-client'
import { RedWarning } from '@saccosphere/ui'
import { useAllSaccos } from '../../hooks/usePlatformData'

type Field = PriceSection['fields'][number]
type Tier = [number | null, string]
type Tab = 'PLAN' | 'CONNECT' | 'INTELLIGENCE' | 'AI_TIER' | 'AI_COST' | 'TRANSACTION_FEES' | 'SACCO' | 'CHANGES'

const input = 'rounded border p-2 text-sm'
const button = 'rounded bg-blue-600 px-3 py-2 text-sm text-white disabled:opacity-50'
const quiet = 'rounded border px-3 py-2 text-sm disabled:opacity-50'
const today = () => new Date().toLocaleDateString('en-CA')
const addDays = (days: number) => { const d = new Date(); d.setDate(d.getDate() + days); return d.toLocaleDateString('en-CA') }
const KEY = ['prices']
const TABS: [Tab, string][] = [['PLAN', 'Plans'], ['CONNECT', 'Connect services'], ['INTELLIGENCE', 'Intelligence'],
  ['AI_TIER', 'AI plans'], ['AI_COST', 'AI costs'], ['TRANSACTION_FEES', 'Transaction fees'], ['SACCO', 'One SACCO'],
  ['CHANGES', 'All changes']]

function show(field: Field, value: PriceValues[string] | undefined) {
  if (value === null || value === undefined || value === '') return field.type === 'int_or_null' ? 'no limit' : 'not set'
  if (field.type === 'bool') return value ? 'yes' : 'no'
  if (field.type === 'percent') return `${value}%`
  if (field.type === 'money_or_null') return 'KES ' + Number(value).toLocaleString('en-KE', { minimumFractionDigits: 2 })
  if (field.type === 'tiers') return (value as Tier[]).map(([top, fee]) =>
    top === null ? `above: KES ${fee}` : `up to ${top.toLocaleString('en-KE')}: KES ${fee}`).join(' · ')
  return typeof value === 'number' ? value.toLocaleString('en-KE') : String(value)
}

/** Everything SaccoSphere charges. A change waits for a second super admin, then takes effect everywhere from its date. */
export function Prices() {
  const [tab, setTab] = useState<Tab>('PLAN')
  const book = useQuery({ queryKey: KEY, queryFn: prices.book, retry: false })
  const section = book.data?.sections.find(s => s.kind === tab)
  return <section className="grid gap-4 p-6">
    <header className="grid gap-1">
      <h1 className="text-lg font-semibold">Prices &amp; services</h1>
      <p className="text-sm text-gray-600">Every price SaccoSphere charges. Edit one, choose when it starts and say why. A second
        super admin approves it in <Link className="underline" to="/approvals">Maker-Checker &amp; Grants</Link>, then invoices,
        quotes, payments and the website use it from that date.</p>
    </header>
    {book.isLoading && <p className="text-sm">Loading…</p>}
    {book.error && <p role="alert" className="text-sm text-red-700">{(book.error as Error).message}</p>}
    {book.data && <>
      <RedWarning>{book.data.warning}</RedWarning>
      <p className="text-sm text-gray-700">A price rise starts at least <strong>{book.data.notice_days} days</strong> after it is approved
        (set in <Link className="underline" to="/commercial-terms">Commercial terms</Link>). A cut can start today.</p>
      <nav className="flex flex-wrap gap-2" aria-label="Price lists">
        {TABS.map(([key, label]) => <button key={key} onClick={() => setTab(key)}
          className={'rounded-full px-3 py-1 text-sm ' + (tab === key ? 'bg-blue-600 text-white' : 'border bg-white')}>{label}</button>)}
      </nav>
      {section && <SectionView section={section} noticeDays={book.data.notice_days} />}
      {tab === 'SACCO' && <OneSacco noticeDays={book.data.notice_days} />}
      {tab === 'CHANGES' && <Changes />}
    </>}
  </section>
}

function SectionView({ section, noticeDays, sacco }: { section: PriceSection; noticeDays: number; sacco?: string }) {
  const [editing, setEditing] = useState<string | null>(null)
  return <div className="grid gap-3">
    {section.warning && <RedWarning>{section.warning}</RedWarning>}
    {section.items.map(item => <article key={item.code} className="grid gap-2 rounded border bg-white p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-semibold">{item.label}</h2>
        {item.pending && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-800">Change waiting for approval</span>}
        <button className={`${quiet} ml-auto`} disabled={!!item.pending} onClick={() => setEditing(editing === item.code ? null : item.code)}>
          {editing === item.code ? 'Close' : 'Change'}</button>
      </div>
      {item.current ? <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[max-content_1fr]">
        {section.fields.map(f => <div key={f.key} className="contents">
          <dt className="text-gray-500">{f.label}</dt><dd>{show(f, item.current?.[f.key])}</dd></div>)}
      </dl> : <p className="text-sm text-gray-600">Nothing set yet{sacco ? ': the list price applies.' : '.'}</p>}
      {item.upcoming.map(u => <p key={u.effective_from} className="text-sm text-blue-800">From {u.effective_from}: {section.fields
        .filter(f => u.values && item.current && JSON.stringify(u.values[f.key]) !== JSON.stringify(item.current[f.key]))
        .map(f => `${f.label} ${show(f, u.values?.[f.key])}`).join('; ') || 'details updated'}</p>)}
      {item.pending && <Pending change={item.pending} fields={section.fields} />}
      {editing === item.code && <Editor section={section} code={item.code} current={item.current} sacco={sacco}
        noticeDays={noticeDays} onDone={() => setEditing(null)} />}
    </article>)}
  </div>
}

function Pending({ change, fields }: { change: PriceChange; fields: Field[] }) {
  const cache = useQueryClient()
  const withdraw = useMutation({ mutationFn: () => prices.withdraw(change.id), onSuccess: () => cache.invalidateQueries({ queryKey: KEY }) })
  const changed = fields.filter(f => JSON.stringify(change.values[f.key]) !== JSON.stringify(change.previous[f.key]))
  return <div className="grid gap-1 rounded border border-amber-200 bg-amber-50 p-3 text-sm">
    <p>Proposed by {change.requested_by ?? 'a super admin'} to start {change.effective_from}{change.is_rise ? ' (a rise)' : ''}:
      {' '}{changed.map(f => `${f.label} ${show(f, change.previous[f.key])} → ${show(f, change.values[f.key])}`).join('; ')}</p>
    <p className="text-gray-700">Reason: {change.reason}</p>
    <div className="flex flex-wrap gap-2">
      <Link className={quiet} to="/approvals">Approve or reject</Link>
      <button className={quiet} disabled={withdraw.isPending} onClick={() => withdraw.mutate()}>Withdraw (if you proposed it)</button>
    </div>
    {withdraw.isError && <p role="alert" className="text-red-700">{(withdraw.error as Error).message}</p>}
  </div>
}

function blank(field: Field): PriceValues[string] {
  if (field.type === 'bool') return false
  if (field.type === 'tiers') return [[null, '0.00']]
  return field.type === 'text' ? '' : null
}

function Editor({ section, code, current, sacco, noticeDays, onDone }: {
  section: PriceSection; code: string; current: PriceValues | null; sacco?: string; noticeDays: number; onDone: () => void
}) {
  const cache = useQueryClient()
  const [values, setValues] = useState<PriceValues>(() =>
    Object.fromEntries(section.fields.map(f => [f.key, current?.[f.key] ?? blank(f)])))
  const [start, setStart] = useState(today())
  const [reason, setReason] = useState('')
  const save = useMutation({
    mutationFn: () => prices.propose({ kind: section.kind, code, sacco, values, effective_from: start, reason }),
    onSuccess: () => { cache.invalidateQueries({ queryKey: KEY }); cache.invalidateQueries({ queryKey: ['intelligence'] }); onDone() },
  })
  const set = (key: string, value: PriceValues[string]) => setValues(v => ({ ...v, [key]: value }))
  return <div className="grid gap-3 rounded border border-blue-200 bg-blue-50 p-3">
    {section.fields.map(f => <label key={f.key} className="grid gap-1 text-sm">
      <span className="font-medium">{f.label}</span>
      {f.type === 'bool' ? <input type="checkbox" className="h-4 w-4" checked={!!values[f.key]} onChange={e => set(f.key, e.target.checked)} />
        : f.type === 'tiers' ? <TiersEditor tiers={values[f.key] as Tier[]} onChange={t => set(f.key, t)} />
        : <input className={input} inputMode={f.type === 'text' ? undefined : 'decimal'} value={values[f.key] == null ? '' : String(values[f.key])}
            onChange={e => set(f.key, e.target.value)} />}
    </label>)}
    <div className="flex flex-wrap items-end gap-2">
      <label className="grid gap-1 text-sm"><span className="font-medium">Starts on</span>
        <input className={input} type="date" min={today()} value={start} onChange={e => setStart(e.target.value)} /></label>
      <button className={quiet} type="button" onClick={() => setStart(addDays(noticeDays))}>Earliest date for a rise ({addDays(noticeDays)})</button>
    </div>
    <label className="grid gap-1 text-sm"><span className="font-medium">Reason (the second super admin and the SACCOs see it)</span>
      <input className={input} value={reason} onChange={e => setReason(e.target.value)} placeholder="For example: 2027 price review approved by the board" /></label>
    <div className="flex gap-2">
      <button className={button} disabled={!reason.trim() || save.isPending} onClick={() => save.mutate()}>Send for approval</button>
      <button className={quiet} onClick={onDone}>Cancel</button>
    </div>
    {save.isError && <p role="alert" className="text-sm text-red-700">{(save.error as Error).message}</p>}
  </div>
}

function TiersEditor({ tiers, onChange }: { tiers: Tier[]; onChange: (t: Tier[]) => void }) {
  const edit = (i: number, part: 0 | 1, raw: string) => onChange(tiers.map((t, j) => j !== i ? t
    : part === 0 ? [raw.trim() === '' ? null : Number(raw.replace(/,/g, '')), t[1]] : [t[0], raw]))
  return <div className="grid gap-1">
    {tiers.map((t, i) => <div key={i} className="flex flex-wrap items-center gap-2">
      <span className="w-20 text-xs text-gray-600">{i === tiers.length - 1 ? 'Above that' : 'Up to KES'}</span>
      {i === tiers.length - 1 ? <span className="w-32" /> :
        <input className={`${input} w-32`} inputMode="numeric" value={t[0] ?? ''} onChange={e => edit(i, 0, e.target.value)} />}
      <span className="text-xs text-gray-600">fee KES</span>
      <input className={`${input} w-28`} inputMode="decimal" value={t[1]} onChange={e => edit(i, 1, e.target.value)} />
      {tiers.length > 1 && <button type="button" className="text-xs text-red-700" onClick={() => {
        const next = tiers.filter((_, j) => j !== i); next[next.length - 1] = [null, next[next.length - 1][1]]; onChange(next)
      }}>Remove</button>}
    </div>)}
    <button type="button" className="justify-self-start text-xs underline" onClick={() => {
      const below = tiers.length > 1 ? (tiers[tiers.length - 2][0] ?? 0) : 0
      onChange([...tiers.slice(0, -1), [below + 1000, '0.00'], tiers[tiers.length - 1]])
    }}>Add a band</button>
  </div>
}

function OneSacco({ noticeDays }: { noticeDays: number }) {
  const saccos = useAllSaccos()
  const [sacco, setSacco] = useState('')
  const book = useQuery({ queryKey: [...KEY, 'sacco', sacco], queryFn: () => prices.saccoBook(sacco), enabled: !!sacco, retry: false })
  return <div className="grid gap-3">
    <p className="text-sm text-gray-600">Prices agreed with one SACCO, and its Connect services. These were negotiated with the SACCO, so no notice period applies,
      but a second super admin still approves.</p>
    <select className={input} value={sacco} onChange={e => setSacco(e.target.value)}>
      <option value="">Choose a SACCO…</option>
      {(saccos.data?.results ?? []).map((s: { id: string; name: string }) => <option key={s.id} value={s.id}>{s.name}</option>)}
    </select>
    {book.error && <p role="alert" className="text-sm text-red-700">{(book.error as Error).message}</p>}
    {book.data && <>
      <p className="text-sm">Plan now: <strong>{book.data.plan?.name ?? 'not found'}</strong> · billed for {book.data.billable_members.toLocaleString('en-KE')} members</p>
      {book.data.sections.map(s => <div key={s.kind} className="grid gap-2"><h2 className="font-semibold">{s.label}</h2>
        <SectionView section={s} noticeDays={noticeDays} sacco={sacco} /></div>)}
    </>}
  </div>
}

function Changes() {
  const list = useQuery({ queryKey: [...KEY, 'changes'], queryFn: () => prices.changes(), retry: false })
  return <div className="overflow-x-auto rounded border bg-white"><table className="w-full text-sm">
    <thead><tr className="border-b text-left text-xs text-gray-500"><th className="p-2">What</th><th className="p-2">Starts</th>
      <th className="p-2">Status</th><th className="p-2">Proposed by</th><th className="p-2">Reason</th></tr></thead>
    <tbody>{(list.data?.results ?? []).map(c => <tr key={c.id} className="border-t align-top">
      <td className="p-2">{c.what}{c.is_rise && <span className="ml-1 text-xs font-semibold text-red-700">rise</span>}</td>
      <td className="p-2">{c.effective_from}</td>
      <td className="p-2">{c.status_label}{c.failure_reason && <div className="text-xs text-red-700">{c.failure_reason}</div>}</td>
      <td className="p-2">{c.requested_by ?? '—'}</td><td className="p-2">{c.reason}</td>
    </tr>)}</tbody>
  </table>{list.data?.results.length === 0 && <p className="p-3 text-sm text-gray-600">No price changes yet.</p>}</div>
}
