import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { generateIdempotencyKey, salary, type OverdraftFacility, type OverdraftStatus } from '@saccosphere/api-client'
import { RedWarning } from '@saccosphere/ui'
import { currencyCode, formatMoney } from '@saccosphere/config'
import { StepUpModal } from '../../components/auth/StepUpModal'
import { errorMessage, needsStepUp } from '../../hooks/apiErrors'
import { useLoanTypesList } from '../../hooks/useLoanTypes'
import { useAuthStore } from '../../store/useAuthStore'

const input = 'rounded border p-2 text-sm'
const button = 'rounded bg-violet-600 px-3 py-2 text-sm text-white disabled:opacity-50'
const quiet = 'rounded border px-3 py-2 text-sm disabled:opacity-50'
const day = (v: string | null) => v ? new Date(v).toLocaleDateString('en-KE') : '—'
const KEY = ['salary', 'overdrafts']

/** F-30: overdraft facilities on FOSA accounts. A second person approves each facility once;
 *  each draw is a short loan paid into FOSA and repaid from the next salary. */
export function Overdrafts({ canManage }: { canManage: boolean }) {
  const [status, setStatus] = useState<OverdraftStatus>('ACTIVE')
  const rows = useQuery({ queryKey: [...KEY, status], queryFn: () => salary.overdrafts(status) })
  return <section className="grid gap-4">
    <p className="text-sm text-ink-muted">An overdraft lets a member draw money into their FOSA account at once, up to a limit a second person approved. The balance never goes below zero: each draw is a short loan, and the salary sweep takes it back from the next salary.</p>
    {rows.data && <RedWarning>{rows.data.warning}</RedWarning>}
    {canManage && <AskForm />}
    <div className="flex flex-wrap gap-2 text-sm">
      {(['ACTIVE', 'PENDING_APPROVAL', 'ENDED', 'REJECTED'] as const).map(s =>
        <button key={s} className={status === s ? button : quiet} onClick={() => setStatus(s)}>
          {{ ACTIVE: 'Active', PENDING_APPROVAL: 'Waiting for approval', ENDED: 'Ended', REJECTED: 'Refused' }[s]}
        </button>)}
    </div>
    {rows.isLoading && <p className="text-sm">Loading…</p>}
    {rows.error && <p className="text-sm text-red-700">{errorMessage(rows.error)}</p>}
    {rows.data && (rows.data.facilities.length === 0 ? <p className="text-sm">None.</p> : <table className="w-full rounded border bg-white text-sm">
      <thead><tr className="text-left"><th className="p-2">Member</th><th className="p-2">Limit</th><th className="p-2">Owed</th>
        <th className="p-2">Can draw</th><th className="p-2">Until</th><th className="p-2">Application</th><th className="p-2" /></tr></thead>
      <tbody>{rows.data.facilities.map(f => <Row key={f.id} facility={f} canManage={canManage && f.status === 'ACTIVE'} />)}</tbody>
    </table>)}
  </section>
}

function AskForm() {
  const cache = useQueryClient()
  const { user } = useAuthStore()
  const products = useLoanTypesList(user?.sacco_id ?? undefined)
  const eligible = (products.data ?? []).filter(p => p.is_active && p.salary_advance && p.pays_into_fosa && !p.requires_guarantors)
  const [form, setForm] = useState({ member_number: '', loan_type_id: '', limit: '', expires_on: '', consent_reference: '' })
  const [asking, setAsking] = useState(false)
  const [codeError, setCodeError] = useState<string | null>(null)
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm(p => ({ ...p, [k]: e.target.value }))
  const ask = useMutation({
    mutationFn: (code?: string) => salary.askOverdraft(form, code),
    onSuccess: () => {
      setAsking(false)
      setForm({ member_number: '', loan_type_id: '', limit: '', expires_on: '', consent_reference: '' })
      cache.invalidateQueries({ queryKey: KEY })
    },
    onError: (e, code) => { if (needsStepUp(e)) { setAsking(true); setCodeError(code ? 'That code did not work. Try again.' : null) } },
  })
  const ready = form.member_number.trim() && form.loan_type_id && form.limit && form.expires_on && form.consent_reference.trim()
  return <div className="grid max-w-3xl gap-3 rounded border border-violet-200 bg-white p-4 text-sm">
    <h2 className="font-medium">Ask for an overdraft</h2>
    {products.data && eligible.length === 0 && <p className="text-ink-muted">First set up a loan product under Settings with "Salary advance" and "Pay into the member's FOSA account" on, and no guarantors.</p>}
    <div className="flex flex-wrap items-end gap-2">
      <label className="grid gap-1">Member number<input className={input} value={form.member_number} onChange={set('member_number')} /></label>
      <label className="grid gap-1">Product<select className={input} value={form.loan_type_id} onChange={set('loan_type_id')}>
        <option value="">Choose</option>{eligible.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <label className="grid gap-1">Limit ({currencyCode()})<input className={input + ' w-32'} inputMode="decimal" value={form.limit} onChange={set('limit')} /></label>
      <label className="grid gap-1">Until<input type="date" className={input} value={form.expires_on} onChange={set('expires_on')} /></label>
      <label className="grid gap-1">Signed application reference<input className={input} value={form.consent_reference} onChange={set('consent_reference')} /></label>
    </div>
    {ask.error && !needsStepUp(ask.error) && <p className="text-red-700">{errorMessage(ask.error)}</p>}
    <button className={button + ' w-fit'} disabled={!ready || ask.isPending} onClick={() => ask.mutate(undefined)}>Send for approval</button>
    <StepUpModal isOpen={asking} title="Confirm the overdraft" description="Enter your verification code to send this overdraft for approval."
      error={codeError} onClose={() => setAsking(false)} onSubmitCode={code => ask.mutate(code)} />
  </div>
}

function Row({ facility, canManage }: { facility: OverdraftFacility; canManage: boolean }) {
  const cache = useQueryClient()
  const [mode, setMode] = useState<'none' | 'draw' | 'end'>('none')
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  // One key per draw the clerk starts; a retry of the same draw reuses it.
  const drawKey = useRef(generateIdempotencyKey())
  const done = () => { setMode('none'); setAmount(''); setReason(''); cache.invalidateQueries({ queryKey: KEY }) }
  const draw = useMutation({
    mutationFn: () => salary.drawOverdraft(facility.id, amount, drawKey.current),
    onSuccess: () => { drawKey.current = generateIdempotencyKey(); done() },
  })
  const end = useMutation({ mutationFn: () => salary.endOverdraft(facility.id, reason), onSuccess: done })
  const error = draw.error || end.error
  return <tr className="border-t align-top">
    <td className="p-2">{facility.member_name} · {facility.member_number}<div className="text-xs text-ink-muted">{facility.loan_type.name}</div></td>
    <td className="p-2">{formatMoney(facility.limit)}</td><td className="p-2">{formatMoney(facility.owed)}</td>
    <td className="p-2">{formatMoney(facility.available)}</td>
    <td className="p-2">{day(facility.expires_on)}{facility.end_reason && <div className="text-xs text-ink-muted">{facility.end_reason}</div>}</td>
    <td className="p-2">{facility.consent_reference}</td>
    <td className="grid gap-1 p-2">
      {canManage && mode === 'none' && <span className="flex gap-2">
        <button className="text-violet-700 underline" onClick={() => setMode('draw')}>Draw</button>
        <button className="text-violet-700 underline" onClick={() => setMode('end')}>End</button>
      </span>}
      {mode === 'draw' && <span className="flex flex-wrap gap-1">
        <input className={input + ' w-28'} inputMode="decimal" placeholder={currencyCode()} value={amount} onChange={e => setAmount(e.target.value)} />
        <button className={quiet} disabled={!amount || draw.isPending} onClick={() => draw.mutate()}>Pay into FOSA</button>
        <button className={quiet} onClick={() => setMode('none')}>Cancel</button>
      </span>}
      {mode === 'end' && <span className="flex flex-wrap gap-1">
        <input className={input} placeholder="Why it is ending" value={reason} onChange={e => setReason(e.target.value)} />
        <button className={quiet} disabled={!reason.trim() || end.isPending} onClick={() => end.mutate()}>End it</button>
        <button className={quiet} onClick={() => setMode('none')}>Cancel</button>
      </span>}
      {error && <span className="text-red-700">{errorMessage(error)}</span>}
    </td>
  </tr>
}
