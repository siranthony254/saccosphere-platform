import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { INTELLIGENCE_MODULES, contracts, type CommercialOffer, type SaccoContract } from '@saccosphere/api-client'
import { RedWarning } from '@saccosphere/ui'
import { useAllSaccos } from '../../hooks/usePlatformData'

const input = 'rounded border p-2 text-sm'
const kes = (v: string | null) => v == null ? 'custom price' : 'KES ' + Number(v).toLocaleString('en-KE', { minimumFractionDigits: 2 })

function MakeOffer() {
  const cache = useQueryClient()
  const saccos = useAllSaccos()
  const [sacco, setSacco] = useState('')
  const [cycle, setCycle] = useState<'MONTHLY' | 'ANNUAL'>('MONTHLY')
  const [note, setNote] = useState('')
  const [modules, setModules] = useState<string[]>([])
  const make = useMutation({
    mutationFn: () => contracts.makeOffer(sacco, cycle, note, modules),
    onSuccess: () => { setNote(''); setModules([]); cache.invalidateQueries({ queryKey: ['commercial-offers'] }) },
  })
  return <section className="grid gap-2 rounded border bg-white p-4">
    <h2 className="font-semibold">Make an offer</h2>
    <p className="text-sm text-gray-600">The price comes from the SACCO's package today; the terms are the commercial terms in force. The SACCO's admins are notified and its officials accept online.</p>
    <div className="flex flex-wrap gap-2">
      <select className={input} value={sacco} onChange={e => setSacco(e.target.value)}>
        <option value="">Choose a SACCO…</option>
        {(saccos.data?.results ?? []).map((s: { id: string; name: string }) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <select className={input} value={cycle} onChange={e => setCycle(e.target.value as 'MONTHLY' | 'ANNUAL')}>
        <option value="MONTHLY">Billed monthly</option>
        <option value="ANNUAL">Billed yearly, up front</option>
      </select>
      <input className={`${input} flex-1`} placeholder="Note to the SACCO (optional)" value={note} onChange={e => setNote(e.target.value)} />
      <button className="rounded bg-blue-600 px-3 py-2 text-sm text-white disabled:opacity-50" disabled={!sacco || make.isPending} onClick={() => make.mutate()}>Send offer</button>
    </div>
    <fieldset className="flex flex-wrap gap-3 text-sm"><legend className="text-xs text-gray-600">Intelligence modules in this offer (priced today; switched on when accepted)</legend>
      {INTELLIGENCE_MODULES.filter(m => m !== 'NETWORK').map(m => <label key={m} className="flex items-center gap-1">
        <input type="checkbox" checked={modules.includes(m)} onChange={e => setModules(e.target.checked ? [...modules, m] : modules.filter(x => x !== m))} />
        {m[0] + m.slice(1).toLowerCase()}</label>)}
    </fieldset>
    {make.isError && <p className="text-sm text-red-700">{(make.error as Error).message}</p>}
  </section>
}

function OfferRow({ o }: { o: CommercialOffer }) {
  const cache = useQueryClient()
  const withdraw = useMutation({
    mutationFn: (reason: string) => contracts.withdrawOffer(o.id, reason),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['commercial-offers'] }),
  })
  const download = async () => {
    const { blob, filename } = await contracts.downloadResolution(o.id)
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url)
  }
  return <tr className="border-t align-top">
    <td className="p-2">{o.number}<div className="text-xs text-gray-500">{o.sacco_name}</div></td>
    <td className="p-2">{o.billing_cycle === 'ANNUAL' ? `${kes(o.yearly_price)} a year` : `${kes(o.monthly_fee)} a month`}<div className="text-xs text-gray-500">{o.tier_code}, {o.member_count} members</div>{o.intelligence_modules.length > 0 && <div className="text-xs text-gray-500">Plus {o.intelligence_modules.map(m => `${m.label} (${m.monthly_fee == null ? 'price to agree' : kes(m.monthly_fee) + ' a month'})`).join('; ')}</div>}</td>
    <td className="p-2">{o.status_label}{o.status === 'SENT' && <div className="text-xs">until {o.valid_until}</div>}</td>
    <td className="p-2">
      {o.acceptances.map(a => <div key={a.office}>{a.full_name} ({a.office_label}){a.code_confirmed ? ', code confirmed' : ''}</div>)}
      {o.still_needed.length > 0 && <div className="text-xs text-amber-800">Needs: {o.still_needed.join('; ')}</div>}
    </td>
    <td className="p-2">
      {o.has_board_resolution && <button className="text-blue-700 underline" onClick={download}>Resolution</button>}
      {o.status === 'SENT' && <button className="ml-2 text-red-700 underline" onClick={() => {
        const reason = window.prompt('Why is this offer withdrawn?')
        if (reason) withdraw.mutate(reason)
      }}>Withdraw</button>}
      {withdraw.isError && <div className="text-xs text-red-700">{(withdraw.error as Error).message}</div>}
    </td>
  </tr>
}

function ContractRow({ c }: { c: SaccoContract }) {
  const cache = useQueryClient()
  const done = () => cache.invalidateQueries({ queryKey: ['commercial-contracts'] })
  const act = useMutation({ mutationFn: (fn: () => Promise<unknown>) => fn(), onSuccess: done })
  const ask = (question: string, fn: (answer: string) => Promise<unknown>) => {
    const answer = window.prompt(question)
    if (answer) act.mutate(() => fn(answer))
  }
  return <tr className="border-t align-top">
    <td className="p-2">{c.sacco_name}<div className="text-xs text-gray-500">since {c.starts_on}, renewed {c.renewals}×</div></td>
    <td className="p-2">{c.term_start} to {c.term_end}</td>
    <td className="p-2">{c.billing_cycle === 'ANNUAL' ? 'Yearly' : 'Monthly'}{c.next_billing_cycle && <div className="text-xs">→ {c.next_billing_cycle === 'ANNUAL' ? 'yearly' : 'monthly'} next term</div>}</td>
    <td className="p-2">{c.status_label}
      {c.ends_on && <div className="text-xs">ends {c.ends_on}{c.notice_reason ? ` (${c.notice_reason})` : ''}</div>}
      {c.refund_due && Number(c.refund_due) > 0 && <div className="text-xs">Refund due {kes(c.refund_due)}{c.refund_paid_reference ? `, paid (${c.refund_paid_reference})` : ''}</div>}
      {c.status === 'ENDED' && <div className="text-xs">Export until {c.data_export_until}; delete by {c.data_deletion_due}{c.data_deleted_at ? ` (deleted ${c.data_deleted_at.slice(0, 10)})` : ''}</div>}
    </td>
    <td className="p-2 text-xs">
      <div className="flex flex-wrap gap-2">
        {c.status !== 'ENDED' && <button className="underline" onClick={() => act.mutate(() => contracts.setCycle(c.sacco_id, c.billing_cycle === 'ANNUAL' ? 'MONTHLY' : 'ANNUAL'))}>
          Bill {c.billing_cycle === 'ANNUAL' ? 'monthly' : 'yearly'} from next term</button>}
        {c.status === 'ACTIVE' && <>
          <button className="underline" onClick={() => ask('The SACCO does not renew. Reason (for example: letter of 3 Jan)', a => contracts.notice(c.sacco_id, 'NON_RENEWAL', a))}>Record: not renewing</button>
          <button className="underline" onClick={() => ask(`The SACCO leaves early (${c.exit_notice_days} days' notice). Reason`, a => contracts.notice(c.sacco_id, 'EXIT', a))}>Record: leaving early</button>
        </>}
        {c.status === 'ENDING' && <button className="underline" onClick={() => ask('Why is the notice cancelled?', a => contracts.cancelNotice(c.sacco_id, a))}>Cancel notice</button>}
        {c.refund_due && Number(c.refund_due) > 0 && !c.refund_paid_reference && <button className="underline" onClick={() => ask('Bank or M-Pesa reference of the refund', a => contracts.refundPaid(c.sacco_id, a))}>Refund paid</button>}
        {c.status === 'ENDED' && !c.data_deleted_at && <button className="text-red-700 underline" onClick={() => ask('Describe what was deleted and how (invoices are kept for KRA)', a => contracts.dataDeleted(c.sacco_id, a))}>Data deleted</button>}
      </div>
      {act.isError && <div className="text-red-700">{(act.error as Error).message}</div>}
    </td>
  </tr>
}

export function Contracts() {
  const offers = useQuery({ queryKey: ['commercial-offers'], queryFn: () => contracts.offers() })
  const list = useQuery({ queryKey: ['commercial-contracts'], queryFn: () => contracts.list() })
  return <div className="grid gap-6 p-6">
    <header>
      <h1 className="text-2xl font-semibold">Contracts &amp; offers</h1>
      <p className="text-sm text-gray-600">Offers accepted online by each SACCO's officials, and every SACCO's running contract: term, renewal, notice, yearly billing, refunds and the end of a contract.</p>
    </header>
    <RedWarning>The system never deletes a SACCO's data by itself. When the export window closes you are reminded; delete the data (keep invoices for the KRA record period) and record it here.</RedWarning>
    <MakeOffer />
    <section className="grid gap-2">
      <h2 className="font-semibold">Offers</h2>
      <div className="overflow-x-auto rounded border bg-white"><table className="w-full text-sm">
        <thead className="bg-gray-50 text-left"><tr><th className="p-2">Offer</th><th className="p-2">Price (excl. VAT)</th><th className="p-2">Status</th><th className="p-2">Accepted by</th><th className="p-2" /></tr></thead>
        <tbody>{(offers.data ?? []).map(o => <OfferRow key={o.id} o={o} />)}</tbody>
      </table></div>
      {offers.data?.length === 0 && <p className="text-sm text-gray-500">No offers yet.</p>}
    </section>
    <section className="grid gap-2">
      <h2 className="font-semibold">Contracts</h2>
      <p className="text-xs text-gray-600">A contract starts when a SACCO's billing starts (from its go-live date) and keeps the terms it was signed under until it renews.</p>
      <div className="overflow-x-auto rounded border bg-white"><table className="w-full text-sm">
        <thead className="bg-gray-50 text-left"><tr><th className="p-2">SACCO</th><th className="p-2">Current term</th><th className="p-2">Billing</th><th className="p-2">Status</th><th className="p-2" /></tr></thead>
        <tbody>{(list.data ?? []).map(c => <ContractRow key={c.id} c={c} />)}</tbody>
      </table></div>
      {list.data?.length === 0 && <p className="text-sm text-gray-500">No contracts yet.</p>}
    </section>
  </div>
}
