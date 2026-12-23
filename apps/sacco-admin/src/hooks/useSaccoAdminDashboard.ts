import { usePermission } from './useCapabilities'
import { useQuery } from '@tanstack/react-query'
import { QueryKeys, STALE_TIMES } from '@saccosphere/config'
import { api } from '@saccosphere/api-client'

export function useSaccoAdminDashboard() {
  const canRead = usePermission('DASHBOARD_MEMBERS_VIEW')
  return useQuery({
    enabled: canRead,
    queryKey: QueryKeys.saccoAdminDashboard(),
    queryFn: api.saccoAdmin.getDashboard,
    staleTime: STALE_TIMES.adminDashboard,
    refetchInterval: 30_000,
  })
}

export function useDisbursementsDashboard() {
  const canRead = usePermission('DASHBOARD_LOANS_VIEW')
  return useQuery({
    enabled: canRead,
    queryKey: ['disbursements-dashboard'],
    queryFn: api.saccoAdmin.getDisbursementsDashboard,
    staleTime: STALE_TIMES.adminDashboard,
    refetchInterval: 30_000,
  })
}

export function useContributionsDashboard() {
  const canRead = usePermission('DASHBOARD_SAVINGS_VIEW')
  return useQuery({
    enabled: canRead,
    queryKey: ['contributions-dashboard'],
    queryFn: api.saccoAdmin.getContributionsDashboard,
    staleTime: STALE_TIMES.adminDashboard,
    refetchInterval: 30_000,
  })
}
