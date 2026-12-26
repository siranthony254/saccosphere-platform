import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fees, type FeeBandInput, type FeeChargeRow, type FeeTariff } from '@saccosphere/api-client'
import { RedWarning } from '@saccosphere/ui'
import { currencyCode } from '@saccosphere/config'
import { StepUpModal } from '../../components/auth/StepUpModal'
import { errorMessage, needsStepUp } from '../../hooks/apiErrors'

const input = 'rounded border p-2 text-sm'
const button = 'rounded bg-violet-600 px-3 py-2 text-sm text-white disabled:opacity-50'
const quiet = 'rounded border px-3 py-2 text-sm disabled:opacity-50'
const KEY = ['fees', 'tariffs']
const today = () => new Date().toLocaleDateString('en-CA')
const blank = (): FeeBandInput => ({ up_to: '', flat: '', percent: '', min: '', max: '' })
const asInput = (t: FeeTariff | null): FeeBandInput[] =>
  (t?.bands ?? []).map(b => ({ up_to: b.up_to ?? '', flat: b.flat, percent: b.percent, min: b.min ?? '', max: b.max ?? '' }))

/** F-32: the SACCO's own fees. Nothing is charged until a tariff is set and a second person approves it. */
export function Fees() {
  const data = useQuery({ queryKey: KEY, queryFn: fees.tariffs, retry: false })
  return <section className="grid gap-6 p-6">
    <header className="grid gap-1">
      <h1 className="text-lg font-semibold">Fees</h1>
      <p className="text-sm text-ink-muted">The fees your SACCO charges, by amount band. A change starts on the date you choose, after a second person approves it. Old tariffs are kept.</p>
    </header>
    {data.isLoading && <p className="text-sm">Loading…</p>}
    {data.error && <p role="alert" className="text-sm text-red-700">{errorMessage(data.error)}</p>}
    {data.data && <>
      <RedWarning>{data.data.warning}</RedWarning>
      {data.data.charges.map(row => <ChargeCard key={row.charge} row={row} canRequest={data.data.can_request} />)}
    </>}
  </section>
}

function ChargeCard({ row, canRequest }: { row: FeeChargeRow; canRequest: boolean }) {
  const [editing, setEditing] = useState(false)
  return <article className="grid gap-3 rounded border bg-white p-4 text-sm">
    <div><h2 className="font-medium">{row.label}</h2><p className="text-ink-muted">{row.explanation}</p></div>
    <p><span className="font-medium">Now:</span> {row.current ? `${row.current.description} (since ${row.current.effective_from}, ${row.current.board_reference})` : 'No fee.'}</p>
    {row.upcoming.map(t => <p key={t.id}><span className="font-medium">From {t.effective_from}:</span> {t.description}</p>)}
    {row.pending && <p className="text-amber-800">Waiting for approval: {row.pending.description} from {row.pending.effective_from} (asked by {row.pending.requested_by ?? 'someone'}).</p>}
    {canRequest && !row.pending && !editing && <button className={quiet + ' w-fit'} onClick={() => setEditing(true)}>Change this fee</button>}
    {editing && <Editor row={row} onDone={() => setEditing(false)} />}
    {row.history.length > 0 && <details><summary className="cursor-pointer text-ink-muted">History</summary>
      <table className="mt-2 w-full"><thead><tr className="text-left"><th className="p-1">From</th><th className="p-1">Fee</th><th className="p-1">Status</th><th className="p-1">Board minute</th><th className="p-1">Approved by</th></tr></thead>
        <tbody>{row.history.map(t => <tr key={t.id} className="border-t"><td className="p-1">{t.effective_from}</td><td className="p-1">{t.description}</td>
          <td className="p-1">{t.status_label}</td><td className="p-1">{t.board_reference}</td><td className="p-1">{t.approved_by ?? '—'}</td></tr>)}</tbody></table>
    </details>}
  </article>
}

function Editor({ row, onDone }: { row: FeeChargeRow; onDone: () => void }) {
  const cache = useQueryClient()
  const [bands, setBands] = useState<FeeBandInput[]>(() => asInput(row.current))
  const [form, setForm] = useState({ effective_from: today(), board_reference: '', note: '' })
  const [asking, setAsking] = useState(false)
  const [codeError, setCodeError] = useState<string | null>(null)
  const setBand = (i: number, k: keyof FeeBandInput, v: string) => setBands(p => p.map((b, j) => j === i ? { ...b, [k]: v } : b))
  const ask = useMutation({
    mutationFn: (code?: string) => fees.askTariff({ charge: row.charge, bands, ...form }, code),
    onSuccess: () => { setAsking(false); cache.invalidateQueries({ queryKey: KEY }); onDone() },
    onError: (e, code) => { if (needsStepUp(e)) { setAsking(true); setCodeError(code ? 'That code did not work. Try again.' : null) } },
  })
  const cur = currencyCode()
  return <div className="grid gap-3 rounded border border-violet-200 p-3">
    <p className="text-ink-muted">Each band covers amounts up to its limit; leave "Up to" empty on the last band to cover everything above. Fee = fixed + percent of the amount, kept between the least and most if given. Remove every band for no fee.</p>
    <table className="w-full"><thead><tr className="text-left"><th className="p-1">Up to ({cur})</th><th className="p-1">Fixed ({cur})</th><th className="p-1">Percent</th><th className="p-1">Least ({cur})</th><th className="p-1">Most ({cur})</th><th /></tr></thead>
      <tbody>{bands.map((b, i) => <tr key={i}>
        {(['up_to', 'flat', 'percent', 'min', 'max'] as const).map(k =>
          <td key={k} className="p-1"><input className={input + ' w-28'} inputMode="decimal" value={b[k]} placeholder={k === 'up_to' ? 'Above' : ''}
            onChange={e => setBand(i, k, e.target.value)} /></td>)}
        <td className="p-1"><button className="text-violet-700 underline" onClick={() => setBands(p => p.filter((_, j) => j !== i))}>Remove</button></td>
      </tr>)}</tbody></table>
    <button className={quiet + ' w-fit'} onClick={() => setBands(p => [...p, blank()])}>Add a band</button>
    <div className="flex flex-wrap items-end gap-2">
      <label className="grid gap-1">Starts on<input type="date" className={input} min={today()} value={form.effective_from} onChange={e => setForm(p => ({ ...p, effective_from: e.target.value }))} /></label>
      <label className="grid gap-1">Board minute<input className={input} value={form.board_reference} onChange={e => setForm(p => ({ ...p, board_reference: e.target.value }))} /></label>
      <label className="grid gap-1">Note<input className={input} value={form.note} onChange={e => setForm(p => ({ ...p, note: e.target.value }))} /></label>
    </div>
    {ask.error && !needsStepUp(ask.error) && <p className="text-red-700">{errorMessage(ask.error)}</p>}
    <div className="flex gap-2">
      <button className={button} disabled={!form.board_reference.trim() || !form.effective_from || ask.isPending} onClick={() => ask.mutate(undefined)}>Send for approval</button>
      <button className={quiet} onClick={onDone}>Cancel</button>
    </div>
    <StepUpModal isOpen={asking} title="Confirm the fee change" description="Enter your verification code to send this fee change for approval."
      error={codeError} onClose={() => setAsking(false)} onSubmitCode={code => ask.mutate(code)} />
  </div>
}
