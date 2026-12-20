import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type SaccoTicket, type SaccoTicketDetail, type SupportRequestStatus } from '@saccosphere/api-client'

const inbox = api.support.platformTickets

// The shape the shared SupportInbox shows.
const toRow = (ticket: SaccoTicket) => ({
  ...ticket, topic_label: ticket.subject, member_name: ticket.sacco_name, member_number: ticket.urgency_label,
})
const toDetail = (ticket: SaccoTicketDetail) => ({
  ...toRow(ticket), messages: ticket.messages, item: null,
  member_phone: [ticket.opened_by_name, ticket.opened_by_phone].filter(Boolean).join(' · '),
  member_email: ticket.opened_by_email,
})

export function useSaccoTickets(status?: SupportRequestStatus) {
  return useQuery({
    queryKey: ['sacco-tickets', 'platform', 'list', status ?? 'ALL'],
    queryFn: () => inbox.list(status),
    select: (rows) => rows.map(toRow),
    staleTime: 30_000,
    refetchInterval: 60_000,
  })
}

export function useSaccoTicket(id: string | null) {
  return useQuery({
    queryKey: ['sacco-tickets', 'platform', 'detail', id],
    queryFn: () => inbox.get(id!),
    select: toDetail,
    enabled: !!id,
    staleTime: 15_000,
  })
}

export function useReplyToTicket(id: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { message: string; resolve: boolean }) => inbox.reply(id!, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sacco-tickets'] }),
  })
}

/** The known-fault notice SACCOs see in their portal. */
export function usePlatformNotice() {
  return useQuery({
    queryKey: ['platform-notice'],
    queryFn: api.support.getNotice,
    staleTime: 60_000,
    refetchInterval: 120_000,
  })
}

export function useSetPlatformNotice() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: api.support.setNotice,
    onSuccess: (notice) => queryClient.setQueryData(['platform-notice'], notice),
  })
}
