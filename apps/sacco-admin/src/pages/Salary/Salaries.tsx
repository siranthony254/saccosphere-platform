import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { salary, type SalaryLine, type SalaryRun, type SweepInstruction } from '@saccosphere/api-client'
import { RedWarning } from '@saccosphere/ui'
import { currencyCode, formatMoney } from '@saccosphere/config'
import { StepUpModal } from '../../components/auth/StepUpModal'
import { errorMessage as message, needsStepUp as needsCode } from '../../hooks/apiErrors'
import { StatTile } from '../../components/ui/StatTile'
import { Overdrafts } from './Overdrafts'

const input = 'rounded border p-2 text-sm'
const button = 'rounded bg-violet-600 px-3 py-2 text-sm text-white disabled:opacity-50'
const quiet = 'rounded border px-3 py-2 text-sm disabled:opacity-50'
const cash = (v: string | null | undefined) =>
  formatMoney(v ?? 0)
const thisMonth = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Nairobi' }).slice(0, 7)

/** F-27: an employer's salary file, paid into members' FOSA accounts after a second person approves.
 *  F-28: what members owe can be taken from each salary (the salary sweep). */
export function Salaries() {
  const list = useQuery({ queryKey: ['salary', 'runs'], queryFn: salary.runs })
  const [openRun, setOpenRun] = useState<string | null>(null)
  const [tab, setTab] = useState<'runs' | 'standing' | 'overdrafts'>('runs')
  return <section className="grid gap-5 p-6">
    <header className="grid gap-1">
      <h1 className="text-xl font-semibold">Salaries into FOSA</h1>
      <p className="text-sm text-ink-muted">When an employer pays its staff's salaries to the SACCO in one bank transfer, upload the salary file here. Each row is matched by payroll number to the member's FOSA account. A second person approves before the money goes into the accounts.</p>
    </header>
    {list.isLoading && <p className="text-sm">Loading…</p>}
    {list.error && <p className="text-sm text-red-700">{message(list.error)}</p>}
    {list.data && <>
      <div className="grid gap-2">{Object.entries(list.data.warnings).filter(([k]) => list.data.sweep_available || k !== 'sweep').map(([k, w]) => <RedWarning key={k}>{w}</RedWarning>)}</div>
      {(list.data.sweep_available || list.data.overdrafts_available) && !openRun && <div className="flex gap-2 text-sm">
        <button className={tab === 'runs' ? button : quiet} onClick={() => setTab('runs')}>Salary runs</button>
        {list.data.sweep_available && <button className={tab === 'standing' ? button : quiet} onClick={() => setTab('standing')}>Standing deductions</button>}
        {list.data.overdrafts_available && <button className={tab === 'overdrafts' ? button : quiet} onClick={() => setTab('overdrafts')}>Overdrafts</button>}
      </div>}
      {openRun
        ? <RunDetail id={openRun} canPrepare={list.data.can_prepare} onBack={() => setOpenRun(null)} />
        : tab === 'standing' && list.data.sweep_available
          ? <Standing canManage={list.data.can_manage_sweep} />
          : tab === 'overdrafts' && list.data.overdrafts_available
          ? <Overdrafts canManage={list.data.can_manage_overdraft} />
          : <>
            {list.data.can_prepare && <Upload employers={list.data.employers} sweepAvailable={list.data.sweep_available}
              keepPercent={list.data.keep_percent} onDone={run => setOpenRun(run.id)} />}
            <RunList runs={list.data.runs} onOpen={setOpenRun} />
          </>}
    </>}
  </section>
}

function Upload({ employers, sweepAvailable, keepPercent, onDone }: {
  employers: { id: string; name: string }[]; sweepAvailable: boolean; keepPercent?: string; onDone: (run: SalaryRun) => void
}) {
  const cache = useQueryClient()
  const [employer, setEmployer] = useState(employers[0]?.id ?? '')
  const [period, setPeriod] = useState(thisMonth())
  const [reference, setReference] = useState('')
  const [received, setReceived] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [sweep, setSweep] = useState(true)
  const upload = useMutation({
    mutationFn: () => salary.upload({ employer_id: employer, period, bank_reference: reference, amount_received: received, file: file as File, sweep: sweepAvailable && sweep }),
    onSuccess: run => { cache.invalidateQueries({ queryKey: ['salary'] }); onDone(run) },
  })
  if (employers.length === 0) return <p className="text-sm">Add the employer and its staff payroll numbers under Payroll check-off first.</p>
  return <div className="grid max-w-3xl gap-3 rounded border border-violet-200 bg-white p-4 text-sm">
    <h2 className="font-medium">Upload a salary file</h2>
    <p className="text-ink-muted">CSV or Excel with the payroll number, name and net salary of each person. The employer's column names from check-off are used.</p>
    <div className="flex flex-wrap items-end gap-2">
      <label className="grid gap-1">Employer<select className={input} value={employer} onChange={e => setEmployer(e.target.value)}>{employers.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
      <label className="grid gap-1">Salary month<input type="month" className={input} value={period} onChange={e => setPeriod(e.target.value)} /></label>
      <label className="grid gap-1">Bank reference<input className={input} value={reference} onChange={e => setReference(e.target.value)} /></label>
      <label className="grid gap-1">Amount received ({currencyCode()})<input className={input + ' w-36'} inputMode="decimal" value={received} onChange={e => setReceived(e.target.value)} /></label>
    </div>
    <input type="file" accept=".csv,.xlsx" onChange={e => setFile(e.target.files?.[0] ?? null)} />
    {sweepAvailable && <label className="flex items-start gap-2">
      <input type="checkbox" checked={sweep} onChange={e => setSweep(e.target.checked)} />
      <span>Take what members owe from these salaries: due loan instalments first, then standing deductions. Each member keeps at least {Number(keepPercent ?? 0)}% of their salary (set in the rule book).</span>
    </label>}
    {upload.error && <p className="text-red-700">{message(upload.error)}</p>}
    <button className={button + ' w-fit'} disabled={!employer || !reference.trim() || !received || !file || upload.isPending} onClick={() => upload.mutate()}>
      {upload.isPending ? 'Checking…' : 'Upload and check'}
    </button>
  </div>
}

function RunList({ runs, onOpen }: { runs: SalaryRun[]; onOpen: (id: string) => void }) {
  if (runs.length === 0) return <p className="text-sm">No salary runs yet.</p>
  return <table className="w-full rounded border bg-white text-sm">
    <thead><tr className="text-left"><th className="p-2">Employer</th><th className="p-2">Month</th><th className="p-2">Received</th><th className="p-2">Rows</th><th className="p-2">Status</th><th className="p-2" /></tr></thead>
    <tbody>{runs.map(r => <tr key={r.id} className="border-t">
      <td className="p-2">{r.employer.name}</td><td className="p-2">{r.period}</td><td className="p-2">{cash(r.amount_received)}</td>
      <td className="p-2">{r.counts.ready + r.counts.posted} paid in{r.counts.problem ? `, ${r.counts.problem} need attention` : ''}{r.counts.set_aside ? `, ${r.counts.set_aside} set aside` : ''}</td>
      <td className="p-2">{r.status_label}</td>
      <td className="p-2"><button className="text-violet-700 underline" onClick={() => onOpen(r.id)}>Open</button></td>
    </tr>)}</tbody>
  </table>
}

function RunDetail({ id, canPrepare, onBack }: { id: string; canPrepare: boolean; onBack: () => void }) {
  const cache = useQueryClient()
  const detail = useQuery({ queryKey: ['salary', 'run', id], queryFn: () => salary.run(id) })
  const [asking, setAsking] = useState(false)
  const [codeError, setCodeError] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | 'PROBLEM'>('all')
  const update = (run: SalaryRun) => { cache.setQueryData(['salary', 'run', id], run); cache.invalidateQueries({ queryKey: ['salary', 'runs'] }) }
  const submit = useMutation({
    mutationFn: (code?: string) => salary.submit(id, code),
    onSuccess: run => { setAsking(false); update(run) },
    onError: (e, code) => { if (needsCode(e)) { setAsking(true); setCodeError(code ? 'That code did not work. Try again.' : null) } },
  })
  const cancel = useMutation({ mutationFn: () => salary.cancel(id), onSuccess: update })
  if (!detail.data) return <p className="text-sm">{detail.isError ? message(detail.error) : 'Loading…'}</p>
  const run = detail.data
  const draft = run.status === 'DRAFT' && canPrepare
  const balanced = run.difference === '0.00'
  const lines = (run.lines ?? []).filter(l => filter === 'all' || l.status === filter)
  return <section className="grid gap-4">
    <button className={quiet + ' w-fit'} onClick={onBack}>← All salary runs</button>
    <h2 className="text-lg font-semibold">{run.employer.name} · {run.period} · {run.status_label}</h2>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <StatTile title="Bank received" value={cash(run.amount_received)} note={'Ref ' + run.bank_reference} />
      <StatTile title="File adds up to" value={cash(run.file_total)} note={balanced ? 'Matches the bank' : 'Difference ' + cash(run.difference)} tone={!balanced ? 'bad' : undefined} />
      <StatTile title={run.status === 'POSTED' ? 'Paid into FOSA' : 'Ready to pay in'} value={cash(run.status === 'POSTED' ? run.amounts.posted : run.amounts.ready)}
        note={(run.status === 'POSTED' ? run.counts.posted : run.counts.ready) + ' members'} />
      <StatTile title="Set aside (Suspense)" value={cash(run.amounts.set_aside)} note={run.counts.problem ? run.counts.problem + ' rows need attention' : run.counts.set_aside + ' rows'} tone={run.counts.problem > 0 ? 'bad' : undefined} />
    </div>
    {run.status === 'POSTED' && run.sweep && <StatTile title="Taken for loans and deductions" value={cash(run.swept_total)} note="From the salaries above, after each member's share" />}
    {run.sweep && (run.status === 'DRAFT' || run.status === 'PENDING_APPROVAL') && <SweepPreviewPanel runId={run.id} />}
    {!balanced && <RedWarning>The file does not add up to the amount the bank received. Check the file or the amount, then upload again. A run that does not add up cannot be sent.</RedWarning>}
    {run.status === 'PENDING_APPROVAL' && <p className="rounded border border-amber-300 bg-amber-50 p-3 text-sm">Waiting for a second person to approve on the Maker-Checker page.</p>}
    <div className="flex gap-2 text-sm">
      <button className={filter === 'all' ? button : quiet} onClick={() => setFilter('all')}>All rows</button>
      <button className={filter === 'PROBLEM' ? button : quiet} onClick={() => setFilter('PROBLEM')}>Need attention ({run.counts.problem})</button>
    </div>
    <table className="w-full rounded border bg-white text-sm">
      <thead><tr className="text-left"><th className="p-2">Row</th><th className="p-2">Payroll no.</th><th className="p-2">Name on file</th><th className="p-2">Member</th><th className="p-2">Net salary</th>{run.status === 'POSTED' && run.sweep && <th className="p-2">Taken</th>}<th className="p-2">Status</th></tr></thead>
      <tbody>{lines.map(l => <Line key={l.id} runId={run.id} line={l} editable={draft} showTaken={run.status === 'POSTED' && run.sweep} onChange={update} />)}</tbody>
    </table>
    {draft && <div className="flex flex-wrap gap-2">
      <button className={button} disabled={!balanced || run.counts.problem > 0 || run.counts.ready === 0 || submit.isPending} onClick={() => submit.mutate(undefined)}>
        Send {cash(run.amounts.ready)} for approval
      </button>
      <button className={quiet} disabled={cancel.isPending} onClick={() => cancel.mutate()}>Cancel this run</button>
    </div>}
    {(submit.error && !needsCode(submit.error)) && <p className="text-sm text-red-700">{message(submit.error)}</p>}
    {cancel.error && <p className="text-sm text-red-700">{message(cancel.error)}</p>}
    <StepUpModal isOpen={asking} title="Confirm the salary run" description="Enter your verification code to send this salary run for approval."
      error={codeError} onClose={() => setAsking(false)} onSubmitCode={code => submit.mutate(code)} />
  </section>
}

function Line({ runId, line, editable, showTaken, onChange }: { runId: string; line: SalaryLine; editable: boolean; showTaken: boolean; onChange: (run: SalaryRun) => void }) {
  const [mode, setMode] = useState<'none' | 'match' | 'aside'>('none')
  const [value, setValue] = useState('')
  const act = useMutation({
    mutationFn: () => mode === 'match' ? salary.match(runId, line.id, value) : salary.setAside(runId, line.id, value),
    onSuccess: run => { setMode('none'); setValue(''); onChange(run) },
  })
  const tone = line.status === 'PROBLEM' ? 'text-red-700' : line.status === 'SET_ASIDE' ? 'text-amber-700' : 'text-green-700'
  return <tr className="border-t align-top">
    <td className="p-2">{line.row_number}</td><td className="p-2 font-mono">{line.payroll_number}</td><td className="p-2">{line.name_on_file}</td>
    <td className="p-2">{line.member_name ? `${line.member_name} · ${line.member_number}` : '—'}</td>
    <td className="p-2">{cash(line.amount)}</td>
    {showTaken && <td className="p-2">
      <span className="font-medium">{cash(line.swept)}</span>
      {(line.sweep_items ?? []).map((i, n) => <span key={n} className={'block text-xs ' + (i.status === 'TAKEN' ? 'text-ink-muted' : 'text-amber-700')}>
        {i.kind_label}: {i.status === 'TAKEN' ? cash(i.amount) : 'not taken'}{i.note ? ' (' + i.note + ')' : ''}
      </span>)}
    </td>}
    <td className="grid gap-1 p-2">
      <span className={tone}>{line.status_label}{line.problem ? ': ' + line.problem : ''}</span>
      {editable && line.status !== 'POSTED' && mode === 'none' && <span className="flex gap-2">
        <button className="text-violet-700 underline" onClick={() => setMode('match')}>Match to a member</button>
        {line.status !== 'SET_ASIDE' && <button className="text-violet-700 underline" onClick={() => setMode('aside')}>Set aside</button>}
      </span>}
      {mode !== 'none' && <span className="flex flex-wrap gap-1">
        <input className={input} placeholder={mode === 'match' ? 'Member number' : 'Why it is not paid in'} value={value} onChange={e => setValue(e.target.value)} />
        <button className={quiet} disabled={!value.trim() || act.isPending} onClick={() => act.mutate()}>Save</button>
        <button className={quiet} onClick={() => { setMode('none'); act.reset() }}>Cancel</button>
      </span>}
      {act.error && <span className="text-red-700">{message(act.error)}</span>}
    </td>
  </tr>
}

function SweepPreviewPanel({ runId }: { runId: string }) {
  const plan = useQuery({ queryKey: ['salary', 'sweep-preview', runId], queryFn: () => salary.sweepPreview(runId) })
  const [open, setOpen] = useState(false)
  if (!plan.data) return <p className="text-sm">{plan.isError ? message(plan.error) : 'Working out what will be taken…'}</p>
  if (!plan.data.sweep) return null
  return <div className="grid gap-2 rounded border border-red-200 bg-white p-4 text-sm">
    {plan.data.warning && <RedWarning>{plan.data.warning}</RedWarning>}
    <p><span className="font-medium">{cash(plan.data.total_to_take)}</span> will be taken for loans and standing deductions when this run is approved. Each member keeps at least {Number(plan.data.keep_percent ?? 0)}% of their salary.</p>
    <button className={quiet + ' w-fit'} onClick={() => setOpen(!open)}>{open ? 'Hide' : 'Show'} each member</button>
    {open && <table className="w-full text-sm">
      <thead><tr className="text-left"><th className="p-2">Name on file</th><th className="p-2">Salary</th><th className="p-2">To take</th><th className="p-2">Member keeps</th><th className="p-2">Details</th></tr></thead>
      <tbody>{plan.data.lines.map(l => <tr key={l.line_id} className="border-t align-top">
        <td className="p-2">{l.name_on_file} <span className="font-mono text-xs">{l.payroll_number}</span></td>
        <td className="p-2">{cash(l.amount)}</td><td className="p-2">{cash(l.to_take)}</td><td className="p-2">{cash(l.keeps)}</td>
        <td className="p-2">{l.items.length === 0 ? 'Nothing owed' : l.items.map((i, n) => <span key={n} className={'block ' + (i.amount === '0.00' ? 'text-amber-700' : '')}>
          {i.label}: {cash(i.amount)} of {cash(i.wanted)}{i.note ? ' (' + i.note + ')' : ''}
        </span>)}</td>
      </tr>)}</tbody>
    </table>}
  </div>
}

function Standing({ canManage }: { canManage: boolean }) {
  const cache = useQueryClient()
  const [status, setStatus] = useState<'ACTIVE' | 'ENDED'>('ACTIVE')
  const rows = useQuery({ queryKey: ['salary', 'standing', status], queryFn: () => salary.instructions(status) })
  const [member, setMember] = useState('')
  const [destination, setDestination] = useState<'BOSA' | 'SHARE_CAPITAL'>('BOSA')
  const [amount, setAmount] = useState('')
  const [consent, setConsent] = useState('')
  const add = useMutation({
    mutationFn: () => salary.setInstruction({ member_number: member, destination, amount, consent_reference: consent }),
    onSuccess: () => { setMember(''); setAmount(''); setConsent(''); cache.invalidateQueries({ queryKey: ['salary', 'standing'] }) },
  })
  return <section className="grid gap-4">
    <p className="text-sm text-ink-muted">A standing deduction is a fixed amount the member asked, in writing, to have taken from each salary into their BOSA deposits or share capital. It is taken after due loan instalments, and only when it fits in full. The member is told when one is set or ended.</p>
    {canManage && <div className="grid max-w-3xl gap-3 rounded border border-violet-200 bg-white p-4 text-sm">
      <h2 className="font-medium">Set a standing deduction</h2>
      <RedWarning>Only set this from the member's signed instruction, and record its reference. Money will be taken from every salary until it is ended.</RedWarning>
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1">Member number<input className={input} value={member} onChange={e => setMember(e.target.value)} /></label>
        <label className="grid gap-1">Into<select className={input} value={destination} onChange={e => setDestination(e.target.value as 'BOSA' | 'SHARE_CAPITAL')}>
          <option value="BOSA">BOSA deposits</option><option value="SHARE_CAPITAL">Share capital</option></select></label>
        <label className="grid gap-1">Amount each salary ({currencyCode()})<input className={input + ' w-36'} inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /></label>
        <label className="grid gap-1">Signed instruction reference<input className={input} value={consent} onChange={e => setConsent(e.target.value)} /></label>
      </div>
      {add.error && <p className="text-red-700">{message(add.error)}</p>}
      <button className={button + ' w-fit'} disabled={!member.trim() || !amount || !consent.trim() || add.isPending} onClick={() => add.mutate()}>Set deduction</button>
    </div>}
    <div className="flex gap-2 text-sm">
      <button className={status === 'ACTIVE' ? button : quiet} onClick={() => setStatus('ACTIVE')}>Active</button>
      <button className={status === 'ENDED' ? button : quiet} onClick={() => setStatus('ENDED')}>Ended</button>
    </div>
    {rows.isLoading && <p className="text-sm">Loading…</p>}
    {rows.error && <p className="text-sm text-red-700">{message(rows.error)}</p>}
    {rows.data && (rows.data.length === 0 ? <p className="text-sm">None.</p> : <table className="w-full rounded border bg-white text-sm">
      <thead><tr className="text-left"><th className="p-2">Member</th><th className="p-2">Into</th><th className="p-2">Each salary</th><th className="p-2">Signed instruction</th><th className="p-2">{status === 'ACTIVE' ? 'Since' : 'Ended'}</th><th className="p-2" /></tr></thead>
      <tbody>{rows.data.map(r => <StandingRow key={r.id} row={r} canManage={canManage && status === 'ACTIVE'} />)}</tbody>
    </table>)}
  </section>
}

function StandingRow({ row, canManage }: { row: SweepInstruction; canManage: boolean }) {
  const cache = useQueryClient()
  const [ending, setEnding] = useState(false)
  const [reason, setReason] = useState('')
  const end = useMutation({
    mutationFn: () => salary.endInstruction(row.id, reason),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['salary', 'standing'] }),
  })
  const day = (v: string | null) => v ? new Date(v).toLocaleDateString('en-KE') : '—'
  return <tr className="border-t align-top">
    <td className="p-2">{row.member_name} · {row.member_number}</td><td className="p-2">{row.destination_label}</td>
    <td className="p-2">{cash(row.amount)}</td><td className="p-2">{row.consent_reference}</td>
    <td className="p-2">{row.status === 'ACTIVE' ? day(row.created_at) : day(row.ended_at) + (row.end_reason ? ': ' + row.end_reason : '')}</td>
    <td className="grid gap-1 p-2">
      {canManage && !ending && <button className="text-violet-700 underline" onClick={() => setEnding(true)}>End</button>}
      {ending && <span className="flex flex-wrap gap-1">
        <input className={input} placeholder="Why it is ending" value={reason} onChange={e => setReason(e.target.value)} />
        <button className={quiet} disabled={!reason.trim() || end.isPending} onClick={() => end.mutate()}>End it</button>
        <button className={quiet} onClick={() => setEnding(false)}>Cancel</button>
      </span>}
      {end.error && <span className="text-red-700">{message(end.error)}</span>}
    </td>
  </tr>
}
