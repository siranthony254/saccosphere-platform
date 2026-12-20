import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type SupportRequestStatus } from '@saccosphere/api-client'

const inbox = api.support.platformInbox

export function useSupportInbox(status?: SupportRequestStatus) {
  return useQuery({
    queryKey: ['support-inbox', 'platform', 'list', status ?? 'ALL'],
    queryFn: () => inbox.list(status),
    staleTime: 30_000,
    refetchInterval: 60_000,
  })
}

/** For the menu badge: requests waiting for a reply. */
export function useWaitingRequestCount() {
  return useSupportInbox('OPEN').data?.length ?? 0
}

export function useSupportInboxRequest(id: string | null) {
  return useQuery({
    queryKey: ['support-inbox', 'platform', 'detail', id],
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

export function useLateSaccos() {
  return useQuery({
    queryKey: ['support-inbox', 'late-saccos'],
    queryFn: api.support.getLateSaccos,
    staleTime: 60_000,
  })
}
