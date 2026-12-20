import { useState, type FormEvent } from 'react'
import { SupportInbox, type InboxStatus } from '@saccosphere/ui'
import { Card } from '../../components/ui/Card'
import { PageHeader } from '../../components/ui/PageHeader'
import { usePlatformNotice, useReplyToTicket, useSaccoTicket, useSaccoTickets, useSetPlatformNotice } from '../../hooks/useTickets'

export function SaccoSupport() {
  const [filter, setFilter] = useState<InboxStatus | undefined>('OPEN')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const list = useSaccoTickets(filter)
  const detail = useSaccoTicket(selectedId)
  const reply = useReplyToTicket(selectedId)

  return (
    <div className="p-5">
      <PageHeader
        title="SACCO support"
        subtitle="SACCOs asking SaccoSphere for help"
        info="Payments down: reply the same business day. Something broken: the next one. A question: within 2 business days. Payments down also sends you an SMS."
      />
      <NoticeCard />
      <SupportInbox
        view="sacco"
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

/** One notice on every SACCO portal, so each SACCO does not have to report the same fault. */
function NoticeCard() {
  const notice = usePlatformNotice()
  const save = useSetPlatformNotice()
  const [message, setMessage] = useState('')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    save.mutate(message.trim(), { onSuccess: () => setMessage('') })
  }

  return (
    <Card title="Notice to all SACCOs" className="my-4">
      {notice.isError ? (
        <p className="text-sm text-red-600">Could not load the notice.</p>
      ) : notice.data ? (
        <div className="mb-3 flex flex-wrap items-center gap-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-700">
          <p className="flex-1"><strong>Showing now:</strong> {notice.data.message}</p>
          <button type="button" disabled={save.isPending} onClick={() => save.mutate('')} className="font-semibold underline">Remove</button>
        </div>
      ) : (
        <p className="mb-3 text-sm text-ink-muted">No notice is showing. Use one when a fault affects many SACCOs.</p>
      )}
      <form onSubmit={submit} className="flex flex-wrap gap-2">
        <input
          aria-label="Notice"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          maxLength={300}
          placeholder="M-Pesa payments are delayed. We are working on it."
          className="min-w-[220px] flex-1 rounded-lg border border-ink-faint bg-white p-2 text-sm text-ink"
        />
        <button type="submit" disabled={!message.trim() || save.isPending} className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          {notice.data ? 'Replace notice' : 'Show notice'}
        </button>
      </form>
      {save.isError && <p role="alert" className="mt-2 text-xs text-red-600">{(save.error as { message?: string }).message || 'Could not save. Please try again.'}</p>}
    </Card>
  )
}
