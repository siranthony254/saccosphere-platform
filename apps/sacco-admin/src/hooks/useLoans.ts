import { usePermission } from './useCapabilities'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { QueryKeys } from '@saccosphere/config'
import { api } from '@saccosphere/api-client'

export function useAdminLoans(filters?: { status?: string }) {
  const canRead = usePermission('LOAN_APPROVAL_QUEUE_VIEW')
  return useQuery({
    enabled: canRead,
    queryKey: QueryKeys.adminLoans(filters),
    queryFn: () => api.saccoAdmin.getLoanApprovals(filters?.status),
  })
}

export function useReviewLoan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string } & Parameters<typeof api.saccoAdmin.reviewLoan>[1]) =>
      api.saccoAdmin.reviewLoan(id, data),
    onSuccess: () => {
      for (const key of ['admin-loans', 'disbursements-dashboard', 'disbursement-history', 'approvals', 'admin-members'])
        qc.invalidateQueries({ queryKey: [key] })
    },
  })
}

// A CRB check must exist before a loan can be approved. Refreshes the approval
// queue so the new crb_* fields show up on the row.
export function useRunCRBCheck() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ loanId, force_refresh, reason }: { loanId: string; force_refresh?: boolean; reason?: string }) =>
      api.saccoAdmin.runCRBCheck(loanId, { force_refresh, reason }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-loans'] }),
  })
}

export function useLoanDisbursementAudit(loanId: string | null) {
  return useQuery({
    queryKey: ['loan-disbursement-audit', loanId],
    queryFn: () => api.saccoAdmin.getLoanDisbursementAudit(loanId!),
    enabled: !!loanId,
  })
}

export function useB2CStatus(conversationId: string) {
  return useQuery({
    queryKey: ['b2c-status', conversationId],
    queryFn: () => api.saccoAdmin.getB2CStatus(conversationId),
    enabled: !!conversationId,
    refetchInterval: (query) => (['pending','sent','submitted','unknown'].includes(query.state.data?.status ?? '') ? 5000 : false), // Poll only while pending
  })
}

export function useDisbursementHistory() {
  const canRead = usePermission('B2C_DISBURSEMENT_HISTORY_VIEW')
  return useQuery({
    enabled: canRead,
    queryKey: ['disbursement-history'],
    queryFn: api.saccoAdmin.getDisbursements,
  })
}

// P17: loan restructuring/rescheduling/top-up/buy-off/penalty-waiver.
export function useLoanRestructures(loanId: string | null) {
  return useQuery({
    queryKey: ['loan-restructures', loanId],
    queryFn: () => api.saccoAdmin.getLoanRestructures(loanId!),
    enabled: !!loanId,
  })
}

export function useRequestLoanRestructure(loanId: string | null) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: Parameters<typeof api.saccoAdmin.requestLoanRestructure>[1]) =>
      api.saccoAdmin.requestLoanRestructure(loanId!, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['loan-restructures', loanId] }),
  })
}
