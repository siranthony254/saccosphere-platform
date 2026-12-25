import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { coffee, milkRowErrors, type CoffeeSeason, type CoffeeSettings, type RoundPreview, type Weighing, type WeighingRow } from '@saccosphere/api-client'
import { RedWarning } from '@saccosphere/ui'
import { StepUpModal } from '../../components/auth/StepUpModal'
import { currencyCode } from '@saccosphere/config'

const input = 'rounded border p-2 text-sm'
const button = 'rounded bg-violet-600 px-3 py-2 text-sm text-white disabled:opacity-50'
const quiet = 'rounded border px-3 py-2 text-sm disabled:opacity-50'
const needsCode = (e: unknown) => (e as { status?: number })?.status === 428
const message = (e: unknown) => (e as Error | null)?.message ?? ''
const kes = (v: string | null | undefined) => currencyCode() + ' ' + Number(v ?? 0).toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const kg = (v: string) => Number(v).toLocaleString('en-KE', { maximumFractionDigits: 2 }) + ' kg'
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Nairobi' })

type Tab = 'today' | 'weigh' | 'weighings' | 'seasons' | 'settings'

/** F-21: cherry weighed at each factory through a season, then paid per kg in rounds. */
export function Coffee() {
  const setup = useQuery({ queryKey: ['coffee', 'setup'], queryFn: coffee.setup })
  const [tab, setTab] = useState<Tab>('today')

  if (setup.isLoading) return <p className="p-6 text-sm">Loading…</p>
  if (setup.isError || !setup.data) return <p className="p-6 text-sm text-red-700">{message(setup.error) || 'Could not load coffee.'}</p>
  if (!setup.data.set_up) return <Start data={setup.data} />

  const can = setup.data.can ?? { record: false, rate: false, settings: false }
  const tabs: [Tab, string, boolean][] = [
    ['today', 'Today', true], ['weigh', 'Weigh cherry', can.record], ['weighings', 'Weighings', true],
    ['seasons', 'Seasons and pay', true], ['settings', 'Settings', true],
  ]
  return <section className="grid gap-5 p-6">
    <header className="grid gap-1">
      <h1 className="text-xl font-semibold">Coffee</h1>
      <p className="text-sm text-ink-muted">Cherry is weighed at each factory while a season is open. Once the season is closed and the coffee sold, farmers are paid per kg in rounds; each round goes into the agriculture pay run, which takes off advances, loan instalments and levies.</p>
    </header>
    <nav className="flex flex-wrap gap-2" role="tablist">
      {tabs.filter(t => t[2]).map(([key, text]) =>
        <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
          className={'rounded px-3 py-2 text-sm ' + (tab === key ? 'bg-violet-600 text-white' : 'border bg-white')}>{text}</button>)}
    </nav>
    {tab === 'today' && <Today />}
    {tab === 'weigh' && <WeighSheet settings={setup.data} onDone={() => setTab('weighings')} />}
    {tab === 'weighings' && <Weighings canEdit={can.record} />}
    {tab === 'seasons' && <Seasons settings={setup.data} canManage={can.settings} canPay={can.rate} />}
    {tab === 'settings' && <Settings data={setup.data} canChange={can.settings} />}
  </section>
}

function Start({ data }: { data: CoffeeSettings }) {
  const cache = useQueryClient()
  const [buyer, setBuyer] = useState(data.buyers[0]?.id ?? '')
  const [name, setName] = useState('')
  const start = useMutation({
    mutationFn: () => coffee.start(buyer ? { buyer_id: buyer } : { buyer_name: name.trim() }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['coffee'] }),
  })
  return <section className="grid max-w-xl gap-4 p-6">
    <h1 className="text-xl font-semibold">Set up coffee</h1>
    <p className="text-sm text-ink-muted">Choose the society or marketing agent the coffee goes through. Farmers' pay rounds are recorded against it for the pay run.</p>
    <label className="grid gap-1 text-sm">Society or marketing agent
      <select className={input} value={buyer} onChange={e => setBuyer(e.target.value)}>
        {data.buyers.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
        <option value="">A new one…</option>
      </select>
    </label>
    {!buyer && <label className="grid gap-1 text-sm">Name<input className={input} value={name} onChange={e => setName(e.target.value)} /></label>}
    {start.error && <p className="text-sm text-red-700">{message(start.error)}</p>}
    <button className={button} disabled={start.isPending || (!buyer && name.trim().length < 2)} onClick={() => start.mutate()}>Set up coffee</button>
  </section>
}

function Tile({ title, value, note }: { title: string; value: string; note?: string }) {
  return <div className="rounded border bg-white p-4">
    <p className="text-xs text-ink-muted">{title}</p>
    <p className="text-lg font-semibold">{value}</p>
    {note && <p className="text-xs text-ink-muted">{note}</p>}
  </div>
}

function Today() {
  const [date, setDate] = useState(today())
  const summary = useQuery({ queryKey: ['coffee', 'summary', date], queryFn: () => coffee.summary(date) })
  const s = summary.data
  return <section className="grid gap-4">
    <label className="flex items-center gap-2 text-sm">Day <input type="date" className={input} value={date} max={today()} onChange={e => setDate(e.target.value || today())} /></label>
    {summary.error && <p className="text-sm text-red-700">{message(summary.error)}</p>}
    {s && <>
      {!s.season && <RedWarning>No season yet. Open one under Seasons and pay before weighing cherry.</RedWarning>}
      {s.pending_round && <p className="rounded border border-amber-300 bg-amber-50 p-3 text-sm">Round {s.pending_round.number} for {s.pending_round.grade.toLowerCase()} at {kes(s.pending_round.rate_per_kg)} a kg ({kes(s.pending_round.total_value)}) is waiting for a second admin to approve it.</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Tile title="Cherry weighed today" value={kg(s.today.kg)} note={s.today.farmers + ' farmers'} />
        {s.season && <>
          <Tile title={'Season ' + s.season.name} value={kg(s.season.kg)} note={s.season.status_label + ' · ' + s.season.farmers + ' farmers'} />
          <Tile title="Paid to farmers" value={kes(s.season.paid_to_farmers)} note={s.season.farmer_share_percent ? s.season.farmer_share_percent + '% of sales' : 'Sales not recorded yet'} />
          <Tile title="Season sold for" value={s.season.sale_proceeds ? kes(s.season.sale_proceeds) : 'Not recorded'} note={s.season.costs ? 'Costs ' + kes(s.season.costs) : ''} />
        </>}
      </div>
      {s.today.by_factory.length > 0 && <table className="w-full rounded border bg-white text-sm">
        <thead><tr className="text-left"><th className="p-2">Factory</th><th className="p-2">Cherry</th><th className="p-2">Farmers</th></tr></thead>
        <tbody>{s.today.by_factory.map(f => <tr key={f.factory} className="border-t"><td className="p-2">{f.factory}</td><td className="p-2">{kg(f.kg)}</td><td className="p-2">{f.farmers}</td></tr>)}</tbody>
      </table>}
    </>}
  </section>
}

function WeighSheet({ settings, onDone }: { settings: CoffeeSettings; onDone: () => void }) {
  const cache = useQueryClient()
  const factories = useQuery({ queryKey: ['coffee', 'factories'], queryFn: coffee.factories })
  const grades = settings.settings?.grades ?? []
  const blank = (): WeighingRow => ({ member_number: '', grade: grades[0] ?? '', kg: '' })
  const [factory, setFactory] = useState('')
  const [date, setDate] = useState(today())
  const [rows, setRows] = useState<WeighingRow[]>([blank(), blank(), blank()])
  const active = (factories.data ?? []).filter(f => f.is_active)
  const chosen = factory || active[0]?.id || ''
  const filled = rows.filter(r => r.member_number.trim())
  const save = useMutation({
    mutationFn: () => coffee.weigh({ factory_id: chosen, date, rows: filled.map(r => ({ ...r, member_number: r.member_number.trim() })) }),
    onSuccess: () => { setRows([blank(), blank(), blank()]); cache.invalidateQueries({ queryKey: ['coffee'] }); onDone() },
  })
  const problems = milkRowErrors(save.error)
  const set = (index: number, change: Partial<WeighingRow>) => setRows(rows.map((r, i) => i === index ? { ...r, ...change } : r))
  const earliest = new Date(Date.now() - (settings.settings?.late_entry_days ?? 14) * 86400000).toLocaleDateString('en-CA', { timeZone: 'Africa/Nairobi' })

  if (!active.length) return <p className="text-sm">Add a factory under Settings first.</p>
  return <section className="grid gap-3 rounded border bg-white p-4">
    <p className="text-sm text-ink-muted">One sheet is one factory and one day, in the open season. If any row has a problem, nothing is saved.</p>
    <div className="flex flex-wrap items-end gap-2 text-sm">
      <label className="grid gap-1">Factory<select className={input} value={chosen} onChange={e => setFactory(e.target.value)}>{active.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
      <label className="grid gap-1">Day<input type="date" className={input} value={date} min={earliest} max={today()} onChange={e => setDate(e.target.value)} /></label>
    </div>
    <table className="w-full text-sm">
      <thead><tr className="text-left"><th className="p-1">Member no.</th><th className="p-1">Grade</th><th className="p-1">Kg</th><th className="p-1" /></tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i} className="border-t align-top">
        <td className="p-1"><input className={input + ' w-28'} value={r.member_number} onChange={e => set(i, { member_number: e.target.value })} aria-label={'Member number, row ' + (i + 1)} /></td>
        <td className="p-1"><select className={input} value={r.grade} onChange={e => set(i, { grade: e.target.value })} aria-label="Grade">{grades.map(g => <option key={g}>{g}</option>)}</select></td>
        <td className="p-1"><input className={input + ' w-24'} inputMode="decimal" value={r.kg} onChange={e => set(i, { kg: e.target.value })} aria-label="Kg" /></td>
        <td className="p-1 text-xs text-red-700">{problems.filter(p => p.row === filled.indexOf(r) && r.member_number.trim()).map(p => p.detail).join(' ')}</td>
      </tr>)}</tbody>
    </table>
    {save.error && <p className="text-sm text-red-700">{message(save.error)}</p>}
    <div className="flex gap-2">
      <button className={quiet} onClick={() => setRows([...rows, blank(), blank()])}>Add rows</button>
      <button className={button} disabled={save.isPending || !filled.length} onClick={() => save.mutate()}>Save {filled.length} {filled.length === 1 ? 'weighing' : 'weighings'}</button>
    </div>
  </section>
}

function Weighings({ canEdit }: { canEdit: boolean }) {
  const seasons = useQuery({ queryKey: ['coffee', 'seasons'], queryFn: coffee.seasons })
  const [season, setSeason] = useState('')
  const [member, setMember] = useState('')
  const chosen = season || seasons.data?.[0]?.id || ''
  const params = { season: chosen || undefined, member: member.trim() || undefined }
  const list = useQuery({ queryKey: ['coffee', 'weighings', params], queryFn: () => coffee.weighings(params), enabled: !!chosen })
  return <section className="grid gap-3">
    <div className="flex flex-wrap items-end gap-2 text-sm">
      <label className="grid gap-1">Season<select className={input} value={chosen} onChange={e => setSeason(e.target.value)}>{(seasons.data ?? []).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <label className="grid gap-1">Member no.<input className={input} value={member} onChange={e => setMember(e.target.value)} /></label>
    </div>
    {list.error && <p className="text-sm text-red-700">{message(list.error)}</p>}
    <div className="overflow-x-auto rounded border bg-white">
      <table className="w-full text-sm">
        <thead><tr className="text-left"><th className="p-2">Day</th><th className="p-2">Factory</th><th className="p-2">Farmer</th><th className="p-2">Grade</th><th className="p-2">Kg</th><th className="p-2" /></tr></thead>
        <tbody>{(list.data ?? []).map(w => <WeighingRowView key={w.id} weighing={w} canEdit={canEdit} />)}</tbody>
      </table>
      {list.data?.length === 0 && <p className="p-3 text-sm text-ink-muted">No cherry weighed.</p>}
    </div>
  </section>
}

function WeighingRowView({ weighing: w, canEdit }: { weighing: Weighing; canEdit: boolean }) {
  const cache = useQueryClient()
  const [mode, setMode] = useState<'' | 'fix' | 'remove'>('')
  const [amount, setAmount] = useState(w.kg)
  const [reason, setReason] = useState('')
  const done = () => { setMode(''); setReason(''); cache.invalidateQueries({ queryKey: ['coffee'] }) }
  const fix = useMutation({ mutationFn: () => coffee.correct(w.id, { kg: amount, reason }), onSuccess: done })
  const remove = useMutation({ mutationFn: () => coffee.removeWeighing(w.id, reason), onSuccess: done })
  return <>
    <tr className="border-t">
      <td className="p-2">{w.date}</td><td className="p-2">{w.factory.name}</td>
      <td className="p-2">{w.farmer} <span className="text-ink-muted">({w.member_number})</span></td>
      <td className="p-2">{w.grade}</td><td className="p-2">{kg(w.kg)}</td>
      <td className="p-2 whitespace-nowrap">{canEdit && <>
        <button className="text-violet-700 underline" onClick={() => setMode(mode === 'fix' ? '' : 'fix')}>Correct</button>{' '}
        <button className="text-red-700 underline" onClick={() => setMode(mode === 'remove' ? '' : 'remove')}>Remove</button></>}</td>
    </tr>
    {mode && <tr><td colSpan={6} className="bg-gray-50 p-3">
      <div className="flex flex-wrap items-end gap-2 text-sm">
        {mode === 'fix' && <label className="grid gap-1">Kg<input className={input + ' w-24'} value={amount} onChange={e => setAmount(e.target.value)} /></label>}
        <label className="grid flex-1 gap-1">Reason (kept in the audit log)<input className={input} value={reason} onChange={e => setReason(e.target.value)} /></label>
        <button className={mode === 'remove' ? 'rounded bg-red-600 px-3 py-2 text-sm text-white disabled:opacity-50' : button}
          disabled={!reason.trim() || fix.isPending || remove.isPending}
          onClick={() => mode === 'fix' ? fix.mutate() : remove.mutate()}>{mode === 'fix' ? 'Save correction' : 'Remove weighing'}</button>
      </div>
      {(fix.error || remove.error) && <p className="mt-2 text-sm text-red-700">{message(fix.error || remove.error)}</p>}
    </td></tr>}
  </>
}

function Seasons({ settings, canManage, canPay }: { settings: CoffeeSettings; canManage: boolean; canPay: boolean }) {
  const cache = useQueryClient()
  const seasons = useQuery({ queryKey: ['coffee', 'seasons'], queryFn: coffee.seasons })
  const [name, setName] = useState('')
  const [starts, setStarts] = useState(today())
  const open = useMutation({ mutationFn: () => coffee.openSeason(name, starts), onSuccess: () => { setName(''); cache.invalidateQueries({ queryKey: ['coffee'] }) } })
  const hasOpen = (seasons.data ?? []).some(s => s.status === 'OPEN')
  return <section className="grid gap-4">
    <RedWarning>{settings.warnings.rate}</RedWarning>
    {canManage && !hasOpen && <div className="flex flex-wrap items-end gap-2 rounded border bg-white p-4 text-sm">
      <label className="grid gap-1">New season<input className={input} value={name} onChange={e => setName(e.target.value)} placeholder="2026/27" /></label>
      <label className="grid gap-1">Starts<input type="date" className={input} value={starts} max={today()} onChange={e => setStarts(e.target.value)} /></label>
      <button className={button} disabled={name.trim().length < 2 || open.isPending} onClick={() => open.mutate()}>Open season</button>
      {open.error && <p className="w-full text-red-700">{message(open.error)}</p>}
    </div>}
    {(seasons.data ?? []).map(s => <SeasonCard key={s.id} season={s} settings={settings} canManage={canManage} canPay={canPay} />)}
    {seasons.data?.length === 0 && <p className="text-sm text-ink-muted">No seasons yet.</p>}
  </section>
}

function SeasonCard({ season: s, settings, canManage, canPay }: { season: CoffeeSeason; settings: CoffeeSettings; canManage: boolean; canPay: boolean }) {
  const cache = useQueryClient()
  const refresh = () => cache.invalidateQueries({ queryKey: ['coffee'] })
  const [confirmClose, setConfirmClose] = useState(false)
  const close = useMutation({ mutationFn: () => coffee.closeSeason(s.id), onSuccess: () => { setConfirmClose(false); refresh() } })
  const rounds = useQuery({ queryKey: ['coffee', 'rounds', s.id], queryFn: () => coffee.rounds(s.id), enabled: s.status === 'CLOSED' })
  return <div className="grid gap-3 rounded border bg-white p-4 text-sm">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p><b>{s.name}</b> · {s.status_label} · from {s.starts_on}{s.closed_on && ' to ' + s.closed_on} · {kg(s.kg)} from {s.farmers} farmers</p>
      {canManage && s.status === 'OPEN' && (confirmClose
        ? <span className="flex items-center gap-2">No more cherry can be weighed. <button className="rounded bg-red-600 px-3 py-2 text-white disabled:opacity-50" disabled={close.isPending} onClick={() => close.mutate()}>Close season</button><button className={quiet} onClick={() => setConfirmClose(false)}>Keep open</button></span>
        : <button className={quiet} onClick={() => setConfirmClose(true)}>Close season</button>)}
    </div>
    {close.error && <p className="text-red-700">{message(close.error)}</p>}
    <p className="text-ink-muted">{Object.entries(s.by_grade).map(([g, v]) => g + ': ' + kg(v.kg)).join(' · ')}</p>
    {s.status === 'CLOSED' && <>
      <p>Paid to farmers {kes(s.paid_to_farmers)}{s.sale_proceeds && <> of {kes(s.sale_proceeds)} sold ({s.farmer_share_percent}%)</>}{s.costs && <>, costs {kes(s.costs)}</>}.</p>
      {canPay && <Sales season={s} warning={settings.warnings.costs} />}
      <table className="w-full">
        <thead><tr className="text-left"><th className="p-1">Grade</th><th className="p-1">Round</th><th className="p-1">Rate / kg</th><th className="p-1">Kg</th><th className="p-1">Total</th><th className="p-1">Status</th></tr></thead>
        <tbody>{(rounds.data?.rounds ?? []).map(r => <tr key={r.id} className="border-t">
          <td className="p-1">{r.grade}</td><td className="p-1">{r.number}{r.is_final && ' (final)'}</td><td className="p-1">{kes(r.rate_per_kg)}</td>
          <td className="p-1">{kg(r.total_kg)}</td><td className="p-1">{kes(r.total_value)}</td><td className="p-1">{r.status_label}{r.failure_reason && ' · ' + r.failure_reason}</td></tr>)}</tbody>
      </table>
      {canPay && <AskRound season={s} grades={Object.keys(s.by_grade)} shareWarning={settings.warnings.share} onDone={refresh} />}
    </>}
  </div>
}

function Sales({ season: s, warning }: { season: CoffeeSeason; warning: string }) {
  const cache = useQueryClient()
  const [proceeds, setProceeds] = useState(s.sale_proceeds ?? '')
  const [costs, setCosts] = useState(s.costs ?? '')
  const [reason, setReason] = useState('')
  const save = useMutation({ mutationFn: () => coffee.recordSales(s.id, { sale_proceeds: proceeds, costs, reason }), onSuccess: () => { setReason(''); cache.invalidateQueries({ queryKey: ['coffee'] }) } })
  return <details className="rounded border p-3">
    <summary className="cursor-pointer">What the season sold for</summary>
    <div className="mt-2 grid gap-2">
      <RedWarning>{warning}</RedWarning>
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1">Sale proceeds ({currencyCode()})<input className={input + ' w-36'} inputMode="decimal" value={proceeds} onChange={e => setProceeds(e.target.value)} /></label>
        <label className="grid gap-1">Costs taken off ({currencyCode()})<input className={input + ' w-36'} inputMode="decimal" value={costs} onChange={e => setCosts(e.target.value)} /></label>
        <label className="grid flex-1 gap-1">Source or reason<input className={input} value={reason} onChange={e => setReason(e.target.value)} placeholder="Marketing agent's statement of 12 March" /></label>
        <button className={button} disabled={!proceeds || !reason.trim() || save.isPending} onClick={() => save.mutate()}>Save</button>
      </div>
      {save.error && <p className="text-red-700">{message(save.error)}</p>}
    </div>
  </details>
}

function AskRound({ season: s, grades, shareWarning, onDone }: { season: CoffeeSeason; grades: string[]; shareWarning: string; onDone: () => void }) {
  const [grade, setGrade] = useState(grades[0] ?? '')
  const [rate, setRate] = useState('')
  const [isFinal, setIsFinal] = useState(false)
  const [reason, setReason] = useState('')
  const [preview, setPreview] = useState<RoundPreview | null>(null)
  const [asking, setAsking] = useState(false)
  const [codeError, setCodeError] = useState<string | null>(null)
  const check = useMutation({ mutationFn: () => coffee.preview(s.id, { grade, rate_per_kg: rate, is_final: isFinal }), onSuccess: setPreview })
  const send = useMutation({
    mutationFn: (code?: string) => coffee.askRound(s.id, { grade, rate_per_kg: rate, is_final: isFinal, reason }, code),
    onSuccess: () => { setAsking(false); setCodeError(null); setPreview(null); setRate(''); setReason(''); onDone() },
    onError: (e, code) => { if (needsCode(e)) { setAsking(true); setCodeError(code ? 'That code did not work. Try again.' : null) } },
  })
  const reset = () => { setPreview(null); send.reset() }
  return <div className="grid gap-2 rounded border border-violet-200 p-3">
    <h3 className="font-medium">Pay a round</h3>
    <RedWarning>{shareWarning}</RedWarning>
    <div className="flex flex-wrap items-end gap-2">
      <label className="grid gap-1">Grade<select className={input} value={grade} onChange={e => { setGrade(e.target.value); reset() }}>{grades.map(g => <option key={g}>{g}</option>)}</select></label>
      <label className="grid gap-1">Rate per kg ({currencyCode()})<input className={input + ' w-28'} inputMode="decimal" value={rate} onChange={e => { setRate(e.target.value); reset() }} /></label>
      <label className="flex items-center gap-2 pb-2"><input type="checkbox" checked={isFinal} onChange={e => { setIsFinal(e.target.checked); reset() }} /> Final payment for this grade</label>
      <button className={quiet} disabled={!rate || check.isPending} onClick={() => check.mutate()}>Check</button>
    </div>
    {check.error && <p className="text-red-700">{message(check.error)}</p>}
    {preview && <div className="grid gap-1 rounded bg-gray-50 p-2">
      <p>Round {preview.next_round}: {preview.farmers} farmers, {kg(preview.total_kg)}, {kes(preview.total_value)}. Paid this season after it: {kes(preview.paid_after)}{preview.farmer_share_after && ' (' + preview.farmer_share_after + '% of sales)'}.</p>
      {preview.problems.map(p => <p key={p.error_code} className="text-red-700">{p.detail}</p>)}
      {preview.problems.length === 0 && <div className="flex flex-wrap items-end gap-2">
        <label className="grid flex-1 gap-1">Reason<input className={input} value={reason} onChange={e => setReason(e.target.value)} placeholder="Board resolution of …" /></label>
        <button className={button} disabled={!reason.trim() || send.isPending} onClick={() => send.mutate(undefined)}>Send for approval</button>
      </div>}
    </div>}
    {send.error && !needsCode(send.error) && <p className="text-red-700">{message(send.error)}</p>}
    {send.isSuccess && <p className="text-green-700">Sent for approval. Once approved, run the agriculture pay run to pay it.</p>}
    <StepUpModal isOpen={asking} title="Confirm the pay round" description="Enter your verification code to send this pay round for approval."
      error={codeError} onClose={() => setAsking(false)} onSubmitCode={code => send.mutate(code)} />
  </div>
}

function Settings({ data, canChange }: { data: CoffeeSettings; canChange: boolean }) {
  const cache = useQueryClient()
  const s = data.settings!
  const [grades, setGrades] = useState(s.grades.join(', '))
  const [share, setShare] = useState(s.min_farmer_share_percent ?? '')
  const [late, setLate] = useState(s.late_entry_days)
  const [buyer, setBuyer] = useState(s.buyer.id)
  const save = useMutation({
    mutationFn: () => coffee.changeSettings({
      buyer_id: buyer, late_entry_days: late, min_farmer_share_percent: share.trim() || null,
      grades: grades.split(',').map(g => g.trim()).filter(Boolean),
    }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['coffee'] }),
  })
  return <section className="grid gap-4">
    <div className="grid gap-3 rounded border bg-white p-4 text-sm">
      <h2 className="font-medium">How coffee runs here</h2>
      <p className="text-ink-muted">Other admins are told when these change.</p>
      <label className="grid gap-1">Society or marketing agent
        <select className={input} disabled={!canChange} value={buyer} onChange={e => setBuyer(e.target.value)}>{data.buyers.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
      <label className="grid gap-1">Grades<input className={input} disabled={!canChange} value={grades} onChange={e => setGrades(e.target.value)} />
        <span className="text-xs text-ink-muted">Separate with commas, for example CHERRY, MBUNI.</span></label>
      <RedWarning>{data.warnings.share}</RedWarning>
      <label className="grid gap-1">Least share of sales paid to farmers (%), checked on the final round
        <input className={input + ' w-28'} disabled={!canChange} inputMode="decimal" value={share} onChange={e => setShare(e.target.value)} placeholder="Not set" /></label>
      <label className="grid gap-1">Days back a clerk may still weigh cherry
        <input type="number" min={0} max={62} className={input + ' w-28'} disabled={!canChange} value={late} onChange={e => setLate(Number(e.target.value))} /></label>
      {save.error && <p className="text-red-700">{message(save.error)}</p>}
      {save.isSuccess && <p className="text-green-700">Saved.</p>}
      {canChange && <div><button className={button} disabled={save.isPending} onClick={() => save.mutate()}>Save settings</button></div>}
    </div>
    <Factories canChange={canChange} />
  </section>
}

function Factories({ canChange }: { canChange: boolean }) {
  const cache = useQueryClient()
  const factories = useQuery({ queryKey: ['coffee', 'factories'], queryFn: coffee.factories })
  const [name, setName] = useState('')
  const [location, setLocation] = useState('')
  const refresh = () => cache.invalidateQueries({ queryKey: ['coffee'] })
  const add = useMutation({ mutationFn: () => coffee.addFactory({ name, location }), onSuccess: () => { setName(''); setLocation(''); refresh() } })
  const toggle = useMutation({ mutationFn: (f: { id: string; is_active: boolean }) => coffee.changeFactory(f.id, { is_active: !f.is_active }), onSuccess: refresh })
  return <div className="grid gap-3 rounded border bg-white p-4">
    <h2 className="font-medium">Factories</h2>
    <ul className="grid gap-1 text-sm">{(factories.data ?? []).map(f => <li key={f.id} className="flex items-center gap-2">
      <span className={f.is_active ? '' : 'text-ink-muted line-through'}>{f.name}</span>{f.location && <span className="text-ink-muted">· {f.location}</span>}
      {canChange && <button className="text-violet-700 underline" onClick={() => toggle.mutate(f)}>{f.is_active ? 'Stop using' : 'Use again'}</button>}
    </li>)}</ul>
    {canChange && <div className="flex flex-wrap items-end gap-2 text-sm">
      <label className="grid gap-1">Name<input className={input} value={name} onChange={e => setName(e.target.value)} /></label>
      <label className="grid gap-1">Where<input className={input} value={location} onChange={e => setLocation(e.target.value)} /></label>
      <button className={button} disabled={name.trim().length < 2 || add.isPending} onClick={() => add.mutate()}>Add factory</button>
    </div>}
    {(add.error || toggle.error) && <p className="text-sm text-red-700">{message(add.error || toggle.error)}</p>}
  </div>
}
