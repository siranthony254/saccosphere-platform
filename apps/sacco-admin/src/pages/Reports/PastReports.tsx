import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { reportArchive, type ArchivedReport, type ReportKind } from '@saccosphere/api-client'
import { RedWarning } from '@saccosphere/ui'
import { StepUpModal } from '../../components/auth/StepUpModal'

const input = 'rounded border p-2 text-sm'
const button = 'rounded bg-violet-600 px-3 py-2 text-sm text-white disabled:opacity-50'
const needsCode = (e: unknown) => (e as { status?: number })?.status === 428
const message = (e: unknown) => (e as Error | null)?.message ?? ''
const size = (bytes: number) => bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB'
const number = (v: string) => Number(v).toLocaleString('en-KE', { maximumFractionDigits: 2 })

function save(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

/** F-19: reports the SACCO made before (or outside) SaccoSphere, kept so its history is not lost. */
export function PastReports() {
  const cache = useQueryClient()
  const [kindFilter, setKindFilter] = useState('')
  const [year, setYear] = useState('')
  const [showRemoved, setShowRemoved] = useState(false)
  const params = { kind: kindFilter || undefined, year: year || undefined, status: showRemoved ? 'REMOVED' : undefined }
  const list = useQuery({ queryKey: ['report-archive', params], queryFn: () => reportArchive.list(params) })
  const kinds = useQuery({ queryKey: ['report-archive', 'kinds'], queryFn: reportArchive.kinds })
  const refresh = () => cache.invalidateQueries({ queryKey: ['report-archive'] })
  const canManage = !!list.data?.can_manage
  const activeKinds = (kinds.data?.kinds ?? []).filter(k => k.active)

  return <section className="grid gap-5 p-6">
    <header className="grid gap-1">
      <h1 className="text-xl font-semibold">Past reports</h1>
      <p className="text-sm text-ink-muted">Keep the reports your SACCO made before SaccoSphere, or outside it: regulator returns, audited accounts, AGM reports and others. Only your SACCO's admins can open them; SaccoSphere staff see how many you keep, never the files.</p>
    </header>
    {(list.data?.warnings ?? []).map(w => <RedWarning key={w}>{w}</RedWarning>)}

    {canManage && activeKinds.length > 0 && list.data && <UploadForm kinds={activeKinds} maxMb={list.data.max_mb}
      accepted={list.data.accepted_types} onDone={refresh} />}

    <section className="grid gap-3 rounded border bg-white p-4">
      <div className="flex flex-wrap items-end gap-2 text-sm">
        <label className="grid gap-1">Kind
          <select className={input} value={kindFilter} onChange={e => setKindFilter(e.target.value)}>
            <option value="">All kinds</option>
            {(kinds.data?.kinds ?? []).map(k => <option key={k.id} value={k.id}>{k.name}</option>)}
          </select>
        </label>
        <label className="grid gap-1">Year the period ends
          <select className={input} value={year} onChange={e => setYear(e.target.value)}>
            <option value="">All years</option>
            {(list.data?.years ?? []).map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2 pb-2">
          <input type="checkbox" checked={showRemoved} onChange={e => setShowRemoved(e.target.checked)} /> Show removed reports
        </label>
      </div>
      {list.isLoading && <p className="text-sm">Loading…</p>}
      {list.error && <p role="alert" className="text-sm text-red-700">{message(list.error)}</p>}
      {list.data && list.data.reports.length === 0 && <p className="text-sm text-ink-muted">
        {showRemoved ? 'No removed reports.' : 'No past reports kept yet.'}{canManage && !showRemoved ? ' Use the form above to add the first one.' : ''}
      </p>}
      {list.data && list.data.reports.length > 0 && <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase text-ink-muted">
            <tr><th className="p-2">Period</th><th className="p-2">Report</th><th className="p-2">Figures</th><th className="p-2">Added</th><th className="p-2" /></tr>
          </thead>
          <tbody>
            {list.data.reports.map(r => <ReportRow key={r.id} report={r} kinds={kinds.data?.kinds ?? []} canManage={canManage} onDone={refresh} />)}
          </tbody>
        </table>
      </div>}
    </section>

    {kinds.data && <OwnKinds kinds={kinds.data.kinds.filter(k => k.own)} canManage={canManage} onDone={refresh} />}
  </section>
}

function UploadForm({ kinds, maxMb, accepted, onDone }: { kinds: ReportKind[]; maxMb: number; accepted: string[]; onDone: () => void }) {
  const [kindId, setKindId] = useState('')
  const [title, setTitle] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [note, setNote] = useState('')
  const [figures, setFigures] = useState<Record<string, string>>({})
  const [file, setFile] = useState<File | null>(null)
  const [formKey, setFormKey] = useState(0)
  const kind = kinds.find(k => k.id === kindId)
  const upload = useMutation({
    mutationFn: () => reportArchive.upload({ file: file!, kind_id: kindId, title, period_start: start, period_end: end, figures, note }),
    onSuccess: () => {
      setTitle(''); setStart(''); setEnd(''); setNote(''); setFigures({}); setFile(null); setFormKey(k => k + 1)
      onDone()
    },
  })
  const tooBig = !!file && file.size > maxMb * 1048576
  const ready = kindId && start && end && file && !tooBig && !upload.isPending

  return <section className="grid gap-3 rounded border bg-white p-4 text-sm">
    <h2 className="font-semibold">Add a past report</h2>
    <div className="grid gap-2 md:grid-cols-2">
      <label className="grid gap-1">Kind of report
        <select className={input} value={kindId} onChange={e => { setKindId(e.target.value); setFigures({}) }}>
          <option value="">Choose…</option>
          {kinds.map(k => <option key={k.id} value={k.id}>{k.name}{k.recipient ? ` (${k.recipient})` : ''}</option>)}
        </select>
      </label>
      <label className="grid gap-1">Title
        <input className={input} placeholder={kind ? `${kind.name} ${end.slice(0, 4)}` : 'For example: Audited accounts 2025'} value={title} onChange={e => setTitle(e.target.value)} />
      </label>
      <label className="grid gap-1">First day the report covers
        <input type="date" className={input} value={start} onChange={e => setStart(e.target.value)} />
      </label>
      <label className="grid gap-1">Last day the report covers
        <input type="date" className={input} value={end} onChange={e => setEnd(e.target.value)} />
      </label>
    </div>
    {kind?.description && <p className="text-xs text-ink-muted">{kind.description}</p>}
    {kind && kind.figures.length > 0 && <fieldset className="grid gap-2">
      <legend className="mb-1 font-medium">Headline figures (optional, as printed in the report)</legend>
      <div className="grid gap-2 md:grid-cols-2">
        {kind.figures.map(f => <label key={f.key} className="grid gap-1">{f.label}
          <input className={input} inputMode="decimal" value={figures[f.key] ?? ''} onChange={e => setFigures(v => ({ ...v, [f.key]: e.target.value }))} />
        </label>)}
      </div>
    </fieldset>}
    <label className="grid gap-1">Note (optional)
      <input className={input} placeholder="For example: signed copy, filed on 30 April" value={note} onChange={e => setNote(e.target.value)} />
    </label>
    <label className="grid gap-1">File ({accepted.map(t => t.toUpperCase()).join(', ')}; up to {maxMb} MB)
      <input key={formKey} type="file" accept={accepted.map(t => '.' + t).join(',')} onChange={e => setFile(e.target.files?.[0] ?? null)} />
    </label>
    {tooBig && <p className="text-red-700">This file is larger than {maxMb} MB.</p>}
    {upload.isError && <p role="alert" className="text-red-700">{message(upload.error)}</p>}
    {upload.isSuccess && <p className="text-green-700">Report kept. Your fellow admins have been told.</p>}
    <div><button className={button} disabled={!ready} onClick={() => upload.mutate()}>{upload.isPending ? 'Uploading…' : 'Keep this report'}</button></div>
  </section>
}

function ReportRow({ report, kinds, canManage, onDone }: { report: ArchivedReport; kinds: ReportKind[]; canManage: boolean; onDone: () => void }) {
  const [editing, setEditing] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [reason, setReason] = useState('')
  const [askCode, setAskCode] = useState(false)
  const [title, setTitle] = useState(report.title)
  const [note, setNote] = useState(report.note)
  const kind = kinds.find(k => k.id === report.kind.id)
  const [figures, setFigures] = useState<Record<string, string>>(() => Object.fromEntries(report.figures.map(f => [f.key, f.value])))
  const download = useMutation({ mutationFn: () => reportArchive.download(report.id), onSuccess: ({ blob, filename }) => save(blob, filename) })
  const change = useMutation({
    mutationFn: () => reportArchive.change(report.id, { title, note, figures }),
    onSuccess: () => { setEditing(false); onDone() },
  })
  const remove = useMutation({
    mutationFn: (code?: string) => reportArchive.remove(report.id, reason, code),
    onSuccess: () => { setAskCode(false); setRemoving(false); onDone() },
    onError: e => { if (needsCode(e)) setAskCode(true) },
  })
  const open = report.status === 'ACTIVE'

  return <>
    <tr className="border-t align-top">
      <td className="whitespace-nowrap p-2">{report.period_start} to {report.period_end}</td>
      <td className="p-2">
        <div className="font-medium">{report.title}</div>
        <div className="text-xs text-ink-muted">{report.kind.name} · {report.original_name} · {size(report.size_bytes)}</div>
        {report.note && <div className="text-xs">{report.note}</div>}
        {report.status !== 'ACTIVE' && <div className="text-xs font-medium text-red-700">{report.status_label}{report.removal_reason ? `: ${report.removal_reason}` : ''}</div>}
      </td>
      <td className="p-2 text-xs">{report.figures.map(f => <div key={f.key}>{f.label}: {number(f.value)}</div>)}</td>
      <td className="whitespace-nowrap p-2 text-xs">{report.uploaded_at.slice(0, 10)}<br />{report.uploaded_by ?? ''}</td>
      <td className="whitespace-nowrap p-2 text-right">
        {report.has_file && <button className="mr-2 text-violet-700 underline" onClick={() => download.mutate()}>Download</button>}
        {canManage && open && <button className="mr-2 underline" onClick={() => setEditing(v => !v)}>Correct details</button>}
        {canManage && open && <button className="text-red-700 underline" onClick={() => setRemoving(v => !v)}>Remove</button>}
        {download.isError && <div className="text-xs text-red-700">{message(download.error)}</div>}
      </td>
    </tr>
    {editing && <tr><td colSpan={5} className="bg-gray-50 p-3">
      <div className="grid gap-2 text-sm md:grid-cols-2">
        <label className="grid gap-1">Title<input className={input} value={title} onChange={e => setTitle(e.target.value)} /></label>
        <label className="grid gap-1">Note<input className={input} value={note} onChange={e => setNote(e.target.value)} /></label>
        {(kind?.figures ?? []).map(f => <label key={f.key} className="grid gap-1">{f.label}
          <input className={input} inputMode="decimal" value={figures[f.key] ?? ''} onChange={e => setFigures(v => ({ ...v, [f.key]: e.target.value }))} />
        </label>)}
      </div>
      {change.isError && <p className="text-sm text-red-700">{message(change.error)}</p>}
      <button className={button + ' mt-2'} disabled={change.isPending} onClick={() => change.mutate()}>Save details</button>
    </td></tr>}
    {removing && <tr><td colSpan={5} className="bg-red-50 p-3">
      <div className="grid gap-2 text-sm">
        <RedWarning>Removing deletes the file for good once a second admin approves. The record of what it was, who removed it and why is kept.</RedWarning>
        <input className={input} placeholder="Why should it be removed? (for example: uploaded the draft by mistake)" value={reason} onChange={e => setReason(e.target.value)} />
        {remove.isError && !needsCode(remove.error) && <p className="text-red-700">{message(remove.error)}</p>}
        <div><button className="rounded bg-red-600 px-3 py-2 text-white disabled:opacity-50" disabled={reason.trim().length < 3 || remove.isPending}
          onClick={() => remove.mutate(undefined)}>Ask to remove</button></div>
      </div>
    </td></tr>}
    {askCode && <tr><td colSpan={5}><StepUpModal isOpen title="Confirm with a one-time code"
      description="Removing a kept report deletes it once approved. Confirm it is you."
      error={remove.variables ? message(remove.error) : undefined}
      onClose={() => setAskCode(false)} onSubmitCode={code => remove.mutate(code)} /></td></tr>}
  </>
}

function OwnKinds({ kinds, canManage, onDone }: { kinds: ReportKind[]; canManage: boolean; onDone: () => void }) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [figureText, setFigureText] = useState('')
  const figures = useMemo(() => figureText.split(',').map(s => s.trim()).filter(Boolean).map(label => ({ label })), [figureText])
  const add = useMutation({
    mutationFn: () => reportArchive.addKind({ name, description, figures }),
    onSuccess: () => { setName(''); setDescription(''); setFigureText(''); onDone() },
  })
  const toggle = useMutation({ mutationFn: (k: ReportKind) => reportArchive.changeKind(k.id, { active: !k.active }), onSuccess: onDone })
  if (!canManage && kinds.length === 0) return null

  return <section className="grid gap-3 rounded border bg-white p-4 text-sm">
    <h2 className="font-semibold">Your own kinds of report</h2>
    <p className="text-ink-muted">The list above comes from SaccoSphere. If a report you keep does not fit, add your own kind; only your SACCO sees it.</p>
    {kinds.length > 0 && <ul className="grid gap-1">
      {kinds.map(k => <li key={k.id} className="flex items-center justify-between gap-2">
        <span>{k.name}{k.figures.length ? ` (figures: ${k.figures.map(f => f.label).join(', ')})` : ''}{k.active ? '' : ' · hidden'}</span>
        {canManage && <button className="underline" disabled={toggle.isPending} onClick={() => toggle.mutate(k)}>{k.active ? 'Hide' : 'Show'}</button>}
      </li>)}
    </ul>}
    {toggle.isError && <p className="text-red-700">{message(toggle.error)}</p>}
    {canManage && <div className="grid gap-2 md:grid-cols-3">
      <input className={input} placeholder="Name, for example: Branch audit reports" value={name} onChange={e => setName(e.target.value)} />
      <input className={input} placeholder="What it holds (optional)" value={description} onChange={e => setDescription(e.target.value)} />
      <input className={input} placeholder="Figures to note, separated by commas (optional)" value={figureText} onChange={e => setFigureText(e.target.value)} />
      <div><button className={button} disabled={name.trim().length < 3 || add.isPending} onClick={() => add.mutate()}>Add kind</button></div>
      {add.isError && <p className="text-red-700 md:col-span-3">{message(add.error)}</p>}
    </div>}
  </section>
}
