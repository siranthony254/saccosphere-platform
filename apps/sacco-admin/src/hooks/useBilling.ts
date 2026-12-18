import { useMutation, useQuery } from '@tanstack/react-query'
import { useAuthStore } from '../store/useAuthStore'
import { api } from '@saccosphere/api-client'

export function useInvoices() {
  const saccoId = useAuthStore((s) => s.saccoId)
  return useQuery({
    queryKey: ['invoices', saccoId],
    queryFn: () => api.saccoAdmin.getInvoices(),
  })
}

export function useInvoice(id: string) {
  const saccoId = useAuthStore((s) => s.saccoId)
  return useQuery({
    queryKey: ['invoice', saccoId, id],
    queryFn: () => api.saccoAdmin.getInvoice(id),
    enabled: !!id,
  })
}

export function useCurrentMonthBilling() {
  const saccoId = useAuthStore((s) => s.saccoId)
  return useQuery({
    queryKey: ['current-month-billing', saccoId],
    queryFn: () => api.saccoAdmin.getCurrentMonthBilling(),
  })
}

export function useDownloadInvoice() {
  return useMutation({
    mutationFn: ({ id, format }: { id: string; format?: 'pdf' }) =>
      api.saccoAdmin.downloadInvoice(id, format),
  })
}
