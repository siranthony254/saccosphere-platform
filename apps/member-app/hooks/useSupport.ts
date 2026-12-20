import { useQuery } from '@tanstack/react-query'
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
