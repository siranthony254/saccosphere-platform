import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { legalDocs, type LegalSuperRow, type LegalPendingVersion } from '@saccosphere/api-client'
import { LegalText, LegalReviewWarning, LoadingBlock, RedWarning, Switch, EmptyState, hasOpenPoints } from '@saccosphere/ui'
import { useAuthStore } from '../../store/useAuthStore'

const KEY = ['legal-docs']
const input = 'rounded-lg border p-2 text-sm'
const button = 'rounded-lg bg-violet-600 px-3 py-2 text-sm font-medium text-white disabled:opacity-50'
const quiet = 'rounded-lg border px-3 py-2 text-sm disabled:opacity-50'
const addDays = (days: number) => { const d = new Date(); d.setDate(d.getDate() + days); return d.toLocaleDateString('en-CA') }
const today = () => new Date().toLocaleDateString('en-CA')
const day = (iso: string) => new Date(iso + (iso.length === 10 ? 'T00:00:00' : '')).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' })
const audience = (a: LegalSuperRow['audience']) => a === 'SACCO' ? 'SACCOs' : 'Members and the public'

/** Platform documents: written here, approved by a second super admin, then shown to every SACCO (and members). */
export function LegalDocuments() {
  const [open, setOpen] = useState<string | null>(null)
  const list = useQuery({ queryKey: KEY, queryFn: legalDocs.superList, retry: false })
  if (open) return <DocumentView kind={open} onBack={() => setOpen(null)} />
  return <section className="grid gap-4 p-6">
    <header className="grid gap-1">
      <h1 className="text-lg font-semibold">Legal documents</h1>
      <p className="text-sm text-gray-600">Terms, billing terms, the data processing agreement, privacy and the rest. Every SACCO
        works under the version in force by default. A new version needs a second super admin in{' '}
        <Link className="underline" to="/approvals">Maker-Checker &amp; Grants</Link>; once approved, SACCO admins are told (and
        members, for member documents), and SACCOs can acknowledge it or raise a concern as a support ticket.</p>
    </header>
    {list.isLoading && <LoadingBlock lines={4} />}
    {list.error && <p role="alert" className="text-sm text-red-700">{(list.error as Error).message}</p>}
    {list.data?.some(d => d.in_force?.legal_review_pending) && <RedWarning>
      Some documents are working drafts written before launch and not yet reviewed by a lawyer. Have each one reviewed, then
      publish the reviewed text with "Still waiting for a lawyer's review" switched off.
    </RedWarning>}
    <div className="grid gap-3 md:grid-cols-2">
      {list.data?.map(doc => <button key={doc.kind} onClick={() => setOpen(doc.kind)}
        className="grid gap-1.5 rounded-xl border bg-white p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0">
        <span className="flex items-center justify-between gap-2">
          <span className="font-semibold">{doc.title}</span>
          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700">{audience(doc.audience)}</span>
        </span>
        {doc.in_force ? <span className="text-sm text-gray-600">Version {doc.in_force.number} in force since {day(doc.in_force.effective_from)}</span>
          : <span className="text-sm text-gray-600">Nothing in force yet</span>}
        <span className="flex flex-wrap gap-1.5 text-xs">
          {doc.in_force?.legal_review_pending && <span className="rounded-full bg-red-50 px-2 py-0.5 font-medium text-red-700 ring-1 ring-red-200">Draft, not reviewed</span>}
          {doc.coming && <span className="rounded-full bg-blue-50 px-2 py-0.5 text-blue-800">Version {doc.coming.number} from {day(doc.coming.effective_from)}</span>}
          {doc.pending && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-800">A change is waiting for approval</span>}
        </span>
      </button>)}
    </div>
  </section>
}

function DocumentView({ kind, onBack }: { kind: string; onBack: () => void }) {
  const detail = useQuery({ queryKey: [...KEY, kind], queryFn: () => legalDocs.superDetail(kind), retry: false })
  const [editing, setEditing] = useState(false)
  const doc = detail.data
  const showing = doc?.coming ?? doc?.in_force
  const latest = doc?.versions.find(v => v.status === 'PUBLISHED' && v.number === (doc.coming?.number ?? doc.in_force?.number))
  return <section className="grid gap-4 p-6">
    <button className="w-fit text-sm text-violet-700 underline" onClick={onBack}>← All documents</button>
    {detail.isLoading && <LoadingBlock lines={6} />}
    {detail.error && <p role="alert" className="text-sm text-red-700">{(detail.error as Error).message}</p>}
    {doc && <>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold">{doc.title}</h1>
          <p className="text-sm text-gray-600">For {audience(doc.audience).toLowerCase()}.
            {doc.in_force && ` Version ${doc.in_force.number} in force since ${day(doc.in_force.effective_from)}.`}
            {doc.coming && ` Version ${doc.coming.number} takes effect on ${day(doc.coming.effective_from)}.`}</p>
        </div>
        {!doc.pending && !editing && <button className={button} onClick={() => setEditing(true)}>Write a new version</button>}
      </header>
      {doc.pending && <Pending version={doc.pending} kind={kind} />}
      {editing && latest?.body !== undefined && <Editor kind={kind} base={latest.body} reviewPending={latest.legal_review_pending}
        onDone={() => setEditing(false)} />}
      {!editing && showing && <article className="grid gap-3 rounded-xl border bg-white p-5">
        {showing.legal_review_pending && <LegalReviewWarning />}
        {latest?.body && <LegalText body={latest.body} />}
      </article>}
      <History versions={doc.versions} saccoDocument={doc.audience === 'SACCO'} />
      {doc.audience === 'SACCO' && <Concerns concerns={doc.concerns} />}
    </>}
  </section>
}

function Pending({ version, kind }: { version: LegalPendingVersion; kind: string }) {
  const me = useAuthStore(s => s.user?.id)
  const cache = useQueryClient()
  const withdraw = useMutation({
    mutationFn: () => legalDocs.withdraw(version.id),
    onSuccess: () => { cache.invalidateQueries({ queryKey: KEY }); cache.invalidateQueries({ queryKey: [...KEY, kind] }) },
  })
  return <div className="grid gap-2 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm">
    <strong>A new version is waiting for a second super admin</strong>
    <p>{version.summary} Takes effect on {day(version.effective_from)}. Proposed by {version.requested_by ?? 'someone'}.
      {version.legal_review_pending ? ' Still marked as waiting for a lawyer’s review.' : ' Marked as reviewed by a lawyer.'}</p>
    <div className="flex flex-wrap gap-2">
      <Link className={quiet + ' bg-white'} to="/approvals">Open Maker-Checker &amp; Grants</Link>
      {me && version.requested_by_id === me && <button className={quiet + ' bg-white'} disabled={withdraw.isPending}
        onClick={() => { if (confirm('Withdraw this version? It will not be published.')) withdraw.mutate() }}>Withdraw it</button>}
    </div>
    {withdraw.error && <p role="alert" className="text-red-700">{(withdraw.error as Error).message}</p>}
    {version.body && <details><summary className="cursor-pointer">Read the proposed text</summary>
      <div className="mt-2 rounded-lg bg-white p-4"><LegalText body={version.body} /></div></details>}
  </div>
}

function Editor({ kind, base, reviewPending, onDone }: { kind: string; base: string; reviewPending: boolean; onDone: () => void }) {
  const cache = useQueryClient()
  const [body, setBody] = useState(base)
  const [summary, setSummary] = useState('')
  const [effective, setEffective] = useState(addDays(30))
  const [review, setReview] = useState(reviewPending)
  const [reason, setReason] = useState('')
  const save = useMutation({
    mutationFn: () => legalDocs.propose(kind, { body, summary, effective_from: effective, legal_review_pending: review, reason }),
    onSuccess: () => { cache.invalidateQueries({ queryKey: KEY }); cache.invalidateQueries({ queryKey: [...KEY, kind] }); onDone() },
  })
  const soon = effective < addDays(30)
  return <form className="grid gap-3 rounded-xl border bg-white p-4" onSubmit={e => { e.preventDefault(); save.mutate() }}>
    <p className="text-sm text-gray-600">Write the whole document. <code>## </code> starts a heading, <code>- </code> a bullet,
      a blank line a new paragraph, <code>**bold**</code>. Put open points in <code>[To confirm: …]</code>; they show in red.</p>
    <div className="grid gap-3 lg:grid-cols-2">
      <label className="grid gap-1 text-sm">Text
        <textarea className={input + ' min-h-[28rem] font-mono text-xs leading-relaxed'} value={body} onChange={e => setBody(e.target.value)} required />
      </label>
      <div className="grid content-start gap-1 text-sm">Preview
        <div className="max-h-[28rem] overflow-auto rounded-lg border bg-gray-50 p-4">
          {review && <div className="mb-3"><LegalReviewWarning /></div>}
          <LegalText body={body} />
        </div>
      </div>
    </div>
    <label className="grid gap-1 text-sm">What changed, in plain words (SACCOs see this in their notice)
      <input className={input} maxLength={500} required value={summary} onChange={e => setSummary(e.target.value)} />
    </label>
    <div className="flex flex-wrap items-end gap-4">
      <label className="grid gap-1 text-sm">Takes effect on
        <input className={input} type="date" min={today()} required value={effective} onChange={e => setEffective(e.target.value)} />
      </label>
      <label className="flex items-center gap-2 text-sm"><Switch checked={review} onChange={e => setReview(e.target.checked)} />
        Still waiting for a lawyer’s review</label>
    </div>
    {soon && <RedWarning>Less than 30 days’ notice. The Platform Terms promise SACCOs notice before a change that reduces their
      rights takes effect, unless the law or members’ safety requires it sooner. Say why in the reason.</RedWarning>}
    {!review && hasOpenPoints(body) && <RedWarning>The text still has “To confirm” points, but it is marked as reviewed. Resolve them
      or keep it marked as waiting for review.</RedWarning>}
    <label className="grid gap-1 text-sm">Reason (for the approver)
      <textarea className={input} rows={2} maxLength={2000} value={reason} onChange={e => setReason(e.target.value)} />
    </label>
    <div className="flex gap-2">
      <button className={button} disabled={save.isPending || !summary.trim() || body.trim().length < 20}>
        {save.isPending ? 'Sending…' : 'Send for approval'}</button>
      <button type="button" className={quiet} onClick={onDone}>Cancel</button>
    </div>
    {save.error && <p role="alert" className="text-sm text-red-700">{(save.error as Error).message}</p>}
  </form>
}

type Versions = Awaited<ReturnType<typeof legalDocs.superDetail>>['versions']
function History({ versions, saccoDocument }: { versions: Versions; saccoDocument: boolean }) {
  return <div className="grid gap-2">
    <h2 className="font-semibold">Versions</h2>
    <div className="overflow-x-auto rounded-xl border bg-white">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500"><tr>
          <th className="px-3 py-2">Version</th><th className="px-3 py-2">Takes effect</th><th className="px-3 py-2">Status</th>
          <th className="px-3 py-2">What changed</th>{saccoDocument && <th className="px-3 py-2">SACCOs acknowledged</th>}
          {saccoDocument && <th className="px-3 py-2">Concerns</th>}
        </tr></thead>
        <tbody className="divide-y">{versions.map(v => <tr key={v.id}>
          <td className="px-3 py-2">{v.number ?? '—'}</td>
          <td className="px-3 py-2">{day(v.effective_from)}</td>
          <td className="px-3 py-2">{v.status_label}{v.legal_review_pending && v.status === 'PUBLISHED' &&
            <span className="ml-1 text-xs text-red-700">(draft)</span>}</td>
          <td className="px-3 py-2">{v.summary}</td>
          {saccoDocument && <td className="px-3 py-2">{v.status === 'PUBLISHED' ? v.acknowledged : '—'}</td>}
          {saccoDocument && <td className="px-3 py-2">{v.status === 'PUBLISHED' ? v.concerns : '—'}</td>}
        </tr>)}</tbody>
      </table>
    </div>
  </div>
}

type ConcernRows = Awaited<ReturnType<typeof legalDocs.superDetail>>['concerns']
function Concerns({ concerns }: { concerns: ConcernRows }) {
  return <div className="grid gap-2">
    <h2 className="font-semibold">Concerns raised by SACCOs</h2>
    {concerns.length === 0 ? <div className="rounded-xl border bg-white"><EmptyState compact title="No concerns raised"
      hint="When a SACCO raises a concern it becomes a ticket in SACCO support, where you answer it." /></div>
      : <ul className="grid gap-2">{concerns.map(c => <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-white p-3 text-sm">
        <span><strong>{c.sacco.name}</strong> on version {c.version_number} · {c.raised_by ?? 'an admin'} · {day(c.created_at.slice(0, 10))}</span>
        <Link className="text-violet-700 underline" to="/sacco-support">{c.ticket_reference ?? 'Ticket'} ({(c.ticket_status ?? '').toLowerCase()})</Link>
      </li>)}</ul>}
  </div>
}
