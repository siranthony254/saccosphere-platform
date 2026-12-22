import { defaultTerms, featureState } from '@saccosphere/schemas'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@saccosphere/api-client'
import { saveRefreshToken } from './useAuth'

export function useCapabilities() {
  const queryClient = useQueryClient()

  const query = useQuery({
    queryKey: ['capabilities'],
    queryFn: () => api.auth.getCapabilities(),
    staleTime: 60_000,
  })

  const switchSaccoMutation = useMutation({
    mutationFn: (data: { saccoId: string; refreshToken: string }) =>
      api.auth.setActiveSacco(data.saccoId, data.refreshToken),
    onSuccess: (payload) => {
      // The backend blacklists the OLD refresh token on this call — the
      // in-memory copy is replaced inside api.auth.setActiveSacco itself,
      // but this app's own sessionStorage copy (read back on page reload)
      // needs the same replacement, or a refresh after switching SACCOs
      // resurrects an already-revoked token.
      if (payload?.refresh) saveRefreshToken(payload.refresh)
      queryClient.invalidateQueries()
    },
  })

  const isModuleEnabled = (moduleCode: string): boolean => {
    if (!query.data?.modules) return false
    const mod = query.data.modules.find((m) => m.code === moduleCode)
    return Boolean(mod?.enabled)
  }

  const effectiveSector = query.data?.sector?.effective_code ?? 'OTHER'

  const adminPermissions = query.data?.admin_permissions
  const hasAdminPermission = (code: string): boolean =>
    !!adminPermissions?.includes(code)

  return {
    ...query,
    capabilities: query.data?.capabilities ?? {},
    sector: query.data?.sector,
    effectiveSector,
    modules: query.data?.modules ?? [],
    isModuleEnabled,
    adminPermissions: adminPermissions ?? null,
    hasAdminPermission,
    switchSacco: switchSaccoMutation.mutate,
    isSwitchingSacco: switchSaccoMutation.isPending,
  }
}

export function useFeature(code: string) {
  return featureState(useCapabilities().data, code)
}

export function useTerms() {
  return useCapabilities().data?.terms ?? defaultTerms
}

export function usePermission(code: string) {
  return useCapabilities().hasAdminPermission(code)
}

export function useScreenHints() {
  const catalog = useQuery({queryKey:['admin-permission-catalog'], queryFn: api.adminRoles.getPermissionCatalog, staleTime: 60000})
  return catalog.data?.categories.flatMap(group => group.permissions) ?? []
}

export function useMultipleBranches() {
  return (useCapabilities().data?.branch_scope?.branches.length ?? 0) > 1
}
