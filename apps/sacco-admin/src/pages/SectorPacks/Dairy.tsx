import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { dairy, milkRowErrors, type DairySettings, type MilkRecord, type MilkRow, type SupplyItem } from '@saccosphere/api-client'
import { RedWarning } from '@saccosphere/ui'
import { StepUpModal } from '../../components/auth/StepUpModal'
import { currencyCode } from '@saccosphere/config'

const input = 'rounded border p-2 text-sm'
const button = 'rounded bg-violet-600 px-3 py-2 text-sm text-white disabled:opacity-50'
const quiet = 'rounded border px-3 py-2 text-sm disabled:opacity-50'
const needsCode = (e: unknown) => (e as { status?: number })?.status === 428
const message = (e: unknown) => (e as Error | null)?.message ?? ''
const kes = (v: string | null | undefined) => currencyCode() + ' ' + Number(v ?? 0).toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const qty = (v: string) => Number(v).toLocaleString('en-KE', { maximumFractionDigits: 2 })
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Nairobi' })
const label = (code: string) => ({ FEE: 'Cooperative fee', INSTALMENT: 'Loan instalments', SUPPLIES: 'Supplies on credit', ADVANCE: 'Advances', LEVY: 'Levies' } as Record<string, string>)[code] ?? code

type Tab = 'today' | 'record' | 'records' | 'price' | 'supplies' | 'settings'

/** F-20: milk collection, the milk price and farm supplies on credit. */
export function Dairy() {
  const setup = useQuery({ queryKey: ['dairy', 'setup'], queryFn: dairy.setup })
  const [tab, setTab] = useState<Tab>('today')

  if (setup.isLoading) return <p className="p-6 text-sm">Loading…</p>
  if (setup.isError || !setup.data) return <p className="p-6 text-sm text-red-700">{message(setup.error) || 'Could not load dairy.'}</p>
  if (!setup.data.set_up) return <Start data={setup.data} />

  const can = setup.data.can ?? { record: false, price: false, settings: false, supplies: false }
  const tabs: [Tab, string, boolean][] = [
    ['today', 'Today', true], ['record', 'Record milk', can.record], ['records', 'Milk records', true],
    ['price', 'Milk price', true], ['supplies', 'Supplies', true], ['settings', 'Settings', true],
  ]
  return <section className="grid gap-5 p-6">
    <header className="grid gap-1">
      <h1 className="text-xl font-semibold">Dairy</h1>
      <p className="text-sm text-ink-muted">Milk brought in at each centre, the price paid per litre, and farm supplies farmers take on credit. Milk value, the fee and supplies owed are settled at the agriculture pay run.</p>
    </header>
    <nav className="flex flex-wrap gap-2" role="tablist">
      {tabs.filter(t => t[2]).map(([key, text]) =>
        <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
          className={'rounded px-3 py-2 text-sm ' + (tab === key ? 'bg-violet-600 text-white' : 'border bg-white')}>{text}</button>)}
    </nav>
    {tab === 'today' && <Today />}
    {tab === 'record' && <RecordSheet settings={setup.data} onRecorded={() => setTab('records')} />}
    {tab === 'records' && <Records canEdit={can.record} />}
    {tab === 'price' && <Price canChange={can.price} grades={setup.data.settings?.grades ?? []} />}
    {tab === 'supplies' && <Supplies canManage={can.supplies} />}
    {tab === 'settings' && <Settings data={setup.data} canChange={can.settings} />}
  </section>
}

function Start({ data }: { data: DairySettings }) {
  const cache = useQueryClient()
  const [buyer, setBuyer] = useState(data.buyers[0]?.id ?? '')
  const [name, setName] = useState('')
  const start = useMutation({
    mutationFn: () => dairy.start(buyer ? { buyer_id: buyer } : { buyer_name: name.trim() }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['dairy'] }),
  })
  return <section className="grid max-w-xl gap-4 p-6">
    <h1 className="text-xl font-semibold">Set up dairy</h1>
    <p className="text-sm text-ink-muted">Choose who buys your milk. Its payments are used at the pay run to pay farmers for the milk they brought.</p>
    <label className="grid gap-1 text-sm">Milk buyer
      <select className={input} value={buyer} onChange={e => setBuyer(e.target.value)}>
        {data.buyers.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
        <option value="">A new buyer…</option>
      </select>
    </label>
    {!buyer && <label className="grid gap-1 text-sm">Buyer's name
      <input className={input} value={name} onChange={e => setName(e.target.value)} placeholder="For example, the processor you deliver to" />
    </label>}
    {start.error && <p className="text-sm text-red-700">{message(start.error)}</p>}
    <button className={button} disabled={start.isPending || (!buyer && name.trim().length < 2)} onClick={() => start.mutate()}>Set up dairy</button>
  </section>
}

function Today() {
  const [day, setDay] = useState(today())
  const summary = useQuery({ queryKey: ['dairy', 'summary', day], queryFn: () => dairy.summary(day) })
  const s = summary.data
  return <section className="grid gap-4">
    <label className="flex items-center gap-2 text-sm">Day <input type="date" className={input} value={day} max={today()} onChange={e => setDay(e.target.value || today())} /></label>
    {summary.error && <p className="text-sm text-red-700">{message(summary.error)}</p>}
    {s && <>
      {!s.price && <RedWarning>No milk price is set. Milk can't be recorded until a price is approved.</RedWarning>}
      {s.pending_price && <p className="rounded border border-amber-300 bg-amber-50 p-3 text-sm">A new price of {kes(s.pending_price.price_per_litre)} a litre from {s.pending_price.effective_from} is waiting for a second admin to approve it.</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Tile title="Milk accepted today" value={qty(s.today.accepted_litres) + ' L'} note={qty(s.today.rejected_litres) + ' L rejected · ' + s.today.farmers + ' farmers'} />
        <Tile title="Milk this month" value={qty(s.month.accepted_litres) + ' L'} note={s.month.rejected_percent + '% rejected · ' + s.month.farmers + ' farmers'} />
        <Tile title="Milk value this month" value={kes(s.month.milk_value)} note={'Fees ' + kes(s.month.fees)} />
        <Tile title="Price today" value={s.price ? kes(s.price.price_per_litre) + ' / L' : 'Not set'} note={s.price ? 'Fee ' + kes(s.price.fee_per_litre) + ' / L' : ''} />
        <Tile title="Supplies owed by farmers" value={kes(s.supplies_owed)} note="Recovered at the pay run" />
      </div>
      {Object.keys(s.today.by_centre).length > 0 && <table className="w-full rounded border bg-white text-sm">
        <thead><tr className="text-left"><th className="p-2">Centre</th><th className="p-2">Session</th><th className="p-2">Accepted</th><th className="p-2">Rejected</th></tr></thead>
        <tbody>{Object.entries(s.today.by_centre).flatMap(([centre, sessions]) => Object.entries(sessions).map(([session, v]) =>
          <tr key={centre + session} className="border-t"><td className="p-2">{centre}</td><td className="p-2">{session}</td><td className="p-2">{qty(v.accepted)} L</td><td className="p-2">{qty(v.rejected)} L</td></tr>))}</tbody>
      </table>}
      {s.low_stock.length > 0 && <div className="rounded border border-amber-300 bg-amber-50 p-3 text-sm">
        <p className="font-medium">Running low</p>
        <ul className="list-disc pl-5">{s.low_stock.map(i => <li key={i.id}>{i.name}: {qty(i.stock_on_hand)} {i.unit} left (reorder at {qty(i.reorder_level)})</li>)}</ul>
      </div>}
    </>}
  </section>
}

function Tile({ title, value, note }: { title: string; value: string; note?: string }) {
  return <div className="rounded border bg-white p-4">
    <p className="text-xs text-ink-muted">{title}</p>
    <p className="text-lg font-semibold">{value}</p>
    {note && <p className="text-xs text-ink-muted">{note}</p>}
  </div>
}

const blankRow = (): MilkRow => ({ member_number: '', accepted_litres: '', rejected_litres: '', rejection_reason: '', grade: '' })

function RecordSheet({ settings, onRecorded }: { settings: DairySettings; onRecorded: () => void }) {
  const cache = useQueryClient()
  const centres = useQuery({ queryKey: ['dairy', 'centres'], queryFn: dairy.centres })
  const s = settings.settings
  const [centre, setCentre] = useState('')
  const [day, setDay] = useState(today())
  const [session, setSession] = useState(s?.sessions[0] ?? '')
  const [rows, setRows] = useState<MilkRow[]>([blankRow(), blankRow(), blankRow()])
  const active = (centres.data ?? []).filter(c => c.is_active)
  const chosen = centre || active[0]?.id || ''
  const filled = rows.filter(r => r.member_number.trim())
  const save = useMutation({
    mutationFn: () => dairy.recordSession({ centre_id: chosen, date: day, session, rows: filled.map(r => ({
      ...r, member_number: r.member_number.trim(), rejected_litres: r.rejected_litres || '0',
    })) }),
    onSuccess: () => { setRows([blankRow(), blankRow(), blankRow()]); cache.invalidateQueries({ queryKey: ['dairy'] }); onRecorded() },
  })
  const problems = milkRowErrors(save.error)
  const rowProblem = (index: number) => problems.filter(p => p.row === filled.indexOf(rows[index]) && rows[index].member_number.trim()).map(p => p.detail).join(' ')
  const set = (index: number, change: Partial<MilkRow>) => setRows(rows.map((r, i) => i === index ? { ...r, ...change } : r))
  const earliest = new Date(Date.now() - (s?.late_entry_days ?? 7) * 86400000).toLocaleDateString('en-CA', { timeZone: 'Africa/Nairobi' })

  if (!active.length) return <p className="text-sm">Add a collection centre under Settings first.</p>
  return <section className="grid gap-3 rounded border bg-white p-4">
    <p className="text-sm text-ink-muted">One sheet is one centre, one day and one session. If any row has a problem, nothing is saved, so the sheet is never half recorded. The price in force that day is used for every litre.</p>
    <div className="flex flex-wrap items-end gap-2 text-sm">
      <label className="grid gap-1">Centre<select className={input} value={chosen} onChange={e => setCentre(e.target.value)}>{active.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label className="grid gap-1">Day<input type="date" className={input} value={day} min={earliest} max={today()} onChange={e => setDay(e.target.value)} /></label>
      <label className="grid gap-1">Session<select className={input} value={session} onChange={e => setSession(e.target.value)}>{(s?.sessions ?? []).map(x => <option key={x}>{x}</option>)}</select></label>
    </div>
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead><tr className="text-left"><th className="p-1">Member no.</th><th className="p-1">Accepted L</th><th className="p-1">Rejected L</th><th className="p-1">Why rejected</th>{(s?.grades.length ?? 0) > 0 && <th className="p-1">Grade</th>}<th className="p-1" /></tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-t align-top">
          <td className="p-1"><input className={input + ' w-28'} value={r.member_number} onChange={e => set(i, { member_number: e.target.value })} aria-label={'Member number, row ' + (i + 1)} /></td>
          <td className="p-1"><input className={input + ' w-24'} inputMode="decimal" value={r.accepted_litres} onChange={e => set(i, { accepted_litres: e.target.value })} aria-label="Accepted litres" /></td>
          <td className="p-1"><input className={input + ' w-24'} inputMode="decimal" value={r.rejected_litres} onChange={e => set(i, { rejected_litres: e.target.value })} aria-label="Rejected litres" /></td>
          <td className="p-1">{Number(r.rejected_litres || 0) > 0 && <select className={input} value={r.rejection_reason} onChange={e => set(i, { rejection_reason: e.target.value })} aria-label="Why rejected">
            <option value="">Choose…</option>{(s?.rejection_reasons ?? []).map(x => <option key={x}>{x}</option>)}</select>}</td>
          {(s?.grades.length ?? 0) > 0 && <td className="p-1"><select className={input} value={r.grade} onChange={e => set(i, { grade: e.target.value })} aria-label="Grade">
            <option value="">—</option>{s!.grades.map(g => <option key={g}>{g}</option>)}</select></td>}
          <td className="p-1 text-xs text-red-700">{rowProblem(i)}</td>
        </tr>)}</tbody>
      </table>
    </div>
    {problems.filter(p => p.row === null).map(p => <p key={String(p.member_number) + p.detail} className="text-sm text-red-700">{p.member_number}: {p.detail}</p>)}
    {save.error && <p className="text-sm text-red-700">{message(save.error)}</p>}
    <div className="flex gap-2">
      <button className={quiet} onClick={() => setRows([...rows, blankRow(), blankRow()])}>Add rows</button>
      <button className={button} disabled={save.isPending || !filled.length || !session} onClick={() => save.mutate()}>Save {filled.length} {filled.length === 1 ? 'farmer' : 'farmers'}</button>
    </div>
  </section>
}

function Records({ canEdit }: { canEdit: boolean }) {
  const monthStart = today().slice(0, 8) + '01'
  const [from, setFrom] = useState(monthStart)
  const [to, setTo] = useState(today())
  const [member, setMember] = useState('')
  const params = { from, to, member: member.trim() || undefined }
  const list = useQuery({ queryKey: ['dairy', 'collections', params], queryFn: () => dairy.collections(params) })
  return <section className="grid gap-3">
    <div className="flex flex-wrap items-end gap-2 text-sm">
      <label className="grid gap-1">From<input type="date" className={input} value={from} onChange={e => setFrom(e.target.value)} /></label>
      <label className="grid gap-1">To<input type="date" className={input} value={to} onChange={e => setTo(e.target.value)} /></label>
      <label className="grid gap-1">Member no.<input className={input} value={member} onChange={e => setMember(e.target.value)} /></label>
    </div>
    {list.error && <p className="text-sm text-red-700">{message(list.error)}</p>}
    <div className="overflow-x-auto rounded border bg-white">
      <table className="w-full text-sm">
        <thead><tr className="text-left"><th className="p-2">Day</th><th className="p-2">Session</th><th className="p-2">Centre</th><th className="p-2">Farmer</th><th className="p-2">Accepted</th><th className="p-2">Rejected</th><th className="p-2">Price</th><th className="p-2">Value</th><th className="p-2" /></tr></thead>
        <tbody>{(list.data ?? []).map(r => <RecordRow key={r.id} record={r} canEdit={canEdit} />)}</tbody>
      </table>
      {list.data?.length === 0 && <p className="p-3 text-sm text-ink-muted">No milk recorded for these dates.</p>}
    </div>
  </section>
}

function RecordRow({ record: r, canEdit }: { record: MilkRecord; canEdit: boolean }) {
  const cache = useQueryClient()
  const [mode, setMode] = useState<'' | 'fix' | 'remove'>('')
  const [accepted, setAccepted] = useState(r.accepted_litres)
  const [rejected, setRejected] = useState(r.rejected_litres)
  const [reason, setReason] = useState('')
  const done = () => { setMode(''); setReason(''); cache.invalidateQueries({ queryKey: ['dairy'] }) }
  const fix = useMutation({ mutationFn: () => dairy.correct(r.id, { accepted_litres: accepted, rejected_litres: rejected, reason }), onSuccess: done })
  const remove = useMutation({ mutationFn: () => dairy.removeRecord(r.id, reason), onSuccess: done })
  const error = fix.error || remove.error
  return <>
    <tr className="border-t">
      <td className="p-2">{r.date}</td><td className="p-2">{r.session}</td><td className="p-2">{r.centre.name}</td>
      <td className="p-2">{r.farmer} <span className="text-ink-muted">({r.member_number})</span></td>
      <td className="p-2">{qty(r.accepted_litres)} L{r.grade && ' · ' + r.grade}</td>
      <td className="p-2">{qty(r.rejected_litres)} L{r.rejection_reason && ' · ' + r.rejection_reason}</td>
      <td className="p-2">{kes(r.unit_price)}</td><td className="p-2">{kes(r.value)}</td>
      <td className="p-2 whitespace-nowrap">{r.paid ? <span className="text-xs text-ink-muted">Paid out</span> : canEdit && <>
        <button className="text-violet-700 underline" onClick={() => setMode(mode === 'fix' ? '' : 'fix')}>Correct</button>{' '}
        <button className="text-red-700 underline" onClick={() => setMode(mode === 'remove' ? '' : 'remove')}>Remove</button></>}</td>
    </tr>
    {mode && <tr><td colSpan={9} className="bg-gray-50 p-3">
      <div className="flex flex-wrap items-end gap-2 text-sm">
        {mode === 'fix' && <>
          <label className="grid gap-1">Accepted L<input className={input + ' w-24'} value={accepted} onChange={e => setAccepted(e.target.value)} /></label>
          <label className="grid gap-1">Rejected L<input className={input + ' w-24'} value={rejected} onChange={e => setRejected(e.target.value)} /></label>
        </>}
        <label className="grid flex-1 gap-1">Reason (kept in the audit log)<input className={input} value={reason} onChange={e => setReason(e.target.value)} /></label>
        <button className={mode === 'remove' ? 'rounded bg-red-600 px-3 py-2 text-sm text-white disabled:opacity-50' : button}
          disabled={!reason.trim() || fix.isPending || remove.isPending}
          onClick={() => mode === 'fix' ? fix.mutate() : remove.mutate()}>{mode === 'fix' ? 'Save correction' : 'Remove record'}</button>
      </div>
      {error && <p className="mt-2 text-sm text-red-700">{message(error)}</p>}
    </td></tr>}
  </>
}

function Price({ canChange, grades }: { canChange: boolean; grades: string[] }) {
  const cache = useQueryClient()
  const prices = useQuery({ queryKey: ['dairy', 'prices'], queryFn: dairy.prices })
  const [price, setPrice] = useState('')
  const [fee, setFee] = useState('0.00')
  const [from, setFrom] = useState(today())
  const [reason, setReason] = useState('')
  const [adjust, setAdjust] = useState<Record<string, string>>({})
  const [asking, setAsking] = useState(false)
  const [codeError, setCodeError] = useState<string | null>(null)
  const send = useMutation({
    mutationFn: (code?: string) => dairy.changePrice({
      price_per_litre: price, fee_per_litre: fee || '0', effective_from: from, reason,
      grade_adjustments: Object.fromEntries(Object.entries(adjust).filter(([, v]) => v.trim() !== '')),
    }, code),
    onSuccess: () => { setAsking(false); setCodeError(null); setPrice(''); setReason(''); cache.invalidateQueries({ queryKey: ['dairy'] }) },
    onError: (e, code) => { if (needsCode(e)) { setAsking(true); setCodeError(code ? 'That code did not work. Try again.' : null) } },
  })
  const p = prices.data
  const pending = p?.history.find(h => h.status === 'PENDING_APPROVAL')
  return <section className="grid gap-4">
    {p && <RedWarning>{p.warning}</RedWarning>}
    <div className="rounded border bg-white p-4 text-sm">
      {p?.current ? <p>Price in force: <b>{kes(p.current.price_per_litre)}</b> a litre from {p.current.effective_from}, cooperative fee {kes(p.current.fee_per_litre)} a litre.</p> : <p>No price is in force yet.</p>}
      {pending && <p className="mt-1 text-amber-800">Waiting for approval: {kes(pending.price_per_litre)} from {pending.effective_from} (asked by {pending.requested_by ?? 'an admin'}).</p>}
    </div>
    {canChange && !pending && <div className="grid gap-3 rounded border bg-white p-4">
      <h2 className="font-medium">Change the milk price</h2>
      <p className="text-sm text-ink-muted">A second admin must approve it. Milk already recorded keeps the price it was recorded at; farmers who delivered in the last 60 days are told of the new price.</p>
      <div className="flex flex-wrap items-end gap-2 text-sm">
        <label className="grid gap-1">Price per litre ({currencyCode()})<input className={input + ' w-32'} inputMode="decimal" value={price} onChange={e => setPrice(e.target.value)} /></label>
        <label className="grid gap-1">Cooperative fee per litre ({currencyCode()})<input className={input + ' w-32'} inputMode="decimal" value={fee} onChange={e => setFee(e.target.value)} /></label>
        <label className="grid gap-1">From<input type="date" className={input} value={from} min={today()} onChange={e => setFrom(e.target.value)} /></label>
      </div>
      {grades.length > 0 && <div className="flex flex-wrap items-end gap-2 text-sm">
        {grades.map(g => <label key={g} className="grid gap-1">Grade {g} adds ({currencyCode()} / L, may be negative)
          <input className={input + ' w-28'} inputMode="decimal" value={adjust[g] ?? ''} onChange={e => setAdjust({ ...adjust, [g]: e.target.value })} /></label>)}
      </div>}
      <label className="grid gap-1 text-sm">Reason<input className={input} value={reason} onChange={e => setReason(e.target.value)} placeholder="For example, the buyer's new price from 1 February" /></label>
      {send.error && !needsCode(send.error) && <p className="text-sm text-red-700">{message(send.error)}</p>}
      {send.isSuccess && <p className="text-sm text-green-700">Sent for approval.</p>}
      <div><button className={button} disabled={!price || !reason.trim() || send.isPending} onClick={() => send.mutate(undefined)}>Send for approval</button></div>
    </div>}
    <StepUpModal isOpen={asking} title="Confirm the price change" description="Enter your verification code to send the new milk price for approval."
      error={codeError} onClose={() => setAsking(false)} onSubmitCode={code => send.mutate(code)} />
    <table className="w-full rounded border bg-white text-sm">
      <thead><tr className="text-left"><th className="p-2">From</th><th className="p-2">Price / L</th><th className="p-2">Fee / L</th><th className="p-2">Status</th><th className="p-2">Reason</th></tr></thead>
      <tbody>{(p?.history ?? []).map(h => <tr key={h.id} className="border-t">
        <td className="p-2">{h.effective_from}</td><td className="p-2">{kes(h.price_per_litre)}</td><td className="p-2">{kes(h.fee_per_litre)}</td>
        <td className="p-2">{h.status_label}{h.failure_reason ? ' · ' + h.failure_reason : ''}</td><td className="p-2">{h.reason}</td></tr>)}</tbody>
    </table>
  </section>
}

function Supplies({ canManage }: { canManage: boolean }) {
  const cache = useQueryClient()
  const list = useQuery({ queryKey: ['dairy', 'supplies'], queryFn: dairy.supplies })
  const [item, setItem] = useState({ name: '', unit: '', sale_price: '', reorder_level: '' })
  const add = useMutation({
    mutationFn: () => dairy.addItem({ ...item, reorder_level: item.reorder_level || '0' }),
    onSuccess: () => { setItem({ name: '', unit: '', sale_price: '', reorder_level: '' }); cache.invalidateQueries({ queryKey: ['dairy'] }) },
  })
  return <section className="grid gap-4">
    {Object.values(list.data?.warnings ?? {}).map(w => <RedWarning key={w}>{w}</RedWarning>)}
    {list.error && <p className="text-sm text-red-700">{message(list.error)}</p>}
    <div className="grid gap-3">{(list.data?.items ?? []).map(i => <SupplyCard key={i.id} item={i} canManage={canManage} />)}</div>
    {list.data?.items.length === 0 && <p className="text-sm text-ink-muted">No supplies yet.</p>}
    {canManage && <div className="grid gap-2 rounded border bg-white p-4">
      <h2 className="font-medium">Add a supply</h2>
      <div className="flex flex-wrap items-end gap-2 text-sm">
        <label className="grid gap-1">Name<input className={input} value={item.name} onChange={e => setItem({ ...item, name: e.target.value })} placeholder="Dairy meal 70 kg" /></label>
        <label className="grid gap-1">Unit<input className={input + ' w-24'} value={item.unit} onChange={e => setItem({ ...item, unit: e.target.value })} placeholder="bag" /></label>
        <label className="grid gap-1">Sale price ({currencyCode()})<input className={input + ' w-28'} inputMode="decimal" value={item.sale_price} onChange={e => setItem({ ...item, sale_price: e.target.value })} /></label>
        <label className="grid gap-1">Reorder at<input className={input + ' w-24'} inputMode="decimal" value={item.reorder_level} onChange={e => setItem({ ...item, reorder_level: e.target.value })} /></label>
        <button className={button} disabled={!item.name.trim() || !item.unit.trim() || !item.sale_price || add.isPending} onClick={() => add.mutate()}>Add</button>
      </div>
      {add.error && <p className="text-sm text-red-700">{message(add.error)}</p>}
    </div>}
  </section>
}

function SupplyCard({ item: i, canManage }: { item: SupplyItem; canManage: boolean }) {
  const cache = useQueryClient()
  const [mode, setMode] = useState<'' | 'credit' | 'cash' | 'receive' | 'count' | 'history'>('')
  const [quantity, setQuantity] = useState('')
  const [member, setMember] = useState('')
  const [text, setText] = useState('')
  const history = useQuery({ queryKey: ['dairy', 'movements', i.id], queryFn: () => dairy.movements(i.id), enabled: mode === 'history' })
  const done = () => { setQuantity(''); setMember(''); setText(''); setMode(''); cache.invalidateQueries({ queryKey: ['dairy'] }) }
  const act = useMutation({
    mutationFn: async () => {
      if (mode === 'credit') await dairy.sellOnCredit(i.id, member, quantity)
      else if (mode === 'cash') await dairy.sellForCash(i.id, quantity, text)
      else if (mode === 'receive') await dairy.receive(i.id, quantity, text)
      else if (mode === 'count') await dairy.count(i.id, quantity, text)
    },
    onSuccess: done,
  })
  const open = (next: typeof mode) => { act.reset(); setMode(mode === next ? '' : next) }
  const total = Number(quantity || 0) * Number(i.sale_price)
  return <div className={'rounded border bg-white p-4 ' + (i.low ? 'border-amber-400' : '')}>
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <p><b>{i.name}</b> · {kes(i.sale_price)} a {i.unit} · {qty(i.stock_on_hand)} in stock{i.low && <span className="text-amber-800"> · running low</span>}{!i.is_active && ' · not in use'}</p>
      <div className="flex flex-wrap gap-1">
        {canManage && <>
          <button className={quiet} onClick={() => open('credit')}>Sell on credit</button>
          <button className={quiet} onClick={() => open('cash')}>Cash sale</button>
          <button className={quiet} onClick={() => open('receive')}>Stock in</button>
          <button className={quiet} onClick={() => open('count')}>Stock count</button>
        </>}
        <button className={quiet} onClick={() => open('history')}>History</button>
      </div>
    </div>
    {mode && mode !== 'history' && <div className="mt-3 flex flex-wrap items-end gap-2 text-sm">
      {mode === 'credit' && <label className="grid gap-1">Member no.<input className={input + ' w-28'} value={member} onChange={e => setMember(e.target.value)} /></label>}
      <label className="grid gap-1">{mode === 'count' ? 'Counted on the shelf' : 'Quantity'}<input className={input + ' w-24'} inputMode="decimal" value={quantity} onChange={e => setQuantity(e.target.value)} /></label>
      {mode !== 'credit' && <label className="grid flex-1 gap-1">{mode === 'count' ? 'Reason for the difference' : 'Note'}<input className={input} value={text} onChange={e => setText(e.target.value)} /></label>}
      {(mode === 'credit' || mode === 'cash') && quantity && <span className="pb-2">Total {kes(String(total))}</span>}
      <button className={button} disabled={act.isPending || !quantity || (mode === 'credit' && !member.trim()) || (mode === 'count' && !text.trim())} onClick={() => act.mutate()}>Save</button>
    </div>}
    {mode === 'credit' && <p className="mt-2 text-xs text-ink-muted">The farmer can only take supplies up to the credit limit set in Settings. What they owe is taken from their milk money at the pay run.</p>}
    {act.error && <p className="mt-2 text-sm text-red-700">{message(act.error)}</p>}
    {mode === 'history' && <table className="mt-3 w-full text-xs">
      <thead><tr className="text-left"><th className="p-1">When</th><th className="p-1">What</th><th className="p-1">Change</th><th className="p-1">Left</th><th className="p-1">Member</th><th className="p-1">Note</th><th className="p-1">By</th></tr></thead>
      <tbody>{(history.data ?? []).map(m => <tr key={m.id} className="border-t">
        <td className="p-1">{new Date(m.at).toLocaleString('en-KE')}</td><td className="p-1">{m.kind_label}</td><td className="p-1">{qty(m.quantity_change)}</td>
        <td className="p-1">{qty(m.stock_after)}</td><td className="p-1">{m.member_number ?? ''}</td><td className="p-1">{m.note}</td><td className="p-1">{m.by ?? ''}</td></tr>)}</tbody>
    </table>}
  </div>
}

function ListField({ title, value, onChange, disabled, hint }: { title: string; value: string[]; onChange: (v: string[]) => void; disabled: boolean; hint: string }) {
  return <label className="grid gap-1 text-sm">{title}
    <input className={input} disabled={disabled} value={value.join(', ')}
      onChange={e => onChange(e.target.value.split(',').map(x => x.trim()).filter(Boolean))} />
    <span className="text-xs text-ink-muted">{hint}</span>
  </label>
}

function Settings({ data, canChange }: { data: DairySettings; canChange: boolean }) {
  const cache = useQueryClient()
  const s = data.settings!
  const [form, setForm] = useState({
    sessions: s.sessions, grades: s.grades, rejection_reasons: s.rejection_reasons,
    supply_credit_limit_percent: s.supply_credit_limit_percent, late_entry_days: s.late_entry_days,
    recovery_order: s.recovery_order, buyer_id: s.buyer.id,
  })
  const save = useMutation({ mutationFn: () => dairy.changeSettings(form), onSuccess: () => cache.invalidateQueries({ queryKey: ['dairy'] }) })
  const move = (index: number, by: number) => {
    const order = [...form.recovery_order]
    const [picked] = order.splice(index, 1)
    order.splice(index + by, 0, picked)
    setForm({ ...form, recovery_order: order })
  }
  return <section className="grid gap-4">
    <div className="grid gap-3 rounded border bg-white p-4">
      <h2 className="font-medium">How dairy runs here</h2>
      <p className="text-sm text-ink-muted">Other admins are told when these change.</p>
      <label className="grid gap-1 text-sm">Milk buyer
        <select className={input} disabled={!canChange} value={form.buyer_id} onChange={e => setForm({ ...form, buyer_id: e.target.value })}>
          {data.buyers.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </label>
      <ListField title="Collection sessions" value={form.sessions} disabled={!canChange} onChange={v => setForm({ ...form, sessions: v })} hint="Separate with commas, for example MORNING, EVENING." />
      <ListField title="Milk grades" value={form.grades} disabled={!canChange} onChange={v => setForm({ ...form, grades: v })} hint="Leave empty if you don't grade milk." />
      <ListField title="Reasons milk is rejected" value={form.rejection_reasons} disabled={!canChange} onChange={v => setForm({ ...form, rejection_reasons: v })} hint="For example, sour, added water, failed alcohol test." />
      <div className="flex flex-wrap gap-4 text-sm">
        <label className="grid gap-1">Supplies credit limit (% of 30 days' milk value)
          <input className={input + ' w-28'} disabled={!canChange} inputMode="decimal" value={form.supply_credit_limit_percent} onChange={e => setForm({ ...form, supply_credit_limit_percent: e.target.value })} /></label>
        <label className="grid gap-1">Days back a clerk may still record milk
          <input type="number" min={0} max={62} className={input + ' w-28'} disabled={!canChange} value={form.late_entry_days} onChange={e => setForm({ ...form, late_entry_days: Number(e.target.value) })} /></label>
      </div>
      <div className="grid gap-2 text-sm">
        <p>Deduction order at the pay run</p>
        <RedWarning>{data.warnings.order}</RedWarning>
        <ol className="grid gap-1">{form.recovery_order.map((code, index) => <li key={code} className="flex items-center gap-2">
          <span className="w-6 text-ink-muted">{index + 1}.</span><span className="w-48">{label(code)}</span>
          {canChange && <>
            <button className={quiet} disabled={index === 0} onClick={() => move(index, -1)} aria-label={'Move ' + label(code) + ' up'}>↑</button>
            <button className={quiet} disabled={index === form.recovery_order.length - 1} onClick={() => move(index, 1)} aria-label={'Move ' + label(code) + ' down'}>↓</button>
          </>}
        </li>)}</ol>
      </div>
      {save.error && <p className="text-sm text-red-700">{message(save.error)}</p>}
      {save.isSuccess && <p className="text-sm text-green-700">Saved.</p>}
      {canChange && <div><button className={button} disabled={save.isPending} onClick={() => save.mutate()}>Save settings</button></div>}
    </div>
    <Centres canChange={canChange} />
  </section>
}

function Centres({ canChange }: { canChange: boolean }) {
  const cache = useQueryClient()
  const centres = useQuery({ queryKey: ['dairy', 'centres'], queryFn: dairy.centres })
  const [name, setName] = useState('')
  const [location, setLocation] = useState('')
  const refresh = () => cache.invalidateQueries({ queryKey: ['dairy'] })
  const add = useMutation({ mutationFn: () => dairy.addCentre({ name, location }), onSuccess: () => { setName(''); setLocation(''); refresh() } })
  const toggle = useMutation({ mutationFn: (c: { id: string; is_active: boolean }) => dairy.changeCentre(c.id, { is_active: !c.is_active }), onSuccess: refresh })
  return <div className="grid gap-3 rounded border bg-white p-4">
    <h2 className="font-medium">Collection centres</h2>
    <ul className="grid gap-1 text-sm">{(centres.data ?? []).map(c => <li key={c.id} className="flex items-center gap-2">
      <span className={c.is_active ? '' : 'text-ink-muted line-through'}>{c.name}</span>{c.location && <span className="text-ink-muted">· {c.location}</span>}
      {canChange && <button className="text-violet-700 underline" onClick={() => toggle.mutate(c)}>{c.is_active ? 'Stop using' : 'Use again'}</button>}
    </li>)}</ul>
    {canChange && <div className="flex flex-wrap items-end gap-2 text-sm">
      <label className="grid gap-1">Name<input className={input} value={name} onChange={e => setName(e.target.value)} /></label>
      <label className="grid gap-1">Where<input className={input} value={location} onChange={e => setLocation(e.target.value)} /></label>
      <button className={button} disabled={name.trim().length < 2 || add.isPending} onClick={() => add.mutate()}>Add centre</button>
    </div>}
    {(add.error || toggle.error) && <p className="text-sm text-red-700">{message(add.error || toggle.error)}</p>}
  </div>
}
