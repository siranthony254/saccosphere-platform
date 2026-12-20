import { useState } from 'react'
import { SupportInbox, type InboxStatus } from '@saccosphere/ui'
import { PageHeader } from '../../components/ui/PageHeader'
import { Card } from '../../components/ui/Card'
import { useLateSaccos, useReplyToRequest, useSupportInbox, useSupportInboxRequest } from '../../hooks/useSupportInbox'

export function MemberRequests() {
  const [filter, setFilter] = useState<InboxStatus | undefined>('OPEN')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const list = useSupportInbox(filter)
  const detail = useSupportInboxRequest(selectedId)
  const reply = useReplyToRequest(selectedId)
  const late = useLateSaccos()

  return (
    <div className="p-5">
      <PageHeader
        title="Member requests"
        subtitle="Problems with the app itself. Reply within 2 business days"
        info="Questions about savings, loans and membership go straight to the member's SACCO. You see how many of those are late, not what was said."
      />
      <SupportInbox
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

      <Card title="SACCOs with late replies" className="mt-5">
        {late.isError ? (
          <p className="text-sm text-red-600">Could not load this list.</p>
        ) : late.isLoading ? (
          <p className="text-sm text-ink-muted">Loading…</p>
        ) : !late.data?.length ? (
          <p className="text-sm text-ink-muted">No SACCO has a late reply.</p>
        ) : (
          <ul className="divide-y divide-surface-3">
            {late.data.map((row) => (
              <li key={row.sacco_id} className="flex justify-between py-2 text-sm text-ink">
                <span>{row.sacco_name}</span>
                <span className="font-semibold text-red-600">{row.late} late</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
