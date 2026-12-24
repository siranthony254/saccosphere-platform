import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { pilot, PILOT_STAGES, type PilotDetail, type PilotEdit } from '@saccosphere/api-client'

const STAGE_LABELS: Record<string, string> = {
  NOT_SENT: 'Not sent', SENT: 'Sent', VISITED: 'Visited', TRIED_DEMO: 'Tried the demo', REPLIED: 'Replied',
  MEETING: 'Meeting', JOINED: 'Joined', DECLINED: 'Not interested',
}
const field = 'rounded border p-2 text-sm'
const day = (value: string | null) => value ? new Date(value).toLocaleString('en-KE', { timeZone: 'Africa/Nairobi', dateStyle: 'medium', timeStyle: 'short' }) : '—'

function Funnel() {
  const summary = useQuery({ queryKey: ['pilot', 'summary'], queryFn: pilot.summary })
  if (!summary.data) return summary.error ? <p role="alert">{summary.error.message}</p> : null
  const r = summary.data.reached
  const steps: [string, number][] = [['On the list', r.total], ['Sent', r.sent], ['Visited', r.visited], ['Tried the demo', r.tried_demo],
    ['Replied', r.replied], ['Meeting', r.meeting], ['Joined', r.joined]]
  return <div className="grid gap-2">
    <div className="grid grid-cols-7 gap-2">
      {steps.map(([label, n]) => <div key={label} className="rounded-lg border bg-white p-3">
        <div className="text-xs text-gray-600">{label}</div><div className="text-xl font-bold">{n}</div>
      </div>)}
    </div>
    {!summary.data.code_emails_ready && <p className="rounded border border-red-300 bg-red-50 p-2 text-sm text-red-800">
      ⚠ Email is not set up on the server, so SACCOs that try to join cannot get their confirmation code. Set up email before sending invitations.
    </p>}
  </div>
}

function AddProspect({ onAdded }: { onAdded: (id: string) => void }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [county, setCounty] = useState('')
  const add = useMutation({ mutationFn: () => pilot.add({ name, contact_email: email, county }), onSuccess: row => { setName(''); setEmail(''); setCounty(''); onAdded(row.id) } })
  return <form className="flex flex-wrap items-end gap-2" onSubmit={e => { e.preventDefault(); add.mutate() }}>
    <input className={field} placeholder="SACCO name" required value={name} onChange={e => setName(e.target.value)} />
    <input className={field} placeholder="Contact email" type="email" value={email} onChange={e => setEmail(e.target.value)} />
    <input className={field} placeholder="County" value={county} onChange={e => setCounty(e.target.value)} />
    <button className="rounded bg-emerald-800 p-2 text-sm text-white disabled:opacity-50" disabled={add.isPending || !name.trim()}>Add SACCO</button>
    {add.error && <p role="alert" className="text-sm text-red-700">{add.error.message}</p>}
  </form>
}

function Detail({ id, onClose }: { id: string; onClose: () => void }) {
  const cache = useQueryClient()
  const detail = useQuery({ queryKey: ['pilot', 'detail', id], queryFn: () => pilot.get(id) })
  const [edit, setEdit] = useState<PilotEdit>({})
  const [copied, setCopied] = useState(false)
  useEffect(() => { setEdit({}); setCopied(false) }, [id])
  const done = (row: PilotDetail) => {
    cache.setQueryData(['pilot', 'detail', id], row)
    cache.invalidateQueries({ queryKey: ['pilot', 'list'] }); cache.invalidateQueries({ queryKey: ['pilot', 'summary'] })
    setEdit({})
  }
  const save = useMutation({ mutationFn: () => pilot.edit(id, edit), onSuccess: done })
  const sent = useMutation({ mutationFn: () => pilot.markSent(id), onSuccess: done })
  const link = useMutation({ mutationFn: () => pilot.newLink(id), onSuccess: done })
  const p = detail.data
  if (!p) return <aside className="rounded-xl border bg-white p-4">{detail.error ? <p role="alert">{detail.error.message}</p> : 'Loading…'}</aside>
  const value = <K extends keyof PilotEdit>(k: K) => (edit[k] ?? p[k]) as string
  const set = (k: keyof PilotEdit) => (e: { target: { value: string } }) => setEdit({ ...edit, [k]: e.target.value })
  const subject = edit.draft_subject ?? p.draft.subject
  const bodyText = edit.draft_body ?? p.draft.body
  const mailto = `mailto:${encodeURIComponent(value('contact_email'))}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyText)}`
  const error = save.error ?? sent.error ?? link.error
  return <aside className="grid gap-3 rounded-xl border bg-white p-4 text-sm">
    <div className="flex items-start justify-between">
      <div><h2 className="text-lg font-bold">{p.name}</h2><p>{STAGE_LABELS[p.stage]} · {p.licence_type} · {p.county || 'County not set'}</p></div>
      <button type="button" className="underline" onClick={onClose}>Close</button>
    </div>
    {p.do_not_contact && <p className="rounded border border-red-300 bg-red-50 p-2 text-red-800">⚠ This SACCO asked us not to write to them. Do not send anything.</p>}
    {error && <p role="alert" className="text-red-700">{error.message}</p>}
    <section className="grid gap-2">
      <h3 className="font-semibold">Contact</h3>
      <div className="grid grid-cols-2 gap-2">
        <input className={field} aria-label="Contact name" placeholder="Contact name" value={value('contact_name')} onChange={set('contact_name')} />
        <input className={field} aria-label="Role" placeholder="Role" value={value('contact_role')} onChange={set('contact_role')} />
        <input className={field} aria-label="Email" placeholder="Email" value={value('contact_email')} onChange={set('contact_email')} />
        <input className={field} aria-label="Phone" placeholder="Phone" value={value('contact_phone')} onChange={set('contact_phone')} />
        <input className={field} aria-label="County" placeholder="County" value={value('county')} onChange={set('county')} />
        <input className={field} aria-label="Where we found the contact" placeholder="Where we found the contact" value={value('contact_source')} onChange={set('contact_source')} />
      </div>
      <textarea className={field} rows={2} aria-label="Notes" placeholder="Notes (only staff see these)" value={value('notes')} onChange={set('notes')} />
      <label className="grid">Meeting date
        <input className={field} type="datetime-local" value={(edit.meeting_at ?? p.meeting_at ?? '').slice(0, 16)}
          onChange={e => setEdit({ ...edit, meeting_at: e.target.value ? new Date(e.target.value).toISOString() : null })} />
      </label>
      <label className="flex items-center gap-2"><input type="checkbox" checked={edit.do_not_contact ?? p.do_not_contact}
        onChange={e => setEdit({ ...edit, do_not_contact: e.target.checked })} /> Do not contact</label>
    </section>
    <section className="grid gap-2">
      <h3 className="font-semibold">Invitation {p.draft.edited ? '(edited)' : '(from the template)'}</h3>
      <input className={field} aria-label="Subject" value={subject} onChange={e => setEdit({ ...edit, draft_subject: e.target.value })} />
      <textarea className={field + ' font-mono text-xs'} rows={12} aria-label="Email body" maxLength={5000} value={bodyText}
        onChange={e => setEdit({ ...edit, draft_body: e.target.value })} />
      <p className="text-xs text-gray-600">Private link: {p.invite_url} · works until {day(p.link_expires_at)}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="rounded border p-2" onClick={() => { navigator.clipboard.writeText(`${subject}\n\n${bodyText}`); setCopied(true) }}>{copied ? 'Copied' : 'Copy email'}</button>
        <a className={'rounded border p-2' + (p.do_not_contact ? ' pointer-events-none opacity-50' : '')} href={mailto}>Open in email app</a>
        <a className="rounded border p-2" href={p.invite_url + '?preview=1'} target="_blank" rel="noreferrer">Preview private page</a>
        <button type="button" className="rounded border p-2 disabled:opacity-50" disabled={link.isPending}
          onClick={() => confirm('Replace the private link? The old link stops working at once.') && link.mutate()}>Replace link</button>
        <button type="button" className="rounded bg-emerald-800 p-2 text-white disabled:opacity-50" disabled={sent.isPending || !!p.sent_at || p.do_not_contact}
          onClick={() => confirm('Record that you have sent this invitation? This does not send anything.') && sent.mutate()}>
          {p.sent_at ? `Sent ${day(p.sent_at)}` : 'Mark as sent'}
        </button>
      </div>
    </section>
    <button type="button" className="w-fit rounded bg-emerald-800 p-2 text-white disabled:opacity-50" disabled={save.isPending || !Object.keys(edit).length}
      onClick={() => save.mutate()}>Save changes</button>
    <section className="grid gap-1">
      <h3 className="font-semibold">Activity</h3>
      <p>Visits: {p.visit_count} (first {day(p.first_visited_at)}, last {day(p.last_visited_at)})</p>
      <p>Demo opened: {day(p.demo_opened_at)} · Replied: {day(p.replied_at)} · Meeting asked: {day(p.meeting_requested_at)}</p>
      <p>Joined: {day(p.joined_at)} · Declined: {day(p.declined_at)}</p>
    </section>
    {p.replies.map(r => <section key={r.id} className="rounded border p-2">
      <strong>{r.full_name}</strong> · {r.role} · {r.phone} · {r.email} · {day(r.created_at)}
      {r.member_count != null && <p>{r.member_count} members</p>}
      {!!r.interests.length && <p>Interested in: {r.interests.join(', ')}</p>}
      {r.questions && <p>Questions: {r.questions}</p>}
      {r.comments && <p>Comments: {r.comments}</p>}
      {r.wants_meeting && <p className="text-emerald-800">Wants a meeting ({r.meeting_kind}): {r.meeting_preference}</p>}
    </section>)}
    {p.joins.map(j => <details key={j.id} className="rounded border p-2">
      <summary>{j.full_name} ({j.role}) · {j.confirmed_at ? `joined ${day(j.confirmed_at)}` : 'code not confirmed'} · {j.may_name_us ? 'may name them' : 'do not name them'}</summary>
      <pre className="whitespace-pre-wrap text-xs">Terms {j.terms_version}{'\n'}{j.terms_text}</pre>
    </details>)}
  </aside>
}

export function PilotOutreach() {
  const [filters, setFilters] = useState({ stage: '', county: '', search: '' })
  const [open, setOpen] = useState<string | null>(null)
  const summary = useQuery({ queryKey: ['pilot', 'summary'], queryFn: pilot.summary })
  const list = useQuery({ queryKey: ['pilot', 'list', filters], queryFn: () => pilot.list(filters) })
  return <section className="grid gap-4 p-5">
    <div>
      <h1 className="text-xl font-bold">Pilot SACCOs</h1>
      <p className="text-sm text-gray-700">Invite SACCOs to the pilot and follow each one from invitation to joining. You send each email yourself; this screen keeps the record.</p>
    </div>
    <Funnel />
    <AddProspect onAdded={setOpen} />
    <div className="flex flex-wrap gap-2">
      <input className={field} placeholder="Search by name" value={filters.search} onChange={e => setFilters({ ...filters, search: e.target.value })} />
      <select className={field} aria-label="Stage" value={filters.stage} onChange={e => setFilters({ ...filters, stage: e.target.value })}>
        <option value="">All stages</option>
        {PILOT_STAGES.map(s => <option key={s} value={s}>{STAGE_LABELS[s]} ({summary.data?.stages[s] ?? 0})</option>)}
      </select>
      <select className={field} aria-label="County" value={filters.county} onChange={e => setFilters({ ...filters, county: e.target.value })}>
        <option value="">All counties</option>
        {summary.data?.counties.map(c => <option key={c} value={c}>{c}</option>)}
      </select>
    </div>
    <div className={open ? 'grid grid-cols-[1fr_1.2fr] gap-4' : ''}>
      <div className="overflow-auto rounded-xl border bg-white">
        {list.error && <p role="alert" className="p-3">{list.error.message}</p>}
        <table className="w-full text-left text-sm">
          <thead><tr className="border-b">{['SACCO', 'County', 'Stage', 'Sent', 'Visits'].map(h => <th key={h} className="p-2">{h}</th>)}</tr></thead>
          <tbody>{list.data?.map(row => <tr key={row.id} className={'cursor-pointer border-b hover:bg-gray-50' + (open === row.id ? ' bg-emerald-50' : '')} onClick={() => setOpen(row.id)}>
            <td className="p-2">{row.name}{row.do_not_contact ? ' ⛔' : ''}</td><td className="p-2">{row.county}</td>
            <td className="p-2">{STAGE_LABELS[row.stage]}</td><td className="p-2">{row.sent_at ? day(row.sent_at) : '—'}</td><td className="p-2">{row.visit_count}</td>
          </tr>)}</tbody>
        </table>
        {list.isSuccess && !list.data.length && <p className="p-3 text-sm">No SACCOs match.</p>}
      </div>
      {open && <Detail id={open} onClose={() => setOpen(null)} />}
    </div>
  </section>
}
