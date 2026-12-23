import { usePermission } from './useCapabilities'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@saccosphere/api-client'

export function useKycQueue(params?: { status?: string }) {
  const canRead = usePermission('KYC_QUEUE_VIEW')
  return useQuery({
    enabled: canRead,
    queryKey: ['kyc-queue', params],
    queryFn: () => api.saccoAdmin.getKycQueue(params),
  })
}

export function useReviewKyc() {
  const cache = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...decision }: { id: string } & Parameters<typeof api.saccoAdmin.reviewKyc>[1]) =>
      api.saccoAdmin.reviewKyc(id, decision),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['kyc-queue'] }),
  })
}
