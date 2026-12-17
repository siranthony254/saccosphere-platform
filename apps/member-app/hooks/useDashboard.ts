import { useQuery } from '@tanstack/react-query'
import { QueryKeys, STALE_TIMES } from '@saccosphere/config'
import { api } from '@saccosphere/api-client'
import { useIsAuthenticated } from '../store/useAuthStore'

export function useDashboard() {
  const isAuthenticated = useIsAuthenticated()
  return useQuery({
    queryKey: QueryKeys.dashboard(),
    queryFn: api.member.getDashboard,
    staleTime: STALE_TIMES.dashboard,
    gcTime: 300_000, // Keep in cache for 5 minutes
    enabled: isAuthenticated, // Only fetch when authenticated
  })
}

export function useDashboardState() {
  const isAuthenticated = useIsAuthenticated()
  return useQuery({
    queryKey: ['dashboard-state'],
    queryFn: api.member.getState,
    staleTime: 60_000,
    enabled: isAuthenticated, // Only fetch when authenticated
  })
}

export function useDashboardActivity(limit?: number) {
  const isAuthenticated = useIsAuthenticated()
  return useQuery({
    queryKey: ['dashboard-activity', limit],
    queryFn: () => api.member.getActivity({ limit }),
    staleTime: 60_000,
    enabled: isAuthenticated, // Only fetch when authenticated
  })
}
