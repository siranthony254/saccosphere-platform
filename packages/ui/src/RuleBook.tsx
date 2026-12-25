import { useState, type ReactNode } from 'react'

// Presentational rule book shared by the SACCO admin and super admin portals.
// Data loading lives in each app; this file only knows the shapes below.

export type RuleBookRule = {
  code: string; label: string; explanation: string; unit: string; whole_number: boolean
  min_value: string | null; max_value: string | null
  sensitive: boolean; needs_second_person: boolean; subject_to_legal_confirmation: boolean
  warning: { level: string; text: string } | null; source: string
  sacco_direction: 'LOWER_ONLY' | 'HIGHER_ONLY' | 'ANY' | null; members_told: boolean; applies_to: string[]
  default_value: string | null; country_value: string | null; can_edit: boolean
  sacco_value?: string | null; effective_value?: string | null; value_source?: string; sacco_value_ignored?: boolean
  saccos_with_own_value?: number
  country?: string | null; country_has_own_value?: boolean
  upcoming: { value: string | null; effective_from: string } | null
  pending_change: { id: string; action: string; new_value: string | null; effective_from: string; approval_request_id: string | null } | null
}
export type RuleBookGroup = { group: string; label: string; rules: RuleBookRule[] }
export type RuleChangeBody = { action: 'SET' | 'USE_COUNTRY_VALUE'; value?: string; effective_from?: string; reason: string }
export type RuleChangeResult = { status: string; error_code?: string; new_value: string | null; effective_from: string }
export type RuleChangeRow = {
  id: string; label: string; scope: string; sacco_name: string | null; country_name?: string | null; action: string
  old_value: string | null; new_value: string | null; effective_from: string; reason: string; status: string
  failure_reason: string | null; requested_by: string | null; created_at: string
}

const UNITS: Record<string, [string, string]> = {
  DAYS: ['day', 'days'], MONTHS: ['month', 'months'], PERCENT: ['%', '%'], RATIO: ['', ''], NUMBER: ['', ''],
}
export function ruleValue(value: string | null | undefined, unit: string) {
  if (value == null || value === '') return 'Not set'
  const [one, many] = UNITS[unit] ?? ['', '']
  if (unit === 'PERCENT') return `${value}%`
  if (unit === 'RATIO') return `${Number(value) * 100}% of income`
  return [value, value === '1' ? one : many].filter(Boolean).join(' ')
}
const UNIT_HINT: Record<string, string> = {
  DAYS: 'days', MONTHS: 'months', PERCENT: 'percent', RATIO: 'share of income, for example 0.4 for 40%', NUMBER: 'number',
}
const SOURCES: Record<string, string> = { SACCO: 'Your own value', COUNTRY: 'Country value', DEFAULT: 'Starting value' }
const STATUS: Record<string, string> = {
  PENDING_APPROVAL: 'Waiting for a second person', APPLIED: 'Applied', REJECTED: 'Rejected', EXPIRED: 'Expired', FAILED: 'Could not apply',
}
const nairobiToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' }).format(new Date())

export function RedWarning({ children }: { children: ReactNode }) {
  return <div role="note" className="flex gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">
    <span aria-hidden className="font-bold">⚠</span><div>{children}</div>
  </div>
}

function directionHint(rule: RuleBookRule, mode: 'SACCO' | 'COUNTRY') {
  if (mode === 'COUNTRY') {
    return rule.sacco_direction === 'LOWER_ONLY' ? 'SACCOs may only set a lower number than this.'
      : rule.sacco_direction === 'HIGHER_ONLY' ? 'SACCOs may only set a higher number than this.' : null
  }
  if (!rule.country_value) return null
  return rule.sacco_direction === 'LOWER_ONLY' ? `Stricter only: you can set ${ruleValue(rule.country_value, rule.unit)} or fewer, never more.`
    : rule.sacco_direction === 'HIGHER_ONLY' ? `Stricter only: you can set ${ruleValue(rule.country_value, rule.unit)} or more, never fewer.` : null
}

function ChangeForm({ rule, mode, onSubmit, onDone }: {
  rule: RuleBookRule; mode: 'SACCO' | 'COUNTRY'
  onSubmit: (body: RuleChangeBody) => Promise<RuleChangeResult>; onDone: () => void
}) {
  const [action, setAction] = useState<'SET' | 'USE_COUNTRY_VALUE'>('SET')
  const [value, setValue] = useState('')
  const [from, setFrom] = useState(nairobiToday())
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<RuleChangeResult | null>(null)
  const hint = directionHint(rule, mode)
  if (result) {
    return <p role="status" className="rounded bg-emerald-50 p-3 text-emerald-900">
      {result.error_code === 'APPROVAL_REQUIRED'
        ? 'Sent for approval. A second person must approve it before it takes effect. Everyone affected is told once it applies.'
        : `Saved. ${result.new_value == null ? 'Now using the country value' : 'New value ' + ruleValue(result.new_value, rule.unit)} from ${result.effective_from}. Everyone affected has been told.`}
      <button type="button" className="ml-2 underline" onClick={onDone}>Close</button>
    </p>
  }
  return <form className="grid gap-3 rounded-lg border bg-gray-50 p-3" onSubmit={async e => {
    e.preventDefault()
    const text = rule.sensitive
      ? `${rule.label} is sensitive. Send this change for a second person to approve?`
      : `Change ${rule.label}? Everyone affected will be told.`
    if (!confirm(text)) return
    setBusy(true); setError(null)
    try { setResult(await onSubmit({ action, value: action === 'SET' ? value : undefined, effective_from: from, reason })) }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not save the change.') }
    finally { setBusy(false) }
  }}>
    {mode === 'SACCO' && rule.sacco_value != null && <fieldset className="flex gap-4 text-sm">
      <label><input type="radio" checked={action === 'SET'} onChange={() => setAction('SET')} /> Set a new value</label>
      <label><input type="radio" checked={action === 'USE_COUNTRY_VALUE'} onChange={() => setAction('USE_COUNTRY_VALUE')} /> Go back to the country value</label>
    </fieldset>}
    {action === 'SET' && <label className="grid text-sm">New value ({UNIT_HINT[rule.unit] ?? 'number'})
      <input className="rounded border p-2" inputMode="decimal" required value={value} onChange={e => setValue(e.target.value)}
        pattern={rule.whole_number ? '\\d+' : '\\d+(\\.\\d+)?'} placeholder={rule.effective_value ?? rule.country_value ?? ''} />
      {(rule.min_value || rule.max_value) && <span className="text-xs text-gray-600">Allowed: {rule.min_value ?? '0'} to {rule.max_value ?? 'no limit'}</span>}
      {hint && <span className="text-xs text-gray-700">{hint}</span>}
    </label>}
    <label className="grid text-sm">Takes effect on
      <input className="rounded border p-2" type="date" min={nairobiToday()} required value={from} onChange={e => setFrom(e.target.value)} />
    </label>
    <label className="grid text-sm">Reason (kept in the audit log)
      <textarea className="rounded border p-2" required maxLength={1000} rows={2} value={reason} onChange={e => setReason(e.target.value)} />
    </label>
    {rule.sensitive && <RedWarning>This is a sensitive rule. A second person must approve the change before it applies.</RedWarning>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    <div className="flex gap-2">
      <button className="rounded bg-emerald-800 p-2 text-white disabled:opacity-50" disabled={busy || !reason.trim() || (action === 'SET' && !value.trim())}>
        {busy ? 'Saving…' : rule.sensitive ? 'Send for approval' : 'Save change'}
      </button>
      <button type="button" className="rounded border p-2" onClick={onDone}>Cancel</button>
    </div>
  </form>
}

function RuleCard({ rule, mode, onSubmit, extra }: {
  rule: RuleBookRule; mode: 'SACCO' | 'COUNTRY'
  onSubmit: (code: string, body: RuleChangeBody) => Promise<RuleChangeResult>; extra?: ReactNode
}) {
  const [editing, setEditing] = useState(false)
  const current = mode === 'SACCO' ? rule.effective_value : rule.country_value
  return <article className="grid gap-2 rounded-xl border bg-white p-4">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h3 className="font-semibold">{rule.label}</h3>
        <p className="text-sm text-gray-700">{rule.explanation}</p>
      </div>
      <div className="text-right">
        <div className="text-lg font-bold">{ruleValue(current, rule.unit)}</div>
        <div className="text-xs text-gray-600">{mode === 'SACCO' ? SOURCES[rule.value_source ?? ''] ?? '' : rule.country_value ? 'Country value' : 'Starting value'}</div>
      </div>
    </div>
    <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
      {rule.subject_to_legal_confirmation && <span className="rounded-full bg-red-100 px-2 py-0.5 text-red-800">Subject to legal confirmation</span>}
      {rule.needs_second_person && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-900">Needs a second person</span>}
      {rule.members_told && <span className="rounded-full bg-sky-100 px-2 py-0.5 text-sky-900">Members are told</span>}
      {mode === 'COUNTRY' && !!rule.saccos_with_own_value && <span className="rounded-full bg-gray-100 px-2 py-0.5">{rule.saccos_with_own_value} SACCO{rule.saccos_with_own_value === 1 ? '' : 's'} use their own value</span>}
    </div>
    {rule.warning && <RedWarning>{rule.warning.text}</RedWarning>}
    {mode === 'SACCO' && rule.sacco_value_ignored && <RedWarning>
      Your SACCO's value ({ruleValue(rule.sacco_value, rule.unit)}) is looser than the country rule, so the country value is used instead.
    </RedWarning>}
    {mode === 'SACCO' && rule.sacco_value != null && !rule.sacco_value_ignored && rule.country_value &&
      <p className="text-xs text-gray-600">Country value: {ruleValue(rule.country_value, rule.unit)}</p>}
    {rule.upcoming && <p className="text-sm text-gray-800">From {rule.upcoming.effective_from}: {ruleValue(rule.upcoming.value, rule.unit)}</p>}
    {rule.pending_change && <p className="text-sm text-amber-800">
      Waiting for approval: {rule.pending_change.action === 'USE_COUNTRY_VALUE' ? 'go back to the country value' : ruleValue(rule.pending_change.new_value, rule.unit)} from {rule.pending_change.effective_from}.
    </p>}
    {rule.source && <p className="text-[11px] text-gray-500">Source: {rule.source}</p>}
    {extra}
    {rule.can_edit && !rule.pending_change && (editing
      ? <ChangeForm rule={rule} mode={mode} onSubmit={body => onSubmit(rule.code, body)} onDone={() => setEditing(false)} />
      : <button type="button" className="w-fit rounded border border-emerald-800 px-3 py-1 text-sm text-emerald-900" onClick={() => setEditing(true)}>Change</button>)}
  </article>
}

export function RuleBookView({ title, intro, asOf, groups, mode, onSubmit, extra }: {
  title: string; intro: ReactNode; asOf?: string; groups: RuleBookGroup[]; mode: 'SACCO' | 'COUNTRY'
  onSubmit: (code: string, body: RuleChangeBody) => Promise<RuleChangeResult>
  extra?: (rule: RuleBookRule) => ReactNode
}) {
  const legal = groups.some(g => g.rules.some(r => r.subject_to_legal_confirmation))
  return <div className="grid gap-4">
    <header className="grid gap-2">
      <h1 className="text-xl font-bold">{title}</h1>
      <div className="text-sm text-gray-700">{intro}</div>
      {asOf && <p className="text-xs text-gray-500">Values as at {asOf} (local business date).</p>}
      {legal && <RedWarning>
        Rules marked "Subject to legal confirmation" follow the law as currently published. They may change when new
        regulations or court decisions are published. Check with your lawyer before relying on them.
      </RedWarning>}
    </header>
    {groups.map(g => <section key={g.group} className="grid gap-3">
      <h2 className="text-base font-semibold">{g.label}</h2>
      {g.rules.map(rule => <RuleCard key={rule.code + (rule.pending_change?.id ?? '') + (rule.effective_value ?? rule.country_value ?? '')}
        rule={rule} mode={mode} onSubmit={onSubmit} extra={extra?.(rule)} />)}
    </section>)}
    {!groups.length && <p className="text-sm">No rules apply to this organisation yet.</p>}
  </div>
}

export function RuleChangeHistory({ rows, showSacco }: { rows: RuleChangeRow[]; showSacco?: boolean }) {
  if (!rows.length) return <p className="text-sm">No changes yet.</p>
  return <div className="overflow-auto rounded-xl border bg-white">
    <table className="w-full text-left text-xs">
      <thead><tr className="border-b">
        {['Rule', ...(showSacco ? ['Where'] : []), 'From', 'To', 'Takes effect', 'Status', 'By', 'Reason'].map(h => <th key={h} className="p-2">{h}</th>)}
      </tr></thead>
      <tbody>{rows.map(row => <tr key={row.id} className="border-b align-top">
        <td className="p-2">{row.label}</td>
        {showSacco && <td className="p-2">{row.scope === 'COUNTRY' ? (row.country_name ?? 'Country') : row.sacco_name}</td>}
        <td className="p-2">{row.old_value ?? '—'}</td>
        <td className="p-2">{row.action === 'USE_COUNTRY_VALUE' ? 'Country value' : row.new_value}</td>
        <td className="p-2">{row.effective_from}</td>
        <td className={'p-2 ' + (row.status === 'FAILED' || row.status === 'REJECTED' ? 'text-red-700' : '')}>
          {STATUS[row.status] ?? row.status}{row.failure_reason ? `: ${row.failure_reason}` : ''}
        </td>
        <td className="p-2">{row.requested_by ?? '—'}</td>
        <td className="p-2">{row.reason}</td>
      </tr>)}</tbody>
    </table>
  </div>
}
