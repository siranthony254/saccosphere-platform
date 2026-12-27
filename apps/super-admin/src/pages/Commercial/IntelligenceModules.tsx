import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { api, intelligence, type IntelligenceModule, type ModuleRequest, type SuperSaccoModules } from '@saccosphere/api-client'
import { availableApis } from '@saccosphere/schemas'
import { RedWarning } from '@saccosphere/ui'
import { useAllSaccos } from '../../hooks/usePlatformData'

const input = 'rounded border p-2 text-sm'
const button = 'rounded bg-blue-600 px-3 py-2 text-sm text-white disabled:opacity-50'
const quiet = 'rounded border px-3 py-2 text-sm disabled:opacity-50'
const kes = (v: string | null) => v == null ? 'No price set' : 'KES ' + Number(v).toLocaleString('en-KE', { minimumFractionDigits: 2 }) + ' a month'
const today = () => new Date().toLocaleDateString('en-CA')
const KEY = ['intelligence', 'catalogue']

/** F-37: the Intelligence add-ons - prices, and switching a module on or off for one SACCO. */
export function IntelligenceModules() {
  const data = useQuery({ queryKey: KEY, queryFn: intelligence.catalogue, retry: false })
  return <section className="grid gap-5 p-6">
    <header className="grid gap-1">
      <h1 className="text-lg font-semibold">Intelligence and the AI assistant</h1>
      <p className="text-sm text-gray-600">Paid add-ons for SACCOs; members never pay. Both are closed to SACCOs until you open them below.
        When a SACCO turns one on, its first invoice goes out at once; the add-on starts when you confirm that payment here or in Billing.
        After that it is on the SACCO's monthly invoice.</p>
    </header>
    {availableApis.addOnOffers && <Offers />}
    {data.isLoading && <p className="text-sm">Loading…</p>}
    {data.error && <p role="alert" className="text-sm text-red-700">{(data.error as Error).message}</p>}
    {data.data && <>
      <RedWarning>{data.data.price_warning}</RedWarning>
      {!data.data.network_legal_signed_off && <RedWarning>{data.data.network_warning}</RedWarning>}
      <Requests />
      <div className="overflow-x-auto rounded border bg-white"><table className="w-full text-sm">
        <thead><tr className="border-b text-left text-xs text-gray-500"><th className="p-2">Module</th><th className="p-2">Price now</th>
          <th className="p-2">SACCOs with it</th><th className="p-2">Waiting requests</th><th className="p-2">Price history</th></tr></thead>
        <tbody>{data.data.modules.map(m => <tr key={m.code} className="border-t align-top">
          <td className="p-2"><div className="font-medium">{m.label}</div><div className="text-xs text-gray-500">{m.description}</div></td>
          <td className="p-2">{m.price.bands.length > 0 ? <div className="grid gap-0.5 text-xs">
              {m.price.bands.map(b => <div key={b.slot}>{b.max_members === null ? 'Larger' : `Up to ${b.max_members.toLocaleString('en-KE')} members`}: {kes(b.monthly_fee)}
                {b.is_placeholder && <span className="ml-1 font-semibold text-red-700">placeholder</span>}</div>)}
              <Link className="underline" to="/prices">Change on Prices &amp; services</Link></div>
            : kes(m.price.monthly_fee)}
            {m.price.bands.length === 0 && m.price.is_placeholder && <div className="text-xs font-semibold text-red-700">Placeholder</div>}
            {m.pending_price_change && <div className="text-xs text-amber-800">Waiting for approval: {kes(m.pending_price_change.values.monthly_fee as string | null)} from {m.pending_price_change.effective_from}</div>}</td>
          <td className="p-2">{m.saccos_holding}</td>
          <td className="p-2">{m.open_requests}</td>
          <td className="p-2 text-xs">{m.price_history.map(p => <div key={p.effective_from}>From {p.effective_from}: {kes(p.monthly_fee)}{p.is_placeholder ? ' (placeholder)' : ''}</div>)}</td>
        </tr>)}</tbody>
      </table></div>
      <SetPrice />
      <SaccoModules />
    </>}
  </section>
}

function SetPrice() {
  const cache = useQueryClient()
  const [module, setModule] = useState<IntelligenceModule>('PORTFOLIO')
  const [fee, setFee] = useState('')
  const [from, setFrom] = useState(today())
  const [placeholder, setPlaceholder] = useState(true)
  const [note, setNote] = useState('')
  const [reason, setReason] = useState('')
  const save = useMutation({
    mutationFn: () => intelligence.setPrice({ module, monthly_fee: fee, effective_from: from, is_placeholder: placeholder, note, reason }),
    onSuccess: () => { setFee(''); setNote(''); setReason(''); cache.invalidateQueries({ queryKey: KEY }); cache.invalidateQueries({ queryKey: ['prices'] }) },
  })
  return <section className="grid gap-2 rounded border bg-white p-4">
    <h2 className="font-semibold">Set a price</h2>
    <p className="text-sm text-gray-600">A price starts on a date and stays until the next one. Leave the amount empty for "not agreed yet". SACCOs with an agreed price of their own keep it.
      A second super admin approves it in <Link className="underline" to="/approvals">Maker-Checker &amp; Grants</Link>; a rise needs notice. All prices are also on <Link className="underline" to="/prices">Prices &amp; services</Link>.</p>
    <div className="flex flex-wrap items-center gap-2">
      <select className={input} value={module} onChange={e => setModule(e.target.value as IntelligenceModule)}>
        {(['PORTFOLIO', 'RISK', 'TREASURY', 'MEMBER', 'INSTITUTIONAL', 'NETWORK', 'ADMIN_AI'] as IntelligenceModule[]).map(m =>
          <option key={m} value={m}>{m[0] + m.slice(1).toLowerCase()}</option>)}
      </select>
      <input className={input} inputMode="decimal" placeholder="KES a month" value={fee} onChange={e => setFee(e.target.value)} />
      <input className={input} type="date" value={from} min={today()} onChange={e => setFrom(e.target.value)} />
      <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={placeholder} onChange={e => setPlaceholder(e.target.checked)} />Still a placeholder</label>
      <input className={`${input} flex-1`} placeholder="Note (optional)" value={note} onChange={e => setNote(e.target.value)} />
      <input className={`${input} flex-1`} placeholder="Reason (required)" value={reason} onChange={e => setReason(e.target.value)} />
      <button className={button} disabled={!reason.trim() || save.isPending} onClick={() => save.mutate()}>Send for approval</button>
    </div>
    {save.isSuccess && <p className="text-sm text-emerald-700">Sent. It takes effect once a second super admin approves it.</p>}
    {save.isError && <p role="alert" className="text-sm text-red-700">{(save.error as Error).message}</p>}
  </section>
}

function SaccoModules() {
  const saccos = useAllSaccos()
  const [sacco, setSacco] = useState('')
  const data = useQuery({ queryKey: ['intelligence', 'sacco', sacco], queryFn: () => intelligence.saccoModules(sacco), enabled: !!sacco, retry: false })
  return <section className="grid gap-3 rounded border bg-white p-4">
    <h2 className="font-semibold">A SACCO's modules</h2>
    <select className={input} value={sacco} onChange={e => setSacco(e.target.value)}>
      <option value="">Choose a SACCO…</option>
      {(saccos.data?.results ?? []).map((s: { id: string; name: string }) => <option key={s.id} value={s.id}>{s.name}</option>)}
    </select>
    {data.error && <p role="alert" className="text-sm text-red-700">{(data.error as Error).message}</p>}
    {data.data && <ModuleSwitches sacco={sacco} data={data.data} />}
  </section>
}

function ModuleSwitches({ sacco, data }: { sacco: string; data: SuperSaccoModules }) {
  const cache = useQueryClient()
  const [open, setOpen] = useState<IntelligenceModule | null>(null)
  const [reference, setReference] = useState('')
  const [price, setPrice] = useState('')
  const [reason, setReason] = useState('')
  const change = useMutation({
    mutationFn: (body: { module: IntelligenceModule; action: 'ON' | 'OFF' }) => intelligence.switchModule(sacco, body.action === 'ON'
      ? { ...body, terms_reference: reference, monthly_fee_override: price } : { ...body, reason }),
    onSuccess: next => {
      cache.setQueryData(['intelligence', 'sacco', sacco], next)
      cache.invalidateQueries({ queryKey: KEY })
      setOpen(null); setReference(''); setPrice(''); setReason('')
    },
  })
  return <div className="grid gap-2">
    {data.modules.map(m => <div key={m.code} className="grid gap-2 rounded border p-3">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="font-medium">{m.label}</span>
        <span className={'rounded-full px-2 py-0.5 text-xs ' + (m.held ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600')}>{m.held ? 'On' : 'Off'}</span>
        {m.held && <span className="text-xs text-gray-500">Since {m.since?.slice(0, 10)} · {m.terms_reference} · {kes(m.monthly_fee)}{m.monthly_fee_override ? ' (agreed for this SACCO)' : ''}</span>}
        {!m.held && <span className="text-xs text-gray-500">Catalogue price: {kes(m.monthly_fee)}</span>}
        {m.price_is_placeholder && <span className="text-xs font-semibold text-red-700">Placeholder price</span>}
        <button className={`${quiet} ml-auto`} disabled={m.blocked && !m.held} onClick={() => setOpen(open === m.code ? null : m.code)}>
          {m.blocked && !m.held ? 'Blocked: legal sign-off' : m.held ? 'Switch off' : 'Switch on'}</button>
      </div>
      {open === m.code && (m.held ? <div className="flex flex-wrap gap-2">
        <input className={`${input} flex-1`} placeholder="Why it is being switched off" value={reason} onChange={e => setReason(e.target.value)} />
        <button className={button} disabled={!reason.trim() || change.isPending} onClick={() => change.mutate({ module: m.code, action: 'OFF' })}>Switch off</button>
      </div> : <div className="flex flex-wrap gap-2">
        <input className={`${input} flex-1`} placeholder="Agreement or order form where the SACCO accepted the price" value={reference} onChange={e => setReference(e.target.value)} />
        <input className={input} inputMode="decimal" placeholder="Agreed KES a month (optional)" value={price} onChange={e => setPrice(e.target.value)} />
        <button className={button} disabled={!reference.trim() || change.isPending} onClick={() => change.mutate({ module: m.code, action: 'ON' })}>Switch on</button>
      </div>)}
    </div>)}
    {change.isError && <p role="alert" className="text-sm text-red-700">{(change.error as Error).message}</p>}
    {data.history.length > 0 && <div className="text-xs text-gray-600"><div className="font-semibold">Earlier</div>
      {data.history.map(h => <div key={h.module + h.started_at}>{h.module}: {h.started_at.slice(0, 10)} to {h.ended_at.slice(0, 10)}, {h.end_reason}</div>)}</div>}
  </div>
}

/** F-41: open or close each add-on to SACCOs. Closing never takes it from a SACCO that has it. */
function Offers() {
  const cache = useQueryClient()
  const list = useQuery({ queryKey: ['intelligence', 'offers'], queryFn: intelligence.offers, retry: false })
  const [note, setNote] = useState('')
  const change = useMutation({
    mutationFn: (body: { code: 'INTELLIGENCE' | 'ADMIN_AI'; open: boolean }) => intelligence.setOffer(body.code, body.open, note),
    onSuccess: () => { setNote(''); cache.invalidateQueries({ queryKey: ['intelligence'] }) },
  })
  return <section className="grid gap-2 rounded border bg-white p-4">
    <h2 className="font-semibold">Offered to SACCOs</h2>
    <p className="text-sm text-gray-600">While an add-on is open, SACCOs see it in Settings, Add-ons, and those without Intelligence see a preview
      of what it would show them, with a reminder now and then.</p>
    {list.error && <p role="alert" className="text-sm text-red-700">{(list.error as Error).message}</p>}
    {list.data?.results.map(row => <div key={row.code} className="flex flex-wrap items-center gap-3 rounded border p-3 text-sm">
      <span className="font-medium">{row.label}</span>
      <span className={'rounded-full px-2 py-0.5 text-xs ' + (row.is_open ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600')}>
        {row.is_open ? 'Open to SACCOs' : 'Closed'}</span>
      {row.changed_at && <span className="text-xs text-gray-500">Changed {row.changed_at.slice(0, 10)}{row.note && ` · ${row.note}`}</span>}
      <button className={`${row.is_open ? quiet : button} ml-auto`} disabled={change.isPending}
        onClick={() => change.mutate({ code: row.code, open: !row.is_open })}>{row.is_open ? 'Close' : 'Open'}</button>
    </div>)}
    <input className={input} placeholder="Note (optional), e.g. why it is opened or closed" value={note} onChange={e => setNote(e.target.value)} />
    {change.isError && <p role="alert" className="text-sm text-red-700">{(change.error as Error).message}</p>}
  </section>
}

type RequestFilter = 'PENDING' | 'PAYMENT' | undefined

function Requests() {
  const cache = useQueryClient()
  const [status, setStatus] = useState<RequestFilter>('PENDING')
  const list = useQuery({ queryKey: ['intelligence', 'requests', status], queryFn: () => intelligence.superRequests(status), retry: false })
  const done = () => { cache.invalidateQueries({ queryKey: ['intelligence'] }) }
  return <section className="grid gap-2 rounded border bg-white p-4">
    <div className="flex flex-wrap items-center gap-2">
      <h2 className="font-semibold">Requests from SACCOs</h2>
      {list.data && list.data.pending > 0 && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900">{list.data.pending} waiting</span>}
      {list.data && list.data.awaiting_payment > 0 && <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs text-blue-900">{list.data.awaiting_payment} awaiting payment</span>}
      <select className={`${input} ml-auto`} value={status ?? ''} onChange={e => setStatus((e.target.value || undefined) as RequestFilter)}>
        <option value="PENDING">Waiting for you</option><option value="PAYMENT">Awaiting payment</option><option value="">All recent</option>
      </select>
    </div>
    {list.error && <p role="alert" className="text-sm text-red-700">{(list.error as Error).message}</p>}
    {list.data?.results.length === 0 && <p className="text-sm text-gray-600">No requests{status ? ' waiting' : ''}.</p>}
    {list.data?.results.map(r => <RequestRow key={r.id} row={r} onDone={done} />)}
  </section>
}

function RequestRow({ row, onDone }: { row: ModuleRequest; onDone: () => void }) {
  const [note, setNote] = useState('')
  const [price, setPrice] = useState('')
  const decide = useMutation({
    mutationFn: (approve: boolean) => intelligence.decideRequest(row.id, { approve, note, agreed_monthly_fee: approve ? price : '' }),
    onSuccess: onDone,
  })
  const open = row.status === 'PENDING'
  const [method, setMethod] = useState<'mpesa' | 'bank'>('mpesa')
  const [reference, setReference] = useState(row.payment_reference_given)
  const confirm = useMutation({
    mutationFn: () => api.superAdmin.markInvoicePaid(row.invoice!.id, { amount: Number(row.invoice!.total_amount), payment_ref: reference, payment_method: method }),
    onSuccess: onDone,
  })
  return <div className="grid gap-2 rounded border p-3 text-sm">
    <div className="flex flex-wrap items-center gap-2">
      <strong>{row.sacco.name}</strong><span>asks to {row.action === 'ON' ? 'start using' : 'stop using'} <strong>{row.label}</strong></span>
      <span className="text-xs text-gray-500">{row.requested_at.slice(0, 10)} · {row.requested_by ?? 'an admin'}</span>
      <span className="ml-auto rounded-full bg-gray-100 px-2 py-0.5 text-xs">{row.status_label}</span>
    </div>
    {row.action === 'ON' && <p>Price shown and accepted: {kes(row.price_shown)}{row.price_was_placeholder && <span className="ml-1 text-xs font-semibold text-red-700">placeholder</span>}</p>}
    {row.note && <p className="text-gray-700">Their note: {row.note}</p>}
    {!open && row.decision_note && <p className="text-gray-700">Answer: {row.decision_note}</p>}
    {open && <div className="flex flex-wrap gap-2">
      {row.action === 'ON' && <input className={input} inputMode="decimal" placeholder="Agreed KES a month (optional)" value={price} onChange={e => setPrice(e.target.value)} />}
      <input className={`${input} flex-1`} placeholder="Message to the SACCO (required to decline)" value={note} onChange={e => setNote(e.target.value)} />
      <button className={button} disabled={decide.isPending} onClick={() => decide.mutate(true)}>
        {row.action === 'ON' ? 'Approve and send the first invoice' : 'Approve'}</button>
      <button className={quiet} disabled={decide.isPending || !note.trim()} onClick={() => decide.mutate(false)}>Decline</button>
    </div>}
    {row.status === 'PAYMENT' && row.invoice && <div className="grid gap-2 rounded border border-blue-100 bg-blue-50 p-3">
      <p>First invoice <strong>{row.invoice.number}</strong>: KES {Number(row.invoice.total_amount).toLocaleString('en-KE', { minimumFractionDigits: 2 })},
        due {row.invoice.due_date}. {row.payment_reference_given ? `The SACCO says it paid: ${row.payment_reference_given}.` : 'The SACCO has not said it paid yet.'}</p>
      <p className="text-xs text-gray-600">Confirm only once the money is in SaccoSphere's account. The add-on starts at once.</p>
      <div className="flex flex-wrap gap-2">
        <select className={input} value={method} onChange={e => setMethod(e.target.value as 'mpesa' | 'bank')}>
          <option value="mpesa">M-Pesa</option><option value="bank">Bank transfer</option></select>
        <input className={`${input} flex-1`} placeholder="Payment reference" value={reference} onChange={e => setReference(e.target.value)} />
        <button className={button} disabled={!reference.trim() || confirm.isPending} onClick={() => confirm.mutate()}>Confirm payment received</button>
        <input className={`${input} flex-1`} placeholder="Message to the SACCO (required to decline)" value={note} onChange={e => setNote(e.target.value)} />
        <button className={quiet} disabled={decide.isPending || !note.trim()} onClick={() => decide.mutate(false)}>Decline and cancel the invoice</button>
      </div>
      {confirm.isError && <p role="alert" className="text-sm text-red-700">{(confirm.error as Error).message}</p>}
    </div>}
    {open && row.action === 'ON' && row.price_shown === null && <p className="text-xs text-red-700">No price is set for this module. Enter the agreed price, or it will be flagged for a manual invoice each month.</p>}
    {decide.isError && <p role="alert" className="text-sm text-red-700">{(decide.error as Error).message}</p>}
  </div>
}
