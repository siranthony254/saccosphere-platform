import { usePermission } from './useCapabilities'
import { useQuery } from '@tanstack/react-query'
import { api } from '@saccosphere/api-client'

export function useLiquidityStatus() {
  const canRead = usePermission('DASHBOARD_LIQUIDITY_VIEW')
  return useQuery({
    enabled: canRead,
    queryKey: ['liquidity-status'],
    queryFn: api.saccoAdmin.getLiquidityStatus,
    staleTime: 30_000,
  })
}

export function useNPLDashboard() {
  const canRead = usePermission('NPL_DASHBOARD_VIEW')
  return useQuery({
    enabled: canRead,
    queryKey: ['npl-dashboard'],
    queryFn: api.saccoAdmin.getNPLDashboard,
    staleTime: 30_000,
  })
}
