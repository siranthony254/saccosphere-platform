import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { intelligence, type IntelligenceModule, type SuperSaccoModules } from '@saccosphere/api-client'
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
      <h1 className="text-lg font-semibold">Intelligence modules</h1>
      <p className="text-sm text-gray-600">Paid add-ons. Each is off for every SACCO until you switch it on here, or an accepted offer
        includes it. The monthly price is billed on the SACCO's monthly invoice.</p>
    </header>
    {data.isLoading && <p className="text-sm">Loading…</p>}
    {data.error && <p role="alert" className="text-sm text-red-700">{(data.error as Error).message}</p>}
    {data.data && <>
      <RedWarning>{data.data.price_warning}</RedWarning>
      {!data.data.network_legal_signed_off && <RedWarning>{data.data.network_warning}</RedWarning>}
      <div className="overflow-x-auto rounded border bg-white"><table className="w-full text-sm">
        <thead><tr className="border-b text-left text-xs text-gray-500"><th className="p-2">Module</th><th className="p-2">Price now</th>
          <th className="p-2">SACCOs with it</th><th className="p-2">Price history</th></tr></thead>
        <tbody>{data.data.modules.map(m => <tr key={m.code} className="border-t align-top">
          <td className="p-2"><div className="font-medium">{m.label}</div><div className="text-xs text-gray-500">{m.description}</div></td>
          <td className="p-2">{kes(m.price.monthly_fee)}{m.price.is_placeholder && <div className="text-xs font-semibold text-red-700">Placeholder</div>}</td>
          <td className="p-2">{m.saccos_holding}</td>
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
  const save = useMutation({
    mutationFn: () => intelligence.setPrice({ module, monthly_fee: fee, effective_from: from, is_placeholder: placeholder, note }),
    onSuccess: () => { setFee(''); setNote(''); cache.invalidateQueries({ queryKey: KEY }) },
  })
  return <section className="grid gap-2 rounded border bg-white p-4">
    <h2 className="font-semibold">Set a price</h2>
    <p className="text-sm text-gray-600">A price starts on a date and stays until the next one. Leave the amount empty for "not agreed yet". SACCOs with an agreed price of their own keep it.</p>
    <div className="flex flex-wrap items-center gap-2">
      <select className={input} value={module} onChange={e => setModule(e.target.value as IntelligenceModule)}>
        {(['PORTFOLIO', 'RISK', 'TREASURY', 'MEMBER', 'INSTITUTIONAL', 'NETWORK'] as IntelligenceModule[]).map(m =>
          <option key={m} value={m}>{m[0] + m.slice(1).toLowerCase()}</option>)}
      </select>
      <input className={input} inputMode="decimal" placeholder="KES a month" value={fee} onChange={e => setFee(e.target.value)} />
      <input className={input} type="date" value={from} min={today()} onChange={e => setFrom(e.target.value)} />
      <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={placeholder} onChange={e => setPlaceholder(e.target.checked)} />Still a placeholder</label>
      <input className={`${input} flex-1`} placeholder="Note (optional)" value={note} onChange={e => setNote(e.target.value)} />
      <button className={button} disabled={save.isPending} onClick={() => save.mutate()}>Save price</button>
    </div>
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
