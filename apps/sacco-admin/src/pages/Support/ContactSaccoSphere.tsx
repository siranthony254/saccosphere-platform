import { useState, type FormEvent } from 'react'
import { SupportInbox, inboxError, type InboxStatus } from '@saccosphere/ui'
import type { SaccoTicket } from '@saccosphere/api-client'
import { PageHeader } from '../../components/ui/PageHeader'
import { useOpenTicket, useOwnTicket, useOwnTickets, usePlatformNotice, useReplyToTicket } from '../../hooks/useTickets'

const URGENCIES: Array<{ value: SaccoTicket['urgency']; label: string; helper: string }> = [
  { value: 'PAYMENTS_DOWN', label: 'Payments are down', helper: 'Nobody can pay in or be paid. Reply the same business day, or the next one after 3pm.' },
  { value: 'BROKEN', label: 'Something is broken', helper: 'A page, report or button does not work. Reply by the next business day.' },
  { value: 'QUESTION', label: 'A question', helper: 'How something works, billing or a request. Reply within 2 business days.' },
]

export function ContactSaccoSphere() {
  const [filter, setFilter] = useState<InboxStatus | undefined>()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const list = useOwnTickets(filter)
  const detail = useOwnTicket(selectedId)
  const reply = useReplyToTicket(selectedId)

  return (
    <div className="p-5">
      <PageHeader
        title="Contact SaccoSphere"
        subtitle="Tell us what you need and follow the answer here"
        info="Every admin of your SACCO can read and add to these tickets. This page keeps working even when your SACCO is suspended over an unpaid invoice."
      />
      <TicketForm onOpened={(id) => { setFilter(undefined); setSelectedId(id) }} />
      <SupportInbox
        view="ownTickets"
        rows={list.data ?? []}
        loading={list.isLoading}
        error={list.isError}
        onRetry={() => list.refetch()}
        filter={filter}
        onFilter={setFilter}
        selectedId={selectedId}
        onSelect={setSelectedId}
        detail={detail.data}
        detailError={detail.isError}
        onReply={reply.mutateAsync}
      />
    </div>
  )
}

function TicketForm({ onOpened }: { onOpened: (id: string) => void }) {
  const { data: notice } = usePlatformNotice()
  const open = useOpenTicket()
  const [urgency, setUrgency] = useState<SaccoTicket['urgency'] | null>(null)
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const ready = urgency && subject.trim().length >= 3 && message.trim().length >= 10

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!urgency) return
    open.mutate({ urgency, subject: subject.trim(), message: message.trim() }, {
      onSuccess: (ticket) => {
        setUrgency(null)
        setSubject('')
        setMessage('')
        onOpened(ticket.id)
      },
    })
  }

  const input = 'w-full rounded-lg border border-ink-faint bg-white p-2 text-sm text-ink'
  return (
    <form onSubmit={submit} className="my-4 rounded-[10px] border border-[#e5ede9] bg-white p-4">
      {notice && <p className="mb-3 text-sm text-ink">We already know about this: <strong>{notice.message}</strong> You do not need to report it.</p>}
      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-ink">What do you need?</legend>
        <div className="grid gap-2 md:grid-cols-3">
          {URGENCIES.map(({ value, label, helper }) => (
            <label key={value} className={`flex cursor-pointer gap-2 rounded-lg border p-3 ${urgency === value ? 'border-violet-600 bg-violet-50' : 'border-ink-faint'}`}>
              <input type="radio" name="urgency" checked={urgency === value} onChange={() => setUrgency(value)} className="mt-0.5" />
              <span>
                <span className="block text-sm font-semibold text-ink">{label}</span>
                <span className="mt-0.5 block text-xs text-ink-muted">{helper}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {urgency && (
        <div className="mt-3 space-y-3">
          <label className="block">
            <span className="mb-1 block text-xs text-ink-muted">Short title</span>
            <input value={subject} onChange={(event) => setSubject(event.target.value)} maxLength={120} placeholder="Deposits are not arriving" className={input} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-ink-muted">What happened?</span>
            <textarea value={message} onChange={(event) => setMessage(event.target.value)} maxLength={2000} rows={4} placeholder="When it started, who is affected and what you see." className={input} />
            <span className="mt-1 block text-xs text-ink-muted">Never include passwords or M-Pesa keys.</span>
          </label>
          {open.isError && <p role="alert" className="text-xs text-red-600">{inboxError(open.error)}</p>}
          <button type="submit" disabled={!ready || open.isPending} className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50">
            {open.isPending ? 'Sending…' : 'Send to SaccoSphere'}
          </button>
        </div>
      )}
    </form>
  )
}
