import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { intelligence, type IntelligenceModuleRow } from '@saccosphere/api-client'
import { RedWarning } from '@saccosphere/ui'
import { formatMoney } from '@saccosphere/config'
import { errorMessage } from '../../hooks/apiErrors'
import { usePermission } from '../../hooks/useCapabilities'

const button = 'rounded bg-violet-600 px-3 py-2 text-sm text-white disabled:opacity-50'
const quiet = 'rounded border px-3 py-2 text-sm disabled:opacity-50'

// What a SACCO can buy: the three Intelligence packs and the staff AI assistant.
const SOLD = ['INSIGHT', 'FORESIGHT', 'FULL', 'ADMIN_AI']
const MODULE_NAMES: Record<string, string> = {
  PORTFOLIO: 'Portfolio', MEMBER: 'Members', INSTITUTIONAL: 'Board measures', RISK: 'Loan risk', TREASURY: 'Cash forecast',
}

const fee = (value: string | null) => value === null ? 'price not set yet' : `${formatMoney(value)} a month`

/** Settings, Add-ons (F-41): turn an add-on on; it starts once the first invoice is paid. */
export function AddOnsPage() {
  return <section className="grid gap-5 p-6">
    <header className="grid gap-1">
      <Link to="/settings" className="text-xs text-ink-muted">← Settings</Link>
      <h1 className="text-lg font-semibold">Add-ons</h1>
    </header>
    <AddOnsCard />
  </section>
}

export function AddOnsCard() {
  const data = useQuery({ queryKey: ['intelligence', 'modules'], queryFn: intelligence.modules, retry: false })
  const rows = (data.data?.modules ?? []).filter(row => SOLD.includes(row.code) && (row.offered || row.held || row.open_request))
  return <div id="add-ons" className="bg-white border border-[#e5ede9] rounded-[10px] p-5 mt-5 grid gap-4">
    <div>
      <div className="font-semibold text-sm text-ink">Add-ons</div>
      <p className="text-xs text-ink-muted mt-1">Paid extras for your SACCO. Members never pay for these. An add-on starts once
        SaccoSphere confirms your first payment; after that it is on your monthly invoice.</p>
    </div>
    {data.isLoading && <p className="text-sm">Loading…</p>}
    {data.error && <p role="alert" className="text-sm text-red-700">{errorMessage(data.error)}</p>}
    {data.data && rows.some(r => !r.held && r.price.is_placeholder) && <RedWarning>{data.data.price_warning}</RedWarning>}
    {data.data && rows.length === 0 && <p className="text-sm text-ink-muted">No add-ons are offered yet.</p>}
    <div className="grid gap-3 md:grid-cols-2">
      {rows.map(row => <AddOn key={row.code} row={row} />)}
    </div>
  </div>
}

function AddOn({ row }: { row: IntelligenceModuleRow }) {
  const cache = useQueryClient()
  const allowed = usePermission('INTELLIGENCE_MODULE_REQUEST')
  const [open, setOpen] = useState(false)
  const [accept, setAccept] = useState(false)
  const [reference, setReference] = useState('')
  const done = () => { setOpen(false); setAccept(false); setReference(''); cache.invalidateQueries({ queryKey: ['intelligence'] }) }
  const turnOn = useMutation({ mutationFn: () => intelligence.ask({ module: row.code, action: 'ON', accept_price: accept }), onSuccess: done })
  const turnOff = useMutation({ mutationFn: () => intelligence.ask({ module: row.code, action: 'OFF' }), onSuccess: done })
  const withdraw = useMutation({ mutationFn: (id: string) => intelligence.withdrawRequest(id), onSuccess: done })
  const paid = useMutation({ mutationFn: (id: string) => intelligence.paymentSent(id, reference), onSuccess: done })
  const ask = row.open_request
  const error = turnOn.error ?? turnOff.error ?? withdraw.error ?? paid.error

  return <article className="rounded-lg border p-4 grid gap-2 text-sm">
    <div className="flex items-start justify-between gap-3">
      <h3 className="font-semibold">{row.label}</h3>
      <span className={'rounded-full px-2 py-0.5 text-xs ' + (row.held ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600')}>
        {row.held ? 'On' : ask?.status === 'PAYMENT' ? 'Waiting for payment' : ask ? 'Asked for' : 'Off'}
      </span>
    </div>
    <p className="text-ink-muted">{row.description}</p>
    {row.is_pack && <p className="text-xs text-ink-muted">Includes: {row.modules.map(m => MODULE_NAMES[m] ?? m).join(', ')}</p>}
    {row.covered_by && !row.held && <p className="text-xs text-emerald-700">You already have this through another pack.</p>}

    {ask?.status === 'PAYMENT' && ask.invoice && <div className="grid gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
      <p>{ask.payment_notice}</p>
      <p>Invoice <strong>{ask.invoice.number}</strong>: {formatMoney(ask.invoice.total_amount)}, due {ask.invoice.due_date}.
        It is in your SaccoSphere invoices.</p>
      {ask.payment_reference_given
        ? <p>You told us you paid (reference {ask.payment_reference_given}). SaccoSphere will confirm it.</p>
        : allowed && <div className="flex flex-wrap gap-2">
          <input className="rounded border p-2" placeholder="M-Pesa or bank reference" value={reference} onChange={e => setReference(e.target.value)} />
          <button className={quiet} disabled={!reference.trim() || paid.isPending} onClick={() => paid.mutate(ask.id)}>I have paid</button>
        </div>}
      {allowed && <button className={quiet + ' justify-self-start'} disabled={withdraw.isPending} onClick={() => withdraw.mutate(ask.id)}>
        Cancel and cancel the invoice</button>}
    </div>}

    {ask && ask.status === 'PENDING' && <div className="grid gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
      <p>You asked to {ask.action === 'ON' ? 'turn this on' : 'turn this off'} on {ask.requested_at.slice(0, 10)}.
        {ask.action === 'ON' ? ' SaccoSphere will confirm the price and send the first invoice.' : ' Waiting for SaccoSphere.'}</p>
      {allowed && <button className={quiet + ' justify-self-start'} disabled={withdraw.isPending} onClick={() => withdraw.mutate(ask.id)}>Withdraw</button>}
    </div>}

    {!ask && !row.held && !row.covered_by && <>
      <p>Price for your SACCO: <strong>{fee(row.price.monthly_fee)}</strong>
        {row.price.is_placeholder && <span className="ml-1 text-xs font-semibold text-red-700">to be confirmed</span>}</p>
      {row.price.by_member_count && <p className="text-xs text-ink-muted">Priced by the number of members.</p>}
      {allowed && !open && <button className={button + ' justify-self-start'} onClick={() => setOpen(true)}>Turn on</button>}
      {allowed && open && <div className="grid gap-2 rounded-lg border p-3">
        <p>{row.payment_notice}</p>
        {row.price.is_placeholder && <RedWarning>This price is not final. SaccoSphere will confirm it with you first.</RedWarning>}
        <label className="flex items-center gap-2"><input type="checkbox" checked={accept} onChange={e => setAccept(e.target.checked)} />
          We accept this price on behalf of the SACCO</label>
        <div className="flex gap-2">
          <button className={button} disabled={!accept || turnOn.isPending} onClick={() => turnOn.mutate()}>Turn on</button>
          <button className={quiet} onClick={() => setOpen(false)}>Cancel</button>
        </div>
      </div>}
    </>}

    {!ask && row.held && allowed && <button className={quiet + ' justify-self-start'} disabled={turnOff.isPending}
      onClick={() => turnOff.mutate()}>Ask to turn off</button>}
    {error && <p role="alert" className="text-red-700">{errorMessage(error)}</p>}
  </article>
}
