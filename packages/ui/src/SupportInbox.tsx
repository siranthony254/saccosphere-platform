import { useEffect, useState, type FormEvent } from 'react'

export type InboxStatus = 'OPEN' | 'REPLIED' | 'RESOLVED'

export interface InboxRow {
  id: string
  reference: string
  topic_label: string
  status: InboxStatus
  is_late: boolean
  due_at: string
  created_at: string
  member_name: string
  member_number: string
}

export interface InboxDetail extends InboxRow {
  member_phone: string | null
  member_email: string
  item: { type: 'payment' | 'loan'; reference: string; amount: number; status: string; date: string } | null
  messages: Array<{ id: string; from_staff: boolean; body: string; created_at: string }>
}

// Who is reading: the side that answers, or the SACCO following its own tickets.
const VIEWS = {
  member: {
    answering: true, filters: ['Needs a reply', 'Waiting for the member', 'Resolved'], empty: 'Nothing is waiting for a reply.',
    numberPrefix: 'member ', us: 'Your team', them: '', reply: 'Reply to the member',
    resolved: 'Resolved. The member can reply within 14 days to reopen it.',
  },
  sacco: {
    answering: true, filters: ['Needs a reply', 'Waiting for the SACCO', 'Resolved'], empty: 'Nothing is waiting for a reply.',
    numberPrefix: '', us: 'SaccoSphere', them: '', reply: 'Reply to the SACCO',
    resolved: 'Resolved. The SACCO can reply within 14 days to reopen it.',
  },
  ownTickets: {
    answering: false, filters: ['Waiting for SaccoSphere', 'Answered', 'Resolved'], empty: 'You are not waiting for SaccoSphere.',
    numberPrefix: '', us: 'Your SACCO', them: 'SaccoSphere', reply: 'Add a message',
    resolved: 'Resolved. Not solved? Reply within 14 days to reopen it.',
  },
} as const
export type InboxView = keyof typeof VIEWS

interface Props {
  view?: InboxView
  rows: InboxRow[]
  loading: boolean
  error: boolean
  onRetry: () => void
  filter: InboxStatus | undefined
  onFilter: (status: InboxStatus | undefined) => void
  selectedId: string | null
  onSelect: (id: string | null) => void
  detail: InboxDetail | undefined
  detailError: boolean
  onReply: (data: { message: string; resolve: boolean }) => Promise<unknown>
}

const STATUSES: Array<InboxStatus | undefined> = ['OPEN', 'REPLIED', 'RESOLVED', undefined]

const day = (value: string) =>
  new Date(value).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi' })
const time = (value: string) =>
  new Date(value).toLocaleString('en-KE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Nairobi' })

function StatusPill({ row, view }: { row: InboxRow; view: InboxView }) {
  const [label, style] = row.is_late
    ? ['Late', 'bg-red-50 text-red-700']
    : row.status === 'OPEN'
      ? [`Reply by ${day(row.due_at)}`, 'bg-amber-50 text-amber-700']
      : row.status === 'REPLIED'
        ? [VIEWS[view].filters[1], 'bg-violet-50 text-violet-700']
        : ['Resolved', 'bg-mint-50 text-mint-700']
  return <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${style}`}>{label}</span>
}

/** Help conversations: members to SACCOs, members to SaccoSphere, and SACCOs to SaccoSphere. */
export function SupportInbox(props: Props) {
  const { view = 'member', rows, loading, error, onRetry, filter, onFilter, selectedId, onSelect, detail, detailError, onReply } = props
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {STATUSES.map((value, index) => (
          <button
            key={value ?? 'ALL'}
            type="button"
            aria-pressed={filter === value}
            onClick={() => onFilter(value)}
            className={`rounded-full border px-3 py-1 text-xs font-medium ${filter === value ? 'border-violet-600 bg-violet-600 text-white' : 'border-ink-faint bg-white text-ink-muted hover:text-ink'}`}
          >
            {VIEWS[view].filters[index] ?? 'All'}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(280px,2fr)_3fr]">
        <div className="rounded-[10px] border border-[#e5ede9] bg-white">
          {error ? (
            <p className="p-4 text-sm text-red-600">
              Could not load the requests. <button type="button" onClick={onRetry} className="font-semibold underline">Try again</button>
            </p>
          ) : loading ? (
            <p className="p-4 text-sm text-ink-muted">Loading requests…</p>
          ) : rows.length === 0 ? (
            <p className="p-4 text-sm text-ink-muted">{filter === 'OPEN' ? VIEWS[view].empty : 'Nothing here.'}</p>
          ) : (
            <ul>
              {rows.map((row) => (
                <li key={row.id} className="border-b border-surface-3 last:border-0">
                  <button
                    type="button"
                    aria-current={row.id === selectedId}
                    onClick={() => onSelect(row.id)}
                    className={`block w-full px-4 py-3 text-left ${row.id === selectedId ? 'bg-violet-50' : 'hover:bg-surface-2'}`}
                  >
                    <span className="block text-sm font-semibold text-ink">{row.topic_label}</span>
                    <span className="mb-1.5 mt-0.5 block text-xs text-ink-muted">
                      {row.member_name}{row.member_number ? ` · ${row.member_number}` : ''} · {day(row.created_at)}
                    </span>
                    <StatusPill row={row} view={view} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-[10px] border border-[#e5ede9] bg-white p-4">
          {!selectedId ? (
            <p className="text-sm text-ink-muted">Choose a request to read it.</p>
          ) : detailError ? (
            <p className="text-sm text-red-600">Could not load this request.</p>
          ) : !detail ? (
            <p className="text-sm text-ink-muted">Loading…</p>
          ) : (
            <Conversation key={detail.id} view={view} detail={detail} onReply={onReply} />
          )}
        </div>
      </div>
    </div>
  )
}

/** The server's own sentence. Its other fields (such as the id of an open ticket) are not for reading. */
export function inboxError(error: unknown): string {
  const { message, fields } = (error ?? {}) as { message?: string; fields?: Record<string, string[]> }
  return fields?.detail?.[0] || message || 'Could not send. Please try again.'
}

function Conversation({ view, detail, onReply }: { view: InboxView; detail: InboxDetail; onReply: Props['onReply'] }) {
  const text = VIEWS[view]
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const answered = detail.messages.some((m) => m.from_staff)

  useEffect(() => setError(''), [message])

  const send = async (resolve: boolean) => {
    setSaving(true)
    setError('')
    try {
      await onReply({ message: message.trim(), resolve })
      setMessage('')
    } catch (failure) {
      setError(inboxError(failure))
    } finally {
      setSaving(false)
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void send(false)
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-ink">{detail.topic_label}</h2>
          <p className="mt-0.5 text-xs text-ink-muted">{detail.reference} · sent {day(detail.created_at)}</p>
        </div>
        <StatusPill row={detail} view={view} />
      </div>

      <p className="mt-3 text-sm text-ink">
        {detail.member_name}{detail.member_number ? ` · ${text.numberPrefix}${detail.member_number}` : ''}
        <span className="block text-xs text-ink-muted">{[detail.member_phone, detail.member_email].filter(Boolean).join(' · ')}</span>
      </p>

      {detail.item && (
        <p className="mt-3 rounded-lg bg-surface-2 p-3 text-sm text-ink">
          About a {detail.item.type}: KES {detail.item.amount.toLocaleString('en-KE', { minimumFractionDigits: 2 })} · {day(detail.item.date)} · {detail.item.status}
          <span className="block text-xs text-ink-muted">{detail.item.reference}</span>
        </p>
      )}

      <ol className="mt-4 space-y-2">
        {detail.messages.map((m) => (
          <li key={m.id} className={`max-w-[88%] rounded-lg p-3 ${m.from_staff === text.answering ? 'ml-auto bg-violet-50' : 'bg-surface-2'}`}>
            <span className="block text-xs font-semibold text-ink-muted">{m.from_staff === text.answering ? text.us : text.them || detail.member_name} · {time(m.created_at)}</span>
            <span className="mt-1 block whitespace-pre-wrap break-words text-sm text-ink">{m.body}</span>
          </li>
        ))}
      </ol>

      {detail.status === 'RESOLVED' && <p className="mt-4 text-sm text-ink-muted">{text.resolved}</p>}
      {!(text.answering && detail.status === 'RESOLVED') && (
        <form onSubmit={submit} className="mt-4">
          <label className="block">
            <span className="mb-1 block text-xs text-ink-muted">{text.reply}</span>
            <textarea
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              rows={4}
              maxLength={2000}
              className="w-full rounded-lg border border-ink-faint bg-white p-2 text-sm text-ink"
            />
          </label>
          {error && <p role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
          <div className="mt-2 flex flex-wrap justify-end gap-2">
            {text.answering && <button
              type="button"
              disabled={saving || (!message.trim() && !answered)}
              title={answered ? undefined : 'Say what was done first'}
              onClick={() => void send(true)}
              className="rounded-lg border border-violet-600 px-4 py-2 text-sm font-semibold text-violet-700 disabled:opacity-50"
            >
              {message.trim() ? 'Send and resolve' : 'Mark as resolved'}
            </button>}
            <button type="submit" disabled={saving || !message.trim()} className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50">
              {saving ? 'Sending…' : text.answering ? 'Send reply' : detail.status === 'RESOLVED' ? 'Reopen' : 'Send'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
