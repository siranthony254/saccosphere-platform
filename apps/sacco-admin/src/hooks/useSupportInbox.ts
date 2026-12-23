import { usePermission } from './useCapabilities'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type SupportRequestStatus } from '@saccosphere/api-client'
import { useAuthStore } from '../store/useAuthStore'

const inbox = api.support.saccoInbox

export function useSupportInbox(status?: SupportRequestStatus) {
  const saccoId = useAuthStore((s) => s.user?.sacco_id)
  const canRead = usePermission('SUPPORT_REQUEST_VIEW')
  return useQuery({
    queryKey: ['support-inbox', saccoId, 'list', status ?? 'ALL'],
    queryFn: () => inbox.list(status),
    staleTime: 30_000,
    refetchInterval: 60_000,
    enabled: canRead && !!saccoId,
  })
}

/** For the menu badge: requests waiting for a reply. */
export function useWaitingRequestCount() {
  return useSupportInbox('OPEN').data?.length ?? 0
}

export function useSupportInboxRequest(id: string | null) {
  const saccoId = useAuthStore((s) => s.user?.sacco_id)
  return useQuery({
    queryKey: ['support-inbox', saccoId, 'detail', id],
    queryFn: () => inbox.get(id!),
    enabled: !!id,
    staleTime: 15_000,
  })
}

export function useReplyToRequest(id: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { message: string; resolve: boolean }) => inbox.reply(id!, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['support-inbox'] }),
  })
}
