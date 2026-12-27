import { useEffect, useState, type ReactNode } from 'react'
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { pilot, PILOT_STAGES, type PilotDetail, type PilotEdit, type PilotRow } from '@saccosphere/api-client'
import { Switch } from '@saccosphere/ui'

// Pilot SACCOs: what each SACCO is sent (the email and its private page, both
// editable and previewed here), whether they opened it, and what they answered.
// Nothing on this screen sends an email: a person sends it and marks it sent.

const STAGE_LABELS: Record<string, string> = {
  NOT_SENT: 'Not sent', SENT: 'Sent, not opened', VISITED: 'Opened', TRIED_DEMO: 'Tried the demo', REPLIED: 'Replied',
  MEETING: 'Meeting', JOINED: 'Joined', DECLINED: 'Not interested',
}
const STAGE_TONE: Record<string, string> = {
  NOT_SENT: 'bg-gray-100 text-gray-700', SENT: 'bg-amber-100 text-amber-800', VISITED: 'bg-sky-100 text-sky-800',
  TRIED_DEMO: 'bg-indigo-100 text-indigo-800', REPLIED: 'bg-emerald-100 text-emerald-800', MEETING: 'bg-emerald-100 text-emerald-800',
  JOINED: 'bg-emerald-600 text-white', DECLINED: 'bg-red-100 text-red-800',
}
const field = 'rounded-lg border p-2 text-sm'
const button = 'rounded-lg border bg-white px-3 py-2 text-sm hover:bg-gray-50 disabled:opacity-50'
const primary = 'rounded-lg bg-emerald-800 px-3 py-2 text-sm text-white disabled:opacity-50'
const day = (value: string | null) => value ? new Date(value).toLocaleString('en-KE', { timeZone: 'Africa/Nairobi', dateStyle: 'medium', timeStyle: 'short' }) : '—'

const Stage = ({ stage }: { stage: string }) =>
  <span className={'whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ' + (STAGE_TONE[stage] ?? '')}>{STAGE_LABELS[stage] ?? stage}</span>

/** Opened or not, in words: what the user asked to see at a glance. */
function opened(row: PilotRow) {
  if (!row.sent_at) return <span className="text-gray-500">Not sent yet</span>
  if (!row.visit_count) return <span className="text-amber-700">Not opened yet</span>
  return <span>Opened {row.visit_count}× · last {day(row.last_visited_at)}</span>
}
function response(row: PilotRow) {
  if (row.joined_at) return <span className="font-medium text-emerald-800">Joined {day(row.joined_at)}</span>
  if (row.declined_at) return <span className="text-red-700">Said no {day(row.declined_at)}</span>
  if (row.replied_at) return <span className="font-medium text-emerald-800">Replied {day(row.replied_at)}</span>
  return <span className="text-gray-500">No answer yet</span>
}

function Funnel({ onStage }: { onStage: (stage: string) => void }) {
  const summary = useQuery({ queryKey: ['pilot', 'summary'], queryFn: pilot.summary })
  if (!summary.data) return summary.error ? <p role="alert">{summary.error.message}</p> : null
  const r = summary.data.reached
  const steps: [string, number, string][] = [['On the list', r.total, ''], ['Sent', r.sent, 'SENT'], ['Opened', r.visited, 'VISITED'],
    ['Tried the demo', r.tried_demo, 'TRIED_DEMO'], ['Replied', r.replied, 'REPLIED'], ['Meeting', r.meeting, 'MEETING'], ['Joined', r.joined, 'JOINED']]
  return <div className="grid gap-2">
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-7">
      {steps.map(([label, n, stage]) => <button key={label} type="button" onClick={() => onStage(stage)}
        className="rounded-xl border bg-white p-3 text-left hover:border-emerald-700">
        <div className="text-xs text-gray-600">{label}</div><div className="text-xl font-bold">{n}</div>
      </button>)}
    </div>
    {!summary.data.code_emails_ready && <p className="rounded-lg border border-red-300 bg-red-50 p-2 text-sm text-red-800">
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
    <button className={primary} disabled={add.isPending || !name.trim()}>Add SACCO</button>
    {add.error && <p role="alert" className="text-sm text-red-700">{add.error.message}</p>}
  </form>
}

/** The email as the SACCO will read it, with the link made clickable. */
function EmailPreview({ to, subject, body }: { to: string; subject: string; body: string }) {
  const parts = body.split(/(https?:\/\/\S+)/g)
  return <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
    <div className="border-b bg-gray-50 p-3 text-xs text-gray-600">
      <p><strong>To:</strong> {to || <span className="text-red-700">no email address yet</span>}</p>
      <p><strong>Subject:</strong> <span className="text-gray-900">{subject}</span></p>
    </div>
    <div className="whitespace-pre-wrap p-4 text-sm leading-relaxed">
      {parts.map((part, i) => /^https?:\/\//.test(part)
        ? <a key={i} className="text-emerald-800 underline" href={part + '?preview=1'} target="_blank" rel="noreferrer">{part}</a>
        : <span key={i}>{part}</span>)}
    </div>
  </div>
}

function Timeline({ p }: { p: PilotDetail }) {
  const steps: [string, string | null][] = [['Added to the list', p.created_at], ['Invitation sent', p.sent_at], ['First opened the page', p.first_visited_at],
    ['Last opened the page', p.last_visited_at], ['Opened the demo', p.demo_opened_at], ['Replied', p.replied_at],
    ['Asked for a meeting', p.meeting_requested_at], ['Meeting', p.meeting_at], ['Joined the pilot', p.joined_at], ['Said not interested', p.declined_at]]
  return <ol className="grid gap-1 text-sm">
    {steps.map(([label, at]) => <li key={label} className="flex items-center gap-2">
      <span className={'h-2.5 w-2.5 rounded-full ' + (at ? 'bg-emerald-600' : 'bg-gray-300')} />
      <span className={at ? '' : 'text-gray-500'}>{label}</span>
      <span className="ml-auto text-gray-600">{at ? day(at) : 'not yet'}</span>
    </li>)}
    <li className="mt-1 text-xs text-gray-600">Opened {p.visit_count} time{p.visit_count === 1 ? '' : 's'} in all. Your own previews are not counted.</li>
  </ol>
}

function Answers({ p }: { p: PilotDetail }) {
  if (!p.replies.length && !p.joins.length) return <p className="text-sm text-gray-600">No answers yet. When the SACCO fills in the form on its page, it shows here.</p>
  return <div className="grid gap-2">
    {p.replies.map(r => <div key={r.id} className="grid gap-1 rounded-xl border bg-white p-3 text-sm">
      <div className="flex flex-wrap justify-between gap-2"><strong>{r.full_name}{r.role ? `, ${r.role}` : ''}</strong><span className="text-gray-600">{day(r.created_at)}</span></div>
      <p className="text-gray-700">{[r.phone, r.email].filter(Boolean).join(' · ')}</p>
      {r.member_count != null && <p><span className="text-gray-600">Members:</span> {r.member_count.toLocaleString('en-KE')}</p>}
      {!!r.interests.length && <p><span className="text-gray-600">Interested in:</span> {r.interests.join(', ')}</p>}
      {r.questions && <p><span className="text-gray-600">Questions:</span> {r.questions}</p>}
      {r.comments && <p><span className="text-gray-600">Comments:</span> {r.comments}</p>}
      {r.wants_meeting && <p className="font-medium text-emerald-800">Wants a meeting ({r.meeting_kind.toLowerCase()}){r.meeting_preference ? `: ${r.meeting_preference}` : ''}</p>}
    </div>)}
    {p.joins.map(j => <details key={j.id} className="rounded-xl border bg-white p-3 text-sm">
      <summary><strong>{j.full_name}</strong> ({j.role}) · {j.confirmed_at ? `joined ${day(j.confirmed_at)}` : 'code not confirmed yet'} · {j.may_name_us ? 'we may name them' : 'do not name them'}</summary>
      <pre className="mt-2 whitespace-pre-wrap text-xs">Terms {j.terms_version}{'\n'}{j.terms_text}</pre>
    </details>)}
  </div>
}

const TABS = ['Email', 'Their page', 'Activity and answers', 'Contact'] as const
type Tab = typeof TABS[number]

function Detail({ id, onClose }: { id: string; onClose: () => void }) {
  const cache = useQueryClient()
  const detail = useQuery({ queryKey: ['pilot', 'detail', id], queryFn: () => pilot.get(id) })
  const [edit, setEdit] = useState<PilotEdit>({})
  const [tab, setTab] = useState<Tab>('Email')
  const [copied, setCopied] = useState(false)
  useEffect(() => { setEdit({}); setCopied(false); setTab('Email') }, [id])
  const done = (row: PilotDetail) => {
    cache.setQueryData(['pilot', 'detail', id], row)
    cache.invalidateQueries({ queryKey: ['pilot', 'list'] }); cache.invalidateQueries({ queryKey: ['pilot', 'summary'] })
    setEdit({})
  }
  const save = useMutation({ mutationFn: () => pilot.edit(id, edit), onSuccess: done })
  const sent = useMutation({ mutationFn: () => pilot.markSent(id), onSuccess: done })
  const link = useMutation({ mutationFn: () => pilot.newLink(id), onSuccess: done })
  const p = detail.data
  if (!p) return <section className="rounded-xl border bg-white p-4">{detail.error ? <p role="alert">{detail.error.message}</p> : 'Loading…'}</section>
  const value = <K extends keyof PilotEdit>(k: K) => (edit[k] ?? p[k]) as string
  const set = (k: keyof PilotEdit) => (e: { target: { value: string } }) => setEdit({ ...edit, [k]: e.target.value })
  const subject = edit.draft_subject ?? p.draft.subject
  const bodyText = edit.draft_body ?? p.draft.body
  const mailto = `mailto:${encodeURIComponent(value('contact_email'))}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyText)}`
  const error = save.error ?? sent.error ?? link.error
  const unsaved = Object.keys(edit).length > 0
  const tabBody: Record<Tab, ReactNode> = {
    'Email': <div className="grid gap-4 lg:grid-cols-2">
      <div className="grid content-start gap-2">
        <p className="text-xs text-gray-600">{p.draft.edited ? 'Edited for this SACCO.' : 'From the standard template. Change anything below; the preview updates as you type.'}</p>
        <input className={field} aria-label="Subject" value={subject} onChange={e => setEdit({ ...edit, draft_subject: e.target.value })} />
        <textarea className={field + ' font-mono text-xs'} rows={16} aria-label="Email body" maxLength={5000} value={bodyText}
          onChange={e => setEdit({ ...edit, draft_body: e.target.value })} />
        <div className="flex flex-wrap gap-2">
          <button type="button" className={primary} disabled={save.isPending || !unsaved} onClick={() => save.mutate()}>Save changes</button>
          <button type="button" className={button} onClick={() => { navigator.clipboard.writeText(`${subject}\n\n${bodyText}`); setCopied(true) }}>{copied ? 'Copied' : 'Copy email'}</button>
          <a className={button + (p.do_not_contact ? ' pointer-events-none opacity-50' : '')} href={mailto}>Open in email app</a>
        </div>
      </div>
      <div className="grid content-start gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-600">What the SACCO receives</p>
        <EmailPreview to={value('contact_email')} subject={subject} body={bodyText} />
      </div>
    </div>,
    'Their page': <div className="grid gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="text-gray-700">This is the private page the link in the email opens, shown as the SACCO sees it. Your preview is not counted as a visit, and forms sent from it are not saved.</p>
        <div className="flex gap-2">
          <a className={button} href={p.invite_url + '?preview=1'} target="_blank" rel="noreferrer">Open in a new tab</a>
          <button type="button" className={button} disabled={link.isPending}
            onClick={() => confirm('Replace the private link? The old link stops working at once.') && link.mutate()}>Replace link</button>
        </div>
      </div>
      <p className="text-xs text-gray-600">Link: {p.invite_url} · works until {day(p.link_expires_at)}</p>
      <iframe title={`Private page for ${p.name}`} src={p.invite_url + '?preview=1'} className="h-[720px] w-full rounded-xl border bg-white" />
    </div>,
    'Activity and answers': <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
      <div><h3 className="mb-2 font-semibold">What happened</h3><Timeline p={p} /></div>
      <div><h3 className="mb-2 font-semibold">What they answered</h3><Answers p={p} /></div>
    </div>,
    'Contact': <div className="grid gap-2">
      <div className="grid gap-2 sm:grid-cols-2">
        <input className={field} aria-label="Contact name" placeholder="Contact name" value={value('contact_name')} onChange={set('contact_name')} />
        <input className={field} aria-label="Role" placeholder="Role" value={value('contact_role')} onChange={set('contact_role')} />
        <input className={field} aria-label="Email" placeholder="Email" value={value('contact_email')} onChange={set('contact_email')} />
        <input className={field} aria-label="Phone" placeholder="Phone" value={value('contact_phone')} onChange={set('contact_phone')} />
        <input className={field} aria-label="County" placeholder="County" value={value('county')} onChange={set('county')} />
        <input className={field} aria-label="Where we found the contact" placeholder="Where we found the contact" value={value('contact_source')} onChange={set('contact_source')} />
      </div>
      <textarea className={field} rows={3} aria-label="Notes" placeholder="Notes (only staff see these)" value={value('notes')} onChange={set('notes')} />
      <label className="grid max-w-xs text-sm">Meeting date
        <input className={field} type="datetime-local" value={(edit.meeting_at ?? p.meeting_at ?? '').slice(0, 16)}
          onChange={e => setEdit({ ...edit, meeting_at: e.target.value ? new Date(e.target.value).toISOString() : null })} />
      </label>
      <label className="flex items-center gap-2 text-sm"><Switch checked={edit.do_not_contact ?? p.do_not_contact}
        onChange={e => setEdit({ ...edit, do_not_contact: e.target.checked })} /> Do not contact</label>
      <button type="button" className={primary + ' w-fit'} disabled={save.isPending || !unsaved} onClick={() => save.mutate()}>Save changes</button>
    </div>,
  }
  return <section className="grid gap-3 rounded-xl border bg-white p-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <button type="button" className="mb-1 text-sm text-emerald-800 underline" onClick={onClose}>← All SACCOs</button>
        <h2 className="text-lg font-bold">{p.name}</h2>
        <p className="flex flex-wrap items-center gap-2 text-sm text-gray-700"><Stage stage={p.stage} /> {opened(p)} · {response(p)}</p>
      </div>
      <button type="button" className={primary} disabled={sent.isPending || !!p.sent_at || p.do_not_contact}
        onClick={() => confirm('Record that you have sent this invitation? This does not send anything.') && sent.mutate()}>
        {p.sent_at ? `Sent ${day(p.sent_at)}` : 'Mark as sent'}
      </button>
    </div>
    {p.do_not_contact && <p className="rounded-lg border border-red-300 bg-red-50 p-2 text-sm text-red-800">⚠ This SACCO asked us not to write to them. Do not send anything.</p>}
    {error && <p role="alert" className="text-sm text-red-700">{error.message}</p>}
    {unsaved && <p className="text-sm text-amber-700">You have changes that are not saved yet.</p>}
    <div role="tablist" className="flex flex-wrap gap-4 border-b text-sm">
      {TABS.map(t => <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)}
        className={'-mb-px border-b-2 pb-2 ' + (tab === t ? 'border-emerald-800 font-semibold text-emerald-900' : 'border-transparent text-gray-600')}>
        {t}{t === 'Activity and answers' && p.replies.length ? ` (${p.replies.length})` : ''}
      </button>)}
    </div>
    {tabBody[tab]}
  </section>
}

/** Every SACCO that answered, with what they said, newest first. */
function Responses({ rows, onOpen }: { rows: PilotRow[]; onOpen: (id: string) => void }) {
  const answered = rows.filter(r => r.replied_at || r.joined_at || r.declined_at)
    .sort((a, b) => (b.replied_at ?? b.joined_at ?? b.declined_at ?? '').localeCompare(a.replied_at ?? a.joined_at ?? a.declined_at ?? ''))
  const details = useQueries({ queries: answered.slice(0, 40).map(r => ({ queryKey: ['pilot', 'detail', r.id], queryFn: () => pilot.get(r.id) })) })
  if (!answered.length) return <p className="rounded-xl border bg-white p-4 text-sm text-gray-600">No SACCO has answered yet.</p>
  return <div className="grid gap-3">
    {answered.slice(0, 40).map((r, i) => <section key={r.id} className="grid gap-2 rounded-xl border bg-gray-50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" className="text-left font-semibold underline" onClick={() => onOpen(r.id)}>{r.name}</button>
        <span className="flex items-center gap-2 text-sm"><Stage stage={r.stage} /> {response(r)}</span>
      </div>
      {details[i]?.data ? <Answers p={details[i].data!} /> : <p className="text-sm text-gray-600">Loading…</p>}
    </section>)}
    {answered.length > 40 && <p className="text-sm text-gray-600">Showing the 40 newest. Filter by stage to find the rest.</p>}
  </div>
}

export function PilotOutreach() {
  const [filters, setFilters] = useState({ stage: '', county: '', search: '' })
  const [open, setOpen] = useState<string | null>(null)
  const [view, setView] = useState<'list' | 'responses'>('list')
  const summary = useQuery({ queryKey: ['pilot', 'summary'], queryFn: pilot.summary })
  const list = useQuery({ queryKey: ['pilot', 'list', filters], queryFn: () => pilot.list(filters) })
  const all = useQuery({ queryKey: ['pilot', 'list', {}], queryFn: () => pilot.list({}) })
  const answeredCount = (all.data ?? []).filter(r => r.replied_at || r.joined_at || r.declined_at).length
  return <section className="grid gap-4 p-5">
    <div>
      <h1 className="text-xl font-bold">Pilot SACCOs</h1>
      <p className="text-sm text-gray-700">See exactly what each SACCO is sent, change it where needed, and follow whether they opened it and what they answered. You send each email yourself; this screen keeps the record.</p>
    </div>
    <Funnel onStage={stage => { setOpen(null); setView('list'); setFilters({ ...filters, stage }) }} />
    {open ? <Detail id={open} onClose={() => setOpen(null)} /> : <>
      <AddProspect onAdded={setOpen} />
      <div role="tablist" className="flex gap-4 border-b text-sm">
        {([['list', 'All SACCOs'], ['responses', `Answers (${answeredCount})`]] as const).map(([key, label]) =>
          <button key={key} role="tab" type="button" aria-selected={view === key} onClick={() => setView(key)}
            className={'-mb-px border-b-2 pb-2 ' + (view === key ? 'border-emerald-800 font-semibold text-emerald-900' : 'border-transparent text-gray-600')}>{label}</button>)}
      </div>
      {view === 'responses' ? <Responses rows={all.data ?? []} onOpen={setOpen} /> : <>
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
        <div className="overflow-auto rounded-xl border bg-white">
          {list.error && <p role="alert" className="p-3">{list.error.message}</p>}
          <table className="w-full text-left text-sm">
            <thead><tr className="border-b bg-gray-50 text-xs uppercase tracking-wide text-gray-600">
              {['SACCO', 'County', 'Stage', 'Sent', 'Opened', 'Answer', ''].map(h => <th key={h} className="p-2 font-semibold">{h}</th>)}
            </tr></thead>
            <tbody>{list.data?.map(row => <tr key={row.id} className="cursor-pointer border-b hover:bg-gray-50" onClick={() => setOpen(row.id)}>
              <td className="p-2 font-medium">{row.name}{row.do_not_contact ? ' ⛔' : ''}</td>
              <td className="p-2">{row.county}</td>
              <td className="p-2"><Stage stage={row.stage} /></td>
              <td className="p-2">{row.sent_at ? day(row.sent_at) : '—'}</td>
              <td className="p-2">{opened(row)}</td>
              <td className="p-2">{response(row)}</td>
              <td className="p-2 text-emerald-800 underline">View</td>
            </tr>)}</tbody>
          </table>
          {list.isLoading && <p className="p-3 text-sm">Loading…</p>}
          {list.isSuccess && !list.data.length && <p className="p-3 text-sm">{filters.stage || filters.county || filters.search
            ? 'No SACCOs match.' : 'The list is empty. Add a SACCO above, or load the SASRA list on the server (load_sasra_prospects).'}</p>}
        </div>
      </>}
    </>}
  </section>
}
