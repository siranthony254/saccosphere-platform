import { useQuery } from '@tanstack/react-query'
import { api } from '@saccosphere/api-client'

/**
 * Capability flags for ONE SACCO the member belongs to
 * (GET /accounts/me/capabilities/ scoped with X-Sacco-ID).
 *
 * Mirrors the backend money-movement gates so the UI can explain up front
 * why an action is unavailable instead of failing at submit:
 *  - payments/transfers.py + withdrawals.py: FOSA withdrawals and internal
 *    transfers require `withdrawable_savings_allowed` (DT licence only).
 *  - payments/withdrawals.py: every withdrawal requires `payment_ready`.
 *
 * UI hint only — the backend still enforces each gate. While loading or on
 * error, `blockedReason` stays null so a transient failure never hides a
 * working feature.
 */
export function useSaccoCapabilities(saccoId?: string | null) {
  const query = useQuery({
    queryKey: ['capabilities', saccoId],
    queryFn: () => api.auth.getCapabilities(saccoId!),
    enabled: Boolean(saccoId),
    staleTime: 60_000,
  })
  return { ...query, capabilities: query.data?.capabilities ?? null }
}

export function withdrawBlockedReason(caps: ReturnType<typeof useSaccoCapabilities>['capabilities']): string | null {
  if (!caps) return null
  if (!caps.withdrawable_savings_allowed) {
    return "This SACCO isn't licensed for withdrawable (FOSA) savings, so withdrawals aren't available."
  }
  if (!caps.payment_ready) {
    return "This SACCO hasn't finished setting up M-Pesa payouts yet. Please try again later or contact your SACCO."
  }
  return null
}

export function transferBlockedReason(caps: ReturnType<typeof useSaccoCapabilities>['capabilities']): string | null {
  if (!caps) return null
  if (!caps.withdrawable_savings_allowed) {
    return "This SACCO isn't licensed for withdrawable (FOSA) savings, so transfers aren't available."
  }
  return null
}
