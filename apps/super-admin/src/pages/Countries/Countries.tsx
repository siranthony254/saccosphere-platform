import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { countries, type CountryDetail, type CountrySettings } from '@saccosphere/api-client'
import { RedWarning } from '@saccosphere/ui'
import { useAllSaccos } from '../../hooks/usePlatformData'

const field = 'rounded border p-2 text-sm'
const LABELS: Record<string, string> = {
  name: 'Name', currency_code: 'Currency code', currency_name: 'Currency name', currency_minor_units: 'Decimal places',
  phone_country_code: 'Phone country code (no +)', phone_national_length: 'Digits after the country code',
  phone_mobile_prefixes: 'Mobile prefixes (comma separated)', timezone: 'Time zone', id_document_types: 'ID documents (comma separated)',
  payment_provider: 'Payments provider', sms_provider: 'SMS provider', identity_provider: 'ID check provider',
  savings_regulator: 'Savings regulator', lender_regulator: 'Lender regulator', legal_note: 'Legal note',
}
const LISTS = ['phone_mobile_prefixes', 'id_document_types']
const NUMBERS = ['currency_minor_units', 'phone_national_length']
const PROVIDERS = ['payment_provider', 'sms_provider', 'identity_provider']
const STATUS_ACTIONS: Record<string, string> = { PILOT: 'Start a pilot', LIVE: 'Launch', CLOSED: 'Close', DRAFT: 'Back to draft' }
const show = (v: unknown) => Array.isArray(v) ? v.join(', ') : v === '' || v == null ? 'not set' : String(v)

function Settings({ c }: { c: CountryDetail }) {
  const cache = useQueryClient()
  const providers = useQuery({ queryKey: ['country-providers'], queryFn: countries.providers })
  const [edit, setEdit] = useState<Record<string, string>>({})
  const [reason, setReason] = useState('')
  const save = useMutation({
    mutationFn: () => {
      const body: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(edit)) {
        body[k] = LISTS.includes(k) ? v.split(',').map(s => s.trim()).filter(Boolean) : NUMBERS.includes(k) ? Number(v) : v
      }
      return countries.update(c.code, body as CountrySettings, reason)
    },
    onSuccess: () => { setEdit({}); setReason(''); cache.invalidateQueries({ queryKey: ['countries'] }) },
  })
  const changed = Object.keys(edit)
  const second = c.fields.some(f => changed.includes(f.field) && f.needs_second_person)
  return <section className="grid gap-3">
    <h3 className="font-semibold">Settings</h3>
    {c.pending_change && <p className="rounded border border-amber-300 bg-amber-50 p-2">
      Waiting for a second super admin: {Object.entries(c.pending_change.changes).map(([k, [, n]]) => `${LABELS[k] ?? k} → ${show(n)}`).join('; ')}
    </p>}
    <div className="grid gap-3 md:grid-cols-2">
      {c.fields.map(f => {
        const current = (c as unknown as Record<string, unknown>)[f.field]
        const value = edit[f.field] ?? (Array.isArray(current) ? current.join(', ') : String(current ?? ''))
        const options = PROVIDERS.includes(f.field) ? providers.data?.[f.field] ?? [] : null
        return <label key={f.field} className="grid gap-1 text-sm">
          <span>{LABELS[f.field] ?? f.field}{f.sensitive && <span className="ml-1 text-xs text-amber-800">(sensitive)</span>}</span>
          {options
            ? <select className={field} disabled={f.locked} value={value} onChange={e => setEdit({ ...edit, [f.field]: e.target.value })}>
                <option value="">None yet</option>
                {options.map(p => <option key={p.code} value={p.code}>{p.label}{p.countries.includes(c.code) ? '' : ' (not built for this country)'}</option>)}
              </select>
            : f.field === 'legal_note'
              ? <textarea className={field} rows={3} value={value} onChange={e => setEdit({ ...edit, [f.field]: e.target.value })} />
              : <input className={field} disabled={f.locked} value={value} onChange={e => setEdit({ ...edit, [f.field]: e.target.value })} />}
          {f.locked && <span className="text-xs text-red-700">Locked: SACCOs already use this country.</span>}
          {f.warning && (edit[f.field] !== undefined || f.locked) && <RedWarning>{f.warning.text}</RedWarning>}
        </label>
      })}
    </div>
    {changed.length > 0 && <div className="grid gap-2">
      {second && <RedWarning>This change touches sensitive settings. A second super admin must approve it before it applies.</RedWarning>}
      <input className={field} placeholder="Reason for the change (kept in the audit log)" value={reason} onChange={e => setReason(e.target.value)} />
      <div className="flex gap-2">
        <button type="button" className="rounded bg-emerald-800 p-2 text-sm text-white disabled:opacity-50" disabled={save.isPending || !reason.trim()}
          onClick={() => confirm(second ? 'Send these changes for approval?' : 'Save these changes? SACCO admins in this country will be told.') && save.mutate()}>
          {second ? 'Send for approval' : 'Save'}
        </button>
        <button type="button" className="rounded border p-2 text-sm" onClick={() => setEdit({})}>Discard</button>
      </div>
    </div>}
    {save.data && <p role="status">{save.data.error_code === 'APPROVAL_REQUIRED' ? 'Sent for approval.' : 'Saved. Other super admins and the SACCO admins here have been told.'}</p>}
    {save.error && <p role="alert" className="text-red-700">{save.error.message}</p>}
  </section>
}

function Status({ c }: { c: CountryDetail }) {
  const cache = useQueryClient()
  const [reason, setReason] = useState('')
  const set = useMutation({ mutationFn: (status: string) => countries.setStatus(c.code, status, reason), onSuccess: () => { setReason(''); cache.invalidateQueries({ queryKey: ['countries'] }) } })
  return <section className="grid gap-2">
    <h3 className="font-semibold">Status: {c.status_label}</h3>
    {c.readiness.length > 0 && <RedWarning>
      <p className="font-semibold">Not ready to open:</p>
      <ul className="list-disc pl-5">{c.readiness.map(r => <li key={r.code}>{r.text}{r.code === 'NO_COUNTRY_RULES' &&
        <> <Link className="underline" to={`/rules?country=${c.code}`}>Open {c.name}&apos;s rule book</Link></>}</li>)}</ul>
    </RedWarning>}
    {c.next_statuses.length > 0 && <div className="flex flex-wrap items-center gap-2">
      <input className={field} placeholder="Reason" value={reason} onChange={e => setReason(e.target.value)} />
      {c.next_statuses.map(s => <button key={s} type="button" className="rounded border p-2 text-sm disabled:opacity-50" disabled={set.isPending || !reason.trim()}
        onClick={() => confirm(`${STATUS_ACTIONS[s] ?? s} for ${c.name}? A second super admin must approve.`) && set.mutate(s)}>{STATUS_ACTIONS[s] ?? s}</button>)}
    </div>}
    {set.data && <p role="status">Sent for approval.</p>}
    {set.error && <p role="alert" className="text-red-700">{set.error.message}</p>}
  </section>
}

function Saccos({ c }: { c: CountryDetail }) {
  const list = useQuery({ queryKey: ['countries', c.code, 'saccos'], queryFn: () => countries.saccos(c.code) })
  const all = useAllSaccos()
  const [sacco, setSacco] = useState('')
  const [reason, setReason] = useState('')
  const move = useMutation({ mutationFn: () => countries.move(sacco, c.code, reason), onSuccess: () => { setSacco(''); setReason('') } })
  const inside = new Set(list.data?.map(s => s.id))
  return <section className="grid gap-2">
    <h3 className="font-semibold">SACCOs in {c.name} ({c.sacco_count})</h3>
    <p className="text-sm">{list.data?.map(s => s.name).join(', ') || 'None yet.'}</p>
    {(c.status === 'PILOT' || c.status === 'LIVE') && <div className="flex flex-wrap gap-2">
      <select className={field} aria-label="SACCO to move" value={sacco} onChange={e => setSacco(e.target.value)}>
        <option value="">Move a SACCO here…</option>
        {all.data?.results.filter(s => !inside.has(s.id)).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <input className={field} placeholder="Reason" value={reason} onChange={e => setReason(e.target.value)} />
      <button type="button" className="rounded border p-2 text-sm disabled:opacity-50" disabled={!sacco || !reason.trim() || move.isPending}
        onClick={() => confirm(`Move this SACCO to ${c.name} (${c.currency_code})? A second super admin must approve.`) && move.mutate()}>Request move</button>
    </div>}
    <RedWarning>A SACCO that already has members cannot move to a country with a different currency.</RedWarning>
    {move.data && <p role="status">Move sent for approval.</p>}
    {move.error && <p role="alert" className="text-red-700">{move.error.message}</p>}
  </section>
}

function History({ code }: { code: string }) {
  const rows = useQuery({ queryKey: ['countries', code, 'history'], queryFn: () => countries.history({ country: code }) })
  if (!rows.data?.length) return null
  return <section className="grid gap-1 text-sm">
    <h3 className="font-semibold">History</h3>
    {rows.data.map(r => <p key={r.id} className={r.status === 'FAILED' || r.status === 'REJECTED' ? 'text-red-700' : ''}>
      {new Date(r.created_at).toLocaleDateString('en-KE', { timeZone: 'Africa/Nairobi' })} · {r.kind === 'SACCO_MOVE' ? `Move ${r.sacco_name}` : Object.entries(r.changes).map(([k, [o, n]]) => `${LABELS[k] ?? k}: ${show(o)} → ${show(n)}`).join('; ')}
      {' '}· {r.status.toLowerCase().replace('_', ' ')}{r.failure_reason ? ` (${r.failure_reason})` : ''} · {r.requested_by ?? ''} · {r.reason}
    </p>)}
  </section>
}

function NewCountry({ onDone }: { onDone: (code: string) => void }) {
  const [v, setV] = useState({ code: '', name: '', currency_code: '', currency_name: '', currency_minor_units: '2', phone_country_code: '', phone_national_length: '9', timezone: '', id_document_types: 'NATIONAL_ID' })
  const create = useMutation({
    mutationFn: () => countries.create({ ...v, currency_minor_units: Number(v.currency_minor_units), phone_national_length: Number(v.phone_national_length), id_document_types: v.id_document_types.split(',').map(s => s.trim()).filter(Boolean) }),
    onSuccess: row => onDone(row.code),
  })
  return <form className="grid gap-2 rounded-xl border bg-white p-4 md:grid-cols-3" onSubmit={e => { e.preventDefault(); create.mutate() }}>
    <h2 className="font-semibold md:col-span-3">Add a country (starts as a draft)</h2>
    {(Object.keys(v) as (keyof typeof v)[]).map(k => <label key={k} className="grid gap-1 text-sm">{k === 'code' ? 'Two-letter code' : LABELS[k]}
      <input className={field} required={k !== 'id_document_types'} value={v[k]} placeholder={k === 'timezone' ? 'Africa/Kampala' : ''} onChange={e => setV({ ...v, [k]: e.target.value })} />
    </label>)}
    <button className="w-fit rounded bg-emerald-800 p-2 text-sm text-white disabled:opacity-50" disabled={create.isPending}>Add country</button>
    {create.error && <p role="alert" className="text-red-700 md:col-span-3">{create.error.message}</p>}
  </form>
}

export function Countries() {
  const list = useQuery({ queryKey: ['countries'], queryFn: countries.list })
  const [open, setOpen] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const detail = useQuery({ queryKey: ['countries', open], queryFn: () => countries.get(open!), enabled: !!open })
  return <section className="grid gap-4 p-5">
    <div>
      <h1 className="text-xl font-bold">Countries</h1>
      <p className="text-sm text-gray-700">Each SACCO runs in one country, which sets its currency, phone numbers, time zone and providers.
        A new country opens only once the providers and legal rule values it needs exist; the checklist shows what is missing.</p>
    </div>
    <RedWarning>Country settings decide how money, phone numbers and dates are handled for every SACCO in that country. Sensitive changes need a second super admin, and currency and phone code lock once SACCOs join.</RedWarning>
    {list.error && <p role="alert">{list.error.message}</p>}
    <div className="overflow-auto rounded-xl border bg-white">
      <table className="w-full text-left text-sm">
        <thead><tr className="border-b">{['Country', 'Status', 'Currency', 'Phone', 'Time zone', 'SACCOs', 'Ready'].map(h => <th key={h} className="p-2">{h}</th>)}</tr></thead>
        <tbody>{list.data?.map(c => <tr key={c.code} className={'cursor-pointer border-b hover:bg-gray-50' + (open === c.code ? ' bg-emerald-50' : '')} onClick={() => setOpen(c.code)}>
          <td className="p-2">{c.name} ({c.code})</td><td className="p-2">{c.status_label}</td><td className="p-2">{c.currency_code}</td>
          <td className="p-2">+{c.phone_country_code}</td><td className="p-2">{c.timezone}</td><td className="p-2">{c.sacco_count}</td>
          <td className={'p-2 ' + (c.readiness.length ? 'text-red-700' : 'text-emerald-800')}>{c.readiness.length ? `${c.readiness.length} missing` : 'Yes'}</td>
        </tr>)}</tbody>
      </table>
    </div>
    {adding ? <NewCountry onDone={code => { setAdding(false); setOpen(code); list.refetch() }} />
      : <button type="button" className="w-fit rounded border p-2 text-sm" onClick={() => setAdding(true)}>Add a country</button>}
    {detail.data && <article className="grid gap-5 rounded-xl border bg-white p-4">
      <h2 className="text-lg font-bold">{detail.data.name}</h2>
      <Status c={detail.data} />
      <Settings key={detail.data.updated_at} c={detail.data} />
      <Saccos c={detail.data} />
      <History code={detail.data.code} />
    </article>}
    {detail.error && <p role="alert">{detail.error.message}</p>}
  </section>
}
