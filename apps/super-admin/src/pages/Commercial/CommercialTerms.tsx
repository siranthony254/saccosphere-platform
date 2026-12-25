import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { commercialTerms, type TermField } from '@saccosphere/api-client'
import { RedWarning } from '@saccosphere/ui'

const input = 'rounded border p-2 text-sm'
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Nairobi' })
const label = (s: string) => s.replace(/_/g, ' ').toLowerCase()

export function showTerm(value: unknown): string {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (Array.isArray(value)) return value.map(v => label(String(v))).join(', ')
  if (value === '' || value == null) return 'not set'
  return label(String(value)).replace(/^./, c => c.toUpperCase())
}

function TermInput({ f, value, onChange }: { f: TermField; value: unknown; onChange: (v: unknown) => void }) {
  if (f.kind === 'bool') {
    return <select className={input} value={value ? 'yes' : 'no'} onChange={e => onChange(e.target.value === 'yes')}>
      <option value="yes">Yes</option><option value="no">No</option>
    </select>
  }
  if (f.kind === 'choice') {
    return <select className={input} value={String(value)} onChange={e => onChange(e.target.value)}>
      {(f.choices ?? []).map(c => <option key={c} value={c}>{showTerm(c)}</option>)}
    </select>
  }
  if (f.kind === 'list') {
    const chosen = Array.isArray(value) ? value.map(String) : []
    return <div className="flex flex-wrap gap-3">
      {(f.choices ?? []).map(c => <label key={c} className="flex items-center gap-1 text-sm">
        <input type="checkbox" checked={chosen.includes(c)}
          onChange={e => onChange(e.target.checked ? [...chosen, c] : chosen.filter(x => x !== c))} />
        {showTerm(c)}
      </label>)}
    </div>
  }
  if (f.kind === 'int' || f.kind === 'decimal') {
    return <input className={input} type="number" step={f.kind === 'int' ? 1 : 0.01}
      min={f.min ?? undefined} max={f.max ?? undefined} value={String(value ?? '')}
      onChange={e => onChange(f.kind === 'int' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value)} />
  }
  return <input className={input} maxLength={40} value={String(value ?? '')} onChange={e => onChange(e.target.value)} />
}

function History() {
  const history = useQuery({ queryKey: ['commercial-terms-history'], queryFn: () => commercialTerms.history() })
  const rows = history.data ?? []
  if (!rows.length) return null
  return <section className="grid gap-2">
    <h2 className="font-semibold">History</h2>
    <div className="overflow-x-auto rounded border bg-white">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-left"><tr>
          <th className="p-2">Version</th><th className="p-2">Status</th><th className="p-2">From</th>
          <th className="p-2">Changes</th><th className="p-2">Reason</th><th className="p-2">By</th>
        </tr></thead>
        <tbody>{rows.map(v => <tr key={v.id} className="border-t align-top">
          <td className="p-2">{v.number ?? '-'}</td>
          <td className="p-2">{v.status_label}{v.failure_reason && <div className="text-xs text-red-700">{v.failure_reason}</div>}</td>
          <td className="p-2">{v.effective_from}</td>
          <td className="p-2">{v.changes.map(c => <div key={c.key}>{c.label}: {showTerm(c.old)} → {showTerm(c.new)}</div>)}</td>
          <td className="p-2">{v.reason}</td>
          <td className="p-2">{v.requested_by ?? '-'}</td>
        </tr>)}</tbody>
      </table>
    </div>
  </section>
}

export function CommercialTerms() {
  const cache = useQueryClient()
  const view = useQuery({ queryKey: ['commercial-terms'], queryFn: commercialTerms.get })
  const [edit, setEdit] = useState<Record<string, unknown>>({})
  const [reason, setReason] = useState('')
  const [from, setFrom] = useState('')
  const [result, setResult] = useState('')
  const save = useMutation({
    mutationFn: () => commercialTerms.change(edit, reason, from || undefined),
    onSuccess: v => {
      setResult(v.error_code === 'APPROVAL_REQUIRED'
        ? 'Sent to a second super admin (Maker-Checker & Grants). Nothing changes until they approve.'
        : `Saved as version ${v.number}, in force from ${v.effective_from}. Super admins and SACCO admins have been notified.`)
      setEdit({}); setReason(''); setFrom('')
      cache.invalidateQueries({ queryKey: ['commercial-terms'] })
      cache.invalidateQueries({ queryKey: ['commercial-terms-history'] })
    },
  })
  if (view.isLoading) return <p className="p-6">Loading commercial terms…</p>
  if (view.isError || !view.data) return <p className="p-6 text-red-700">Could not load the commercial terms.</p>
  const d = view.data
  const changed = Object.keys(edit)
  const second = d.fields.some(f => changed.includes(f.key) && f.sensitive)
  const blocked = Boolean(d.pending)

  return <div className="grid gap-6 p-6">
    <header className="grid gap-1">
      <h1 className="text-2xl font-semibold">Commercial terms</h1>
      <p className="text-sm text-gray-600">
        Our terms with every SACCO: tax, contract length, renewal and notice, leaving, the yearly price, what each
        package includes and who may accept an offer. Changes are dated, kept as versions, and every super admin and
        SACCO admin is notified when one is saved.
      </p>
      <p className="text-sm font-medium">
        {d.version.starting_values
          ? 'Nothing saved yet: these are the recommended starting values.'
          : `Version ${d.version.number}, in force since ${d.version.effective_from}.`}
      </p>
    </header>

    <div className="grid gap-2">{d.notices.map(n => <RedWarning key={n}>{n}</RedWarning>)}</div>

    {d.pending && <section className="rounded border border-amber-300 bg-amber-50 p-3 text-sm">
      <p className="font-medium">Waiting for a second super admin (requested by {d.pending.requested_by ?? 'someone'}, from {d.pending.effective_from}):</p>
      <ul className="list-disc pl-5">{d.pending.changes.map(c => <li key={c.key}>{c.label}: {showTerm(c.old)} → {showTerm(c.new)}</li>)}</ul>
      <p>Reason: {d.pending.reason}. Approve or reject it under Maker-Checker &amp; Grants before making another change.</p>
    </section>}

    {d.scheduled.length > 0 && <section className="rounded border border-blue-200 bg-blue-50 p-3 text-sm">
      <p className="font-medium">Approved and waiting for their date:</p>
      {d.scheduled.map(s => <p key={s.number}>Version {s.number} from {s.effective_from}: {s.changes.map(c => `${c.label} → ${showTerm(c.new)}`).join('; ')}</p>)}
    </section>}

    {d.sections.map(section => <section key={section.key} className="grid gap-3 rounded border bg-white p-4">
      <h2 className="font-semibold">{section.label}</h2>
      {d.fields.filter(f => f.section === section.key).map(f => {
        const current = d.terms[f.key]
        const value = f.key in edit ? edit[f.key] : current
        const recommended = d.recommended?.[f.key]
        const differs = recommended !== undefined && JSON.stringify(recommended) !== JSON.stringify(current)
        return <div key={f.key} className="grid gap-1 border-t pt-3 md:grid-cols-[1fr_minmax(0,22rem)] md:gap-4">
          <div className="grid gap-1 text-sm">
            <span className="font-medium">{f.label}</span>
            <span className="flex flex-wrap gap-2 text-xs">
              {f.effect === 'live'
                ? <span className="rounded bg-mint-50 px-1 text-mint-700">Takes effect in the system</span>
                : <span className="rounded bg-red-50 px-1 text-red-700">Recorded only: nothing enforces it yet</span>}
              {f.sensitive && <span className="rounded bg-amber-50 px-1 text-amber-800">Needs a second super admin</span>}
            </span>
            {f.help && <span className="text-xs text-gray-600">{f.help}</span>}
            {differs && <span className="text-xs text-gray-600">Recommended: {showTerm(recommended)}</span>}
            {f.warning && <RedWarning>{f.warning}</RedWarning>}
          </div>
          <TermInput f={f} value={value} onChange={v => {
            const next = { ...edit }
            if (JSON.stringify(v) === JSON.stringify(current)) delete next[f.key]; else next[f.key] = v
            setEdit(next); setResult('')
          }} />
        </div>
      })}
    </section>)}

    <History />

    <div className="sticky bottom-0 z-10 rounded border bg-white p-3 shadow">
      {result && <p className="mb-2 text-sm text-mint-700">{result}</p>}
      {save.isError && <p className="mb-2 text-sm text-red-700">{(save.error as Error).message}</p>}
      {blocked && changed.length > 0 && <p className="mb-2 text-sm text-red-700">Another change is waiting for approval; it must be decided first.</p>}
      <div className="flex flex-wrap items-end gap-3">
        <span className="text-sm">{changed.length ? `${changed.length} change${changed.length > 1 ? 's' : ''}` : 'No changes'}</span>
        <label className="grid text-xs">Takes effect on
          <input className={input} type="date" min={today()} value={from} onChange={e => setFrom(e.target.value)} />
        </label>
        <label className="grid flex-1 text-xs">Reason (shown to SACCO admins)
          <input className={input} value={reason} onChange={e => setReason(e.target.value)} placeholder="For example: board approved the 2027 terms" />
        </label>
        <button className="rounded bg-gray-100 px-3 py-2 text-sm" disabled={!changed.length} onClick={() => { setEdit({}); setResult('') }}>Undo</button>
        <button className="rounded bg-blue-600 px-3 py-2 text-sm text-white disabled:opacity-50"
          disabled={!changed.length || reason.trim().length < 5 || blocked || save.isPending}
          onClick={() => save.mutate()}>
          {second ? 'Send for approval' : 'Save'}
        </button>
      </div>
      {second && <p className="mt-1 text-xs text-amber-800">Includes a sensitive term: a second super admin must approve before anything changes.</p>}
    </div>
  </div>
}
