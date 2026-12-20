import { useState } from 'react'
import { toast } from 'react-hot-toast'
import type { PilotProspectDetail, PilotProspectInput } from '@saccosphere/api-client'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import {
  useMarkPilotSent,
  usePilotProspect,
  useReplacePilotLink,
  useUpdatePilotProspect,
} from '../../hooks/usePilotSaccos'
import { STAGE_LABEL, STAGE_VARIANT, errorText, formatDate } from './pilotLabels'

const SECTORS = [
  ['', 'Not set'],
  ['EDUCATION', 'Education'],
  ['HEALTHCARE', 'Healthcare'],
  ['AGRICULTURE', 'Agriculture'],
  ['TRANSPORT', 'Transport'],
  ['GOVERNMENT', 'Government'],
  ['TECHNOLOGY', 'Technology'],
  ['FINANCE', 'Finance'],
  ['RETAIL', 'Retail'],
  ['OTHER', 'Other'],
]
const MEETING_KIND = { '': '', VISIT: 'a visit', VIDEO: 'a video call', PHONE: 'a phone call' }

const label = 'block text-[11px] text-ink-muted'
const input = 'mt-1 w-full rounded-md border border-mid bg-surface px-2.5 py-2 text-[13px] text-ink'
const primary = 'rounded-md bg-indigo-600 px-3.5 py-2 text-[12px] font-semibold text-white disabled:opacity-40'
const secondary = 'rounded-md border border-mid bg-surface px-3.5 py-2 text-[12px] text-ink disabled:opacity-40'
const heading = 'mb-2 text-[12px] font-semibold text-ink'

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast.success(`${what} copied.`)
  } catch {
    toast.error('Your browser blocked copying. Select the text and copy it instead.')
  }
}

// <input type="datetime-local"> has no time zone; meetings are in Nairobi (UTC+3).
const toLocalInput = (iso: string | null) =>
  iso ? new Date(Date.parse(iso) + 3 * 3_600_000).toISOString().slice(0, 16) : ''
const fromLocalInput = (value: string) => (value ? `${value}:00+03:00` : null)

export function PilotSaccoDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const { data, error } = usePilotProspect(id)
  return (
    <Card
      title={data?.name ?? 'SACCO'}
      action={
        <div className="flex items-center gap-3">
          {data && <Badge variant={STAGE_VARIANT[data.stage]}>{STAGE_LABEL[data.stage]}</Badge>}
          <button onClick={onClose} className="text-[11px] text-ink-muted hover:text-ink">
            Close
          </button>
        </div>
      }
      className="mb-4"
    >
      {data ? (
        <Body prospect={data} />
      ) : (
        <p className="text-xs text-ink-muted">{error ? 'Could not load this SACCO.' : 'Loading…'}</p>
      )}
    </Card>
  )
}

function Body({ prospect }: { prospect: PilotProspectDetail }) {
  return (
    <div className="space-y-6">
      <p className="text-[12px] text-ink-muted">
        {[
          prospect.register_number && `No. ${prospect.register_number} on the SASRA ${prospect.register_year} list`,
          prospect.physical_location,
          prospect.postal_address,
          prospect.county,
        ]
          .filter(Boolean)
          .join(' · ') || 'Added by hand'}
      </p>
      <Progress prospect={prospect} />
      {prospect.joins.length > 0 && <Joins prospect={prospect} />}
      {prospect.replies.length > 0 && <Replies prospect={prospect} />}
      <Facts prospect={prospect} />
      <Invitation prospect={prospect} />
    </div>
  )
}

function Progress({ prospect }: { prospect: PilotProspectDetail }) {
  const steps: [string, string | null][] = [
    ['Sent', prospect.sent_at],
    ['First visit', prospect.first_visited_at],
    [`Last visit (${prospect.visit_count} in all)`, prospect.last_visited_at],
    ['Tried the demo', prospect.demo_opened_at],
    ['Replied', prospect.replied_at],
    ['Asked to meet', prospect.meeting_requested_at],
    ['Joined', prospect.joined_at],
    ...(prospect.declined_at ? [['Said no', prospect.declined_at] as [string, string]] : []),
  ]
  return (
    <dl className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
      {steps.map(([name, date]) => (
        <div key={name}>
          <dt className="text-[10px] uppercase tracking-wide text-ink-faint">{name}</dt>
          <dd className="mt-0.5 text-[13px] font-medium text-ink">{formatDate(date, true)}</dd>
        </div>
      ))}
    </dl>
  )
}

function Joins({ prospect }: { prospect: PilotProspectDetail }) {
  return (
    <section>
      <h3 className={heading}>Joining</h3>
      <ul className="space-y-2">
        {prospect.joins.map((join) => (
          <li key={join.id} className="rounded-md bg-surface-2 p-3 text-[13px] text-ink">
            <Badge variant={join.confirmed_at ? 'success' : 'warning'}>
              {join.confirmed_at ? 'Confirmed' : 'Not confirmed'}
            </Badge>{' '}
            <strong>{join.full_name}</strong>, {join.role} ·{' '}
            <a className="text-violet-600 hover:underline" href={`mailto:${join.email}`}>
              {join.email}
            </a>{' '}
            · {formatDate(join.confirmed_at ?? join.created_at, true)}
            <div className="mt-1 text-[12px] text-ink-muted">
              {join.may_name_us
                ? 'We may name them as a pilot SACCO.'
                : 'They did not agree to be named. Don’t use their name outside the team.'}
            </div>
            <details className="mt-1 text-[12px] text-ink-muted">
              <summary className="cursor-pointer">What they agreed to ({join.terms_version})</summary>
              <p className="mt-1 whitespace-pre-wrap">{join.terms_text}</p>
            </details>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Replies({ prospect }: { prospect: PilotProspectDetail }) {
  return (
    <section>
      <h3 className={heading}>What they told us</h3>
      <ul className="space-y-2">
        {prospect.replies.map((reply) => (
          <li key={reply.id} className="rounded-md bg-surface-2 p-3 text-[13px] text-ink">
            <div>
              <strong>{reply.full_name}</strong>
              {reply.role && `, ${reply.role}`} ·{' '}
              <a className="text-violet-600 hover:underline" href={`tel:${reply.phone.replace(/[^\d+]/g, '')}`}>
                {reply.phone}
              </a>
              {reply.email && (
                <>
                  {' · '}
                  <a className="text-violet-600 hover:underline" href={`mailto:${reply.email}`}>
                    {reply.email}
                  </a>
                </>
              )}
              {reply.member_count && ` · ${reply.member_count.toLocaleString('en-KE')} members`}
              <span className="text-ink-muted"> · {formatDate(reply.created_at, true)}</span>
            </div>
            {reply.wants_meeting && (
              <p className="mt-1.5 font-medium text-amber-700">
                Wants {MEETING_KIND[reply.meeting_kind] || 'to meet'}
                {reply.meeting_preference && `: ${reply.meeting_preference}`}
              </p>
            )}
            {reply.interests.length > 0 && <p className="mt-1.5">Useful to them: {reply.interests.join(', ')}</p>}
            {reply.questions && <p className="mt-1.5 whitespace-pre-wrap">Questions: {reply.questions}</p>}
            {reply.comments && <p className="mt-1.5 whitespace-pre-wrap">Comments: {reply.comments}</p>}
          </li>
        ))}
      </ul>
    </section>
  )
}

function Facts({ prospect }: { prospect: PilotProspectDetail }) {
  const update = useUpdatePilotProspect(prospect.id)
  const saved: PilotProspectInput = {
    sector: prospect.sector,
    contact_name: prospect.contact_name,
    contact_role: prospect.contact_role,
    contact_email: prospect.contact_email,
    contact_phone: prospect.contact_phone,
    contact_source: prospect.contact_source,
    notes: prospect.notes,
    meeting_at: prospect.meeting_at,
    do_not_contact: prospect.do_not_contact,
  }
  const [edits, setEdits] = useState<PilotProspectInput>({})
  const form = { ...saved, ...edits }
  const set = (change: PilotProspectInput) => setEdits((e) => ({ ...e, ...change }))

  const save = () =>
    update.mutate(edits, {
      onSuccess: () => {
        setEdits({})
        toast.success('Saved.')
      },
      onError: (e) => toast.error(errorText(e, 'Could not save.')),
    })

  const text = (name: 'contact_name' | 'contact_role' | 'contact_email' | 'contact_phone' | 'contact_source', title: string) => (
    <label className={label}>
      {title}
      <input value={form[name] ?? ''} onChange={(e) => set({ [name]: e.target.value })} className={input} />
    </label>
  )

  return (
    <section>
      <h3 className={heading}>Contact and notes</h3>
      <div className="grid gap-3 md:grid-cols-3">
        {text('contact_name', 'Contact name')}
        {text('contact_role', 'Role')}
        {text('contact_email', 'Email')}
        {text('contact_phone', 'Phone')}
        {text('contact_source', 'Where we found these details')}
        <label className={label}>
          Sector
          <select value={form.sector} onChange={(e) => set({ sector: e.target.value })} className={input}>
            {SECTORS.map(([value, title]) => (
              <option key={value} value={value}>
                {title}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          Meeting agreed for (Nairobi time)
          <input
            type="datetime-local"
            value={toLocalInput(form.meeting_at ?? null)}
            onChange={(e) => set({ meeting_at: fromLocalInput(e.target.value) })}
            className={input}
          />
        </label>
        <label className={`${label} md:col-span-2`}>
          Internal notes (never shown to the SACCO)
          <textarea rows={2} value={form.notes} onChange={(e) => set({ notes: e.target.value })} className={input} />
        </label>
      </div>
      <div className="mt-3 flex items-center justify-between gap-4">
        <label className="flex items-center gap-2 text-[12px] text-ink">
          <input
            type="checkbox"
            checked={form.do_not_contact}
            onChange={(e) => set({ do_not_contact: e.target.checked })}
          />
          Do not contact this SACCO again
        </label>
        <button onClick={save} disabled={!Object.keys(edits).length || update.isPending} className={primary}>
          {update.isPending ? 'Saving…' : 'Save'}
        </button>
      </div>
    </section>
  )
}

function Invitation({ prospect }: { prospect: PilotProspectDetail }) {
  const update = useUpdatePilotProspect(prospect.id)
  const sent = useMarkPilotSent(prospect.id)
  const newLink = useReplacePilotLink(prospect.id)
  const [subject, setSubject] = useState<string | null>(null)
  const [body, setBody] = useState<string | null>(null)
  const shown = { subject: subject ?? prospect.draft.subject, body: body ?? prospect.draft.body }
  const dirty = shown.subject !== prospect.draft.subject || shown.body !== prospect.draft.body
  const busy = update.isPending || sent.isPending || newLink.isPending
  const onError = (e: unknown) => toast.error(errorText(e, 'That did not go through.'))

  const reset = () => {
    setSubject(null)
    setBody(null)
  }
  const saveDraft = (draft_subject: string, draft_body: string, message: string) =>
    update.mutate(
      { draft_subject, draft_body },
      {
        onSuccess: () => {
          reset()
          toast.success(message)
        },
        onError,
      },
    )

  return (
    <section>
      <h3 className={heading}>Invitation</h3>
      {prospect.do_not_contact && (
        <p className="mb-3 rounded-md bg-red-50 px-3 py-2 text-[12px] text-red-800">
          This SACCO asked us not to write. Please don’t send it an invitation.
        </p>
      )}
      <div className="mb-3 flex flex-wrap items-center gap-2 text-[12px]">
        <span className="text-ink-muted">Private link:</span>
        <code className="break-all rounded bg-surface-2 px-2 py-1 text-ink">{prospect.invite_url}</code>
        <button onClick={() => void copy(prospect.invite_url, 'Link')} className={secondary}>
          Copy link
        </button>
        <a href={`${prospect.invite_url}?preview=1`} target="_blank" rel="noreferrer" className={secondary}>
          Preview page
        </a>
        <button
          disabled={busy}
          onClick={() => {
            if (window.confirm('Make a new link? The old one stops working straight away, also in emails already sent.')) {
              newLink.mutate(undefined, {
                onSuccess: () => {
                  reset()
                  toast.success('New link ready.')
                },
                onError,
              })
            }
          }}
          className={secondary}
        >
          Make a new link
        </button>
        <span className="text-ink-muted">
          {prospect.link_expires_at ? `Works until ${formatDate(prospect.link_expires_at)}` : 'Has no end date until it is sent'}
        </span>
      </div>

      <label className={label}>
        Subject
        <input value={shown.subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} className={input} />
      </label>
      <label className={`${label} mt-3`}>
        Email
        <textarea
          rows={14}
          value={shown.body}
          maxLength={5000}
          onChange={(e) => setBody(e.target.value)}
          className={`${input} leading-relaxed`}
        />
      </label>
      {!shown.body.includes(prospect.invite_url) && (
        <p className="mt-2 text-[12px] text-red-600">This email no longer contains the private link.</p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          disabled={!dirty || busy}
          onClick={() => saveDraft(shown.subject, shown.body, 'Email saved.')}
          className={primary}
        >
          Save my changes
        </button>
        {prospect.draft.edited && (
          <button disabled={busy} onClick={() => saveDraft('', '', 'Back to the standard email.')} className={secondary}>
            Use the standard email
          </button>
        )}
        <button onClick={() => void copy(shown.subject, 'Subject')} className={secondary}>
          Copy subject
        </button>
        <button onClick={() => void copy(shown.body, 'Email')} className={secondary}>
          Copy email
        </button>
        <button
          disabled={Boolean(prospect.sent_at) || prospect.do_not_contact || busy}
          onClick={() => sent.mutate(undefined, { onSuccess: () => toast.success('Marked as sent.'), onError })}
          className={secondary}
        >
          {prospect.sent_at ? `Sent ${formatDate(prospect.sent_at)}` : 'I have sent it'}
        </button>
      </div>
    </section>
  )
}
