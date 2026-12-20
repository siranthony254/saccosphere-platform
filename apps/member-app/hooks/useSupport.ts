import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type SupportContact } from '@saccosphere/api-client'
import { SUPPORT_EMAIL, SUPPORT_PHONE } from '@saccosphere/config'
import { useIsAuthenticated } from '../store/useAuthStore'

/** Shown while loading, offline, or if SaccoSphere's details were never saved. */
const FALLBACK: SupportContact = { email: SUPPORT_EMAIL, phone: SUPPORT_PHONE, whatsapp: '', hours: '', office: '' }

const hasDetails = (contact: SupportContact) => Boolean(contact.email || contact.phone || contact.whatsapp)

export function useSupportContacts() {
  const isAuthenticated = useIsAuthenticated()
  const query = useQuery({
    queryKey: ['support-contacts'],
    queryFn: api.support.getContacts,
    staleTime: 300_000,
    enabled: isAuthenticated,
  })
  return {
    ...query,
    platform: query.data && hasDetails(query.data.platform) ? query.data.platform : FALLBACK,
    saccos: query.data?.saccos ?? [],
  }
}

const REQUESTS = ['support-requests']

export function useSupportRequests() {
  const isAuthenticated = useIsAuthenticated()
  return useQuery({ queryKey: REQUESTS, queryFn: api.support.getRequests, staleTime: 30_000, enabled: isAuthenticated })
}

export function useSupportRequest(id: string) {
  const isAuthenticated = useIsAuthenticated()
  return useQuery({
    queryKey: [...REQUESTS, id],
    queryFn: () => api.support.getRequest(id),
    staleTime: 15_000,
    enabled: isAuthenticated && Boolean(id),
  })
}

export function useOpenSupportRequest() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: api.support.openRequest,
    onSuccess: (request) => {
      queryClient.setQueryData([...REQUESTS, request.id], request)
      return queryClient.invalidateQueries({ queryKey: REQUESTS, exact: true })
    },
  })
}

export function useSendSupportMessage(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (message: string) => api.support.sendMessage(id, message),
    onSuccess: (request) => {
      queryClient.setQueryData([...REQUESTS, id], request)
      return queryClient.invalidateQueries({ queryKey: REQUESTS, exact: true })
    },
  })
}
