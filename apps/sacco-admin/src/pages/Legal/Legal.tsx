import { useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { legalDocs, type LegalSaccoRow } from '@saccosphere/api-client'
import { LegalText, LegalReviewWarning, LoadingBlock } from '@saccosphere/ui'
import { usePermission } from '../../hooks/useCapabilities'

export const LEGAL_KEY = ['legal-docs']
const day = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' })

/** The versions of a document this SACCO still has to read: the one in force and any coming one. */
export const unread = (doc: LegalSaccoRow) => [doc.in_force, doc.coming].filter(v => v && !v.acknowledged)

/** /legal (F-43): SaccoSphere's terms and policies that apply to this SACCO. */
export function Legal() {
  const { kind } = useParams()
  const list = useQuery({ queryKey: LEGAL_KEY, queryFn: legalDocs.list, retry: false })
  if (kind) return <Document kind={kind} />
  const toRead = list.data?.filter(d => unread(d).length).length ?? 0
  return <section className="grid gap-4 p-6">
    <header className="grid gap-1">
      <h1 className="text-lg font-semibold">Terms and policies</h1>
      <p className="text-sm text-ink-muted">The agreements between your SACCO and SaccoSphere. Your SACCO works under the version in
        force. When we change one, every admin is told what changed and when it takes effect, and you can acknowledge it or raise a
        concern with our team.</p>
    </header>
    {list.isLoading && <LoadingBlock lines={4} />}
    {list.error && <p role="alert" className="text-sm text-red-700">{(list.error as Error).message}</p>}
    {toRead > 0 && <p className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">
      {toRead === 1 ? 'One document has' : `${toRead} documents have`} a version your SACCO has not acknowledged yet.</p>}
    <div className="grid gap-3 md:grid-cols-2">
      {list.data?.map(doc => {
        const fresh = unread(doc).length > 0
        return <Link key={doc.kind} to={`/legal/${doc.kind}`}
          className="grid gap-1.5 rounded-xl border bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0">
          <span className="flex items-center justify-between gap-2">
            <span className="font-semibold text-ink">{doc.title}</span>
            {fresh ? <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs font-medium text-violet-800">To read</span>
              : <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-800">Acknowledged</span>}
          </span>
          {doc.in_force && <span className="text-sm text-ink-muted">Version {doc.in_force.number}, in force since {day(doc.in_force.effective_from)}</span>}
          {doc.coming && <span className="text-sm text-blue-800">Version {doc.coming.number} takes effect on {day(doc.coming.effective_from)}</span>}
          {doc.in_force?.legal_review_pending && <span className="text-xs font-medium text-red-700">Working draft, not yet reviewed by a lawyer</span>}
        </Link>
      })}
    </div>
  </section>
}

function Document({ kind }: { kind: string }) {
  const navigate = useNavigate()
  const cache = useQueryClient()
  const detail = useQuery({ queryKey: [...LEGAL_KEY, kind], queryFn: () => legalDocs.detail(kind), retry: false })
  const canRespond = usePermission('SUPPORT_TICKET_CREATE')
  const [showComing, setShowComing] = useState(true)
  const doc = detail.data
  const version = (showComing && doc?.coming) || doc?.in_force
  const done = () => { cache.invalidateQueries({ queryKey: LEGAL_KEY }) }
  const ack = useMutation({ mutationFn: (id: string) => legalDocs.acknowledge(id), onSuccess: done })
  return <section className="grid gap-4 p-6">
    <button className="w-fit text-sm text-violet-700 underline" onClick={() => navigate('/legal')}>← Terms and policies</button>
    {detail.isLoading && <LoadingBlock lines={8} />}
    {detail.error && <p role="alert" className="text-sm text-red-700">{(detail.error as Error).message}</p>}
    {doc && version && <>
      <header className="grid gap-1">
        <h1 className="text-lg font-semibold">{doc.title}</h1>
        <p className="text-sm text-ink-muted">Version {version.number} · {version === doc.coming ? 'takes effect' : 'in force since'} {day(version.effective_from)}</p>
      </header>
      {doc.coming && doc.in_force && <div className="flex flex-wrap gap-2 text-sm">
        <button className={`rounded-full px-3 py-1 ${showComing ? 'bg-violet-600 text-white' : 'border'}`} onClick={() => setShowComing(true)}>
          Coming: version {doc.coming.number}</button>
        <button className={`rounded-full px-3 py-1 ${!showComing ? 'bg-violet-600 text-white' : 'border'}`} onClick={() => setShowComing(false)}>
          In force: version {doc.in_force.number}</button>
      </div>}
      {version === doc.coming && <p className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
        <strong>What changed:</strong> {version.summary}</p>}
      <div className="grid gap-4 lg:grid-cols-[1fr_18rem]">
        <article className="grid gap-3 rounded-xl border bg-white p-5">
          {version.legal_review_pending && <LegalReviewWarning />}
          {/* The detail answer carries the text of both versions. */}
          <LegalText body={version.body ?? ''} />
        </article>
        <aside className="grid content-start gap-3">
          <div className="grid gap-2 rounded-xl border bg-white p-4 text-sm">
            {version.acknowledged
              ? <p className="text-emerald-800">Your SACCO has acknowledged this version.</p>
              : canRespond
                ? <><p>Confirm that your SACCO has read this version.</p>
                  <button className="rounded-lg bg-violet-600 px-3 py-2 font-medium text-white disabled:opacity-50"
                    disabled={ack.isPending} onClick={() => ack.mutate(version.id)}>{ack.isPending ? 'Saving…' : 'Acknowledge'}</button></>
                : <p className="text-ink-muted">An admin who can contact SaccoSphere support can acknowledge this version.</p>}
            {ack.error && <p role="alert" className="text-red-700">{(ack.error as Error).message}</p>}
          </div>
          {canRespond && <Concern versionId={version.id} />}
          {doc.history.length > 1 && <div className="grid gap-1 rounded-xl border bg-white p-4 text-sm">
            <strong>Earlier versions</strong>
            {doc.history.map(v => <span key={v.id} className="text-ink-muted">Version {v.number} from {day(v.effective_from)}: {v.summary}</span>)}
          </div>}
        </aside>
      </div>
    </>}
  </section>
}

function Concern({ versionId }: { versionId: string }) {
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')
  const send = useMutation({ mutationFn: () => legalDocs.raiseConcern(versionId, message) })
  if (send.data) return <p role="status" className="rounded-xl border bg-white p-4 text-sm">
    Sent as ticket {send.data.ticket_reference}. Our team will reply in <Link className="underline" to="/contact-saccosphere">Contact SaccoSphere</Link>.</p>
  if (!open) return <button className="rounded-xl border bg-white p-3 text-left text-sm hover:bg-gray-50" onClick={() => setOpen(true)}>
    Raise a concern about this version →</button>
  return <form className="grid gap-2 rounded-xl border bg-white p-4 text-sm" onSubmit={e => { e.preventDefault(); send.mutate() }}>
    <label className="grid gap-1">What concerns you?
      <textarea className="rounded-lg border p-2" rows={4} maxLength={4000} value={message} onChange={e => setMessage(e.target.value)}
        placeholder="For example: our board needs more notice before price rises take effect." required />
    </label>
    <p className="text-xs text-ink-muted">This opens a ticket with SaccoSphere support, answered within two business days.</p>
    <div className="flex gap-2">
      <button className="rounded-lg bg-violet-600 px-3 py-2 font-medium text-white disabled:opacity-50"
        disabled={send.isPending || message.trim().length < 10}>{send.isPending ? 'Sending…' : 'Send'}</button>
      <button type="button" className="rounded-lg border px-3 py-2" onClick={() => setOpen(false)}>Cancel</button>
    </div>
    {send.error && <p role="alert" className="text-red-700">{(send.error as Error).message}</p>}
  </form>
}
