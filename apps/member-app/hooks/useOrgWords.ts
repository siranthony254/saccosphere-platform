import { useMembershipBySacco } from './useMembership'
import { useTerms } from './useSaccoCapabilities'
import { forOrg } from '../lib/orgWords'

/** The words of the organisation a screen is about ("credit union",
 *  "client"...), from its id, or from the slug in a /sacco/[slug] route. */
export function useOrgWords(saccoId?: string | null) {
  const terms = useTerms(saccoId ?? '')
  return { terms, say: (text: string) => forOrg(text, terms) }
}

export function useSlugOrgWords(slug?: string) {
  const { data } = useMembershipBySacco(slug ?? '')
  return useOrgWords(data?.sacco_id)
}
