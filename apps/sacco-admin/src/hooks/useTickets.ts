import { usePermission } from './useCapabilities'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type SaccoTicket, type SaccoTicketDetail, type SupportRequestStatus } from '@saccosphere/api-client'
import { useAuthStore } from '../store/useAuthStore'

const inbox = api.support.saccoTickets

// The shape the shared SupportInbox shows.
const toRow = (ticket: SaccoTicket) => ({
  ...ticket, topic_label: ticket.subject, member_name: ticket.urgency_label, member_number: '',
})
const toDetail = (ticket: SaccoTicketDetail) => ({
  ...toRow(ticket), messages: ticket.messages, item: null,
  member_phone: [ticket.opened_by_name && `Sent by ${ticket.opened_by_name}`].filter(Boolean).join(' · '),
  member_email: '',
})

export function useOwnTickets(status?: SupportRequestStatus) {
  const saccoId = useAuthStore((s) => s.user?.sacco_id)
  const canRead = usePermission('SUPPORT_TICKET_VIEW')
  return useQuery({
    queryKey: ['sacco-tickets', saccoId, 'list', status ?? 'ALL'],
    queryFn: () => inbox.list(status),
    select: (rows) => rows.map(toRow),
    enabled: canRead && !!saccoId,
    staleTime: 30_000,
    refetchInterval: 60_000,
  })
}

export function useOwnTicket(id: string | null) {
  const saccoId = useAuthStore((s) => s.user?.sacco_id)
  return useQuery({
    queryKey: ['sacco-tickets', saccoId, 'detail', id],
    queryFn: () => inbox.get(id!),
    select: toDetail,
    enabled: !!id,
    staleTime: 15_000,
  })
}

export function useReplyToTicket(id: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: { message: string; resolve: boolean }) => inbox.reply(id!, { message: data.message }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sacco-tickets'] }),
  })
}

export function useOpenTicket() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: api.support.openTicket,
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
