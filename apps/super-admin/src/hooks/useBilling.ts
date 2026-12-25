import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type StartBillingInput } from '@saccosphere/api-client'

export function useInvoices(params?: { status?: string; sacco_id?: string }) {
  return useQuery({
    queryKey: ['invoices', params],
    queryFn: async () => {
      const response = await api.saccoAdmin.getInvoices(params)
      return Array.isArray(response) ? response : response.results ?? []
    },
  })
}

export function useInvoice(id: string) {
  return useQuery({
    queryKey: ['invoice', id],
    queryFn: () => api.saccoAdmin.getInvoice(id),
    enabled: !!id,
  })
}

export function useDownloadInvoice() {
  return useMutation({
    mutationFn: ({ id, format }: { id: string; format?: 'pdf' }) =>
      api.saccoAdmin.downloadInvoice(id, format),
  })
}

export function useSaccosMissingPricing() {
  return useQuery({
    queryKey: ['billing', 'missing-pricing'],
    queryFn: api.superAdmin.getSaccosMissingPricing,
  })
}

export function useSaccosBillingNotStarted() {
  return useQuery({
    queryKey: ['billing', 'not-started'],
    queryFn: api.superAdmin.getSaccosBillingNotStarted,
  })
}

export function useBillingTerms(saccoId: string) {
  return useQuery({
    queryKey: ['billing', 'terms', saccoId],
    queryFn: () => api.superAdmin.getBillingTerms(saccoId),
    // Someone is about to confirm this figure: never show an old one.
    staleTime: 0,
    gcTime: 0,
  })
}

export function useStartBilling() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ saccoId, ...data }: StartBillingInput & { saccoId: string }) =>
      api.superAdmin.startBilling(saccoId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['billing', 'not-started'] })
      qc.invalidateQueries({ queryKey: ['invoices'] })
    },
  })
}

export const useIsAddingCharge = () => useIsMutating({ mutationKey: ['manual-charge'] }) > 0

export function useAddManualCharge() {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: ['manual-charge'],
    retry: false,
    mutationFn: ({ saccoId, key, ...data }: { saccoId: string; key: string; description: string; amount: string }) =>
      api.superAdmin.addManualCharge(saccoId, data, key),
    // Also after a failure: a lost response may still have created the invoice.
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['invoices'] })
      qc.invalidateQueries({ queryKey: ['revenue-summary'] })
    },
  })
}

export function useMarkInvoicePaid() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, amount, payment_ref, payment_method, withholding_amount, withholding_certificate }: {
      id: string
      amount: number
      payment_ref: string
      payment_method: 'mpesa' | 'bank' | 'internal'
      withholding_amount?: number
      withholding_certificate?: string
    }) => api.superAdmin.markInvoicePaid(id, { amount, payment_ref, payment_method, withholding_amount, withholding_certificate }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoices'] })
      qc.invalidateQueries({ queryKey: ['invoice'] })
      qc.invalidateQueries({ queryKey: ['revenue-summary'] })
      qc.invalidateQueries({ queryKey: ['all-saccos'] })
    },
  })
}
