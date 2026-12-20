import { useState } from 'react'
import { SupportInbox, type InboxStatus } from '@saccosphere/ui'
import { PageHeader } from '../../components/ui/PageHeader'
import { useReplyToRequest, useSupportInbox, useSupportInboxRequest } from '../../hooks/useSupportInbox'

export function MemberRequests() {
  const [filter, setFilter] = useState<InboxStatus | undefined>('OPEN')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const list = useSupportInbox(filter)
  const detail = useSupportInboxRequest(selectedId)
  const reply = useReplyToRequest(selectedId)

  return (
    <div className="p-5">
      <PageHeader
        title="Member requests"
        subtitle="Problems your members reported from the app"
        info="Each request also goes into your complaints register, so it counts in your SASRA returns. Members are told when you reply and when you resolve it."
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
    </div>
  )
}
