import { canReviewLoan } from '../../hooks/access'
import { useCapabilities, useMultipleBranches } from '../../hooks/useCapabilities'
import { StepUpModal } from '../../components/auth/StepUpModal'
import { useState } from 'react'
import { useAdminLoans, useReviewLoan, useRunCRBCheck } from '../../hooks/useLoans'
import { InfoTip } from '@saccosphere/ui'
import { Badge } from '../../components/ui/Badge'
import { currencyCode } from '@saccosphere/config'

const STATUS_VARIANT: Record<string, 'success' | 'warning' | 'error' | 'violet'> = {
  PENDING_APPROVAL: 'warning',
  UNDER_REVIEW: 'violet',
  APPROVED: 'success',
  REJECTED: 'error',
  DISBURSED: 'success',
  BOARD_REVIEW: 'violet',
}

// Strict backend status transition rules:
// PENDING_APPROVAL / BOARD_REVIEW -> UNDER_REVIEW or REJECTED
// UNDER_REVIEW -> APPROVED or REJECTED
const VALID_TRANSITIONS: Record<string, { canMoveToReview: boolean; canApprove: boolean; canReject: boolean }> = {
  PENDING_APPROVAL: { canMoveToReview: true, canApprove: false, canReject: true },
  BOARD_REVIEW: { canMoveToReview: true, canApprove: false, canReject: true },
  UNDER_REVIEW: { canMoveToReview: false, canApprove: true, canReject: true },
  APPROVED: { canMoveToReview: false, canApprove: false, canReject: false },
  REJECTED: { canMoveToReview: false, canApprove: false, canReject: false },
  DISBURSED: { canMoveToReview: false, canApprove: false, canReject: false },
}

export function LoansList() {
  const { adminPermissions, hasAdminPermission } = useCapabilities()
  const canCheck = hasAdminPermission('LOAN_CRB_CHECK')
  const multiple = useMultipleBranches()
  const [statusFilter, setStatusFilter] = useState('all')
  const { data, isLoading, isError } = useAdminLoans({ status: statusFilter === 'all' ? undefined : statusFilter })
  const { mutate: reviewLoan, isPending: reviewing } = useReviewLoan()
  const { mutate: runCRB, isPending: crbRunning } = useRunCRBCheck()
  const [activeId, setActiveId] = useState<string | null>(null)
  const [notes, setNotes] = useState('')
  const [overrideReason, setOverrideReason] = useState('')
  const [alertInfo, setAlertInfo] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  const [challenge, setChallenge] = useState<{ loan: any; action: 'under_review' | 'approve' | 'reject'; error?: string } | null>(null)
  const [queued, setQueued] = useState<Record<string, string>>({})

  const showAlert = (type: 'success' | 'error', message: string) => {
    setAlertInfo({ type, message })
    setTimeout(() => setAlertInfo(null), 3000)
  }

  const handleReview = (loan: any, action: 'under_review' | 'approve' | 'reject', verification_code?: string) => {
    if (!canReviewLoan(adminPermissions, action)) return
    if (reviewing || queued[loan.loan_id]) return
    if (action === 'approve' && loan.crb_listed_negative && overrideReason.trim().length < 10) {
      showAlert('error', 'CRB check shows negative listing. Override reason (min 10 characters) is required.')
      return
    }

    reviewLoan(
      { id: loan.loan_id, action, notes, override_reason: overrideReason, verification_code },
      {
        onSuccess: (outcome) => {
          setChallenge(null)
          setActiveId(null)
          setNotes('')
          setOverrideReason('')
          if (outcome.kind === 'queued') {
            setQueued(prev => ({ ...prev, [loan.loan_id]: outcome.reference }))
            return
          }
          if (outcome.kind !== 'confirmed') {
            showAlert('error', 'Loan update unconfirmed. Refresh the queue before retrying.')
            return
          }
          const msg = action === 'under_review' ? 'moved to under review' : action === 'approve' ? 'approved' : 'rejected'
          showAlert('success', `Loan ${msg} successfully`)
        },
        onError: (error: any) => {
          if (error?.status === 428) {
            setChallenge({ loan, action, error: verification_code ? error.message : undefined })
            return
          }
          setChallenge(null)
          showAlert('error', error?.response?.data?.detail || error?.message || 'Failed to process loan. Please try again.')
        }
      }
    )
  }

  const handleRunCRB = (loan: any) => {
    if (!canCheck) return
    const refresh = Boolean(loan.crb_checked_at)
    const reason = refresh ? window.prompt('A fresh CRB check may incur a charge. Enter the reason for a new check.')?.trim() : undefined
    if (refresh && !reason) return
    runCRB(
      { loanId: loan.loan_id, force_refresh: refresh, reason },
      {
        onSuccess: (res) => {
          const band = res.band || '—'
          const score = res.score != null ? res.score : 'n/a'
          showAlert(
            'success',
            `CRB check ${res.cached ? '(cached) ' : ''}complete — band ${band}, score ${score}${res.listed_negative ? ' · NEGATIVE LISTING' : ''}`,
          )
        },
        onError: (error: any) => {
          showAlert('error', error?.response?.data?.detail || error?.message || 'CRB check failed. Try again.')
        },
      },
    )
  }


  return (
    <div className="p-5 relative">
      {challenge && <StepUpModal isOpen title="Verify loan decision"
        description="Enter your verification code to submit this decision."
        error={challenge.error} onClose={() => setChallenge(null)}
        onSubmitCode={code => handleReview(challenge.loan, challenge.action, code)} />}
      {alertInfo && (
        <div className={`fixed top-4 right-4 px-4 py-2 rounded-lg text-sm font-medium z-50 shadow-lg ${alertInfo.type === 'success' ? 'bg-mint-500 text-white' : 'bg-red-500 text-white'}`}>
          {alertInfo.message}
        </div>
      )}
      <div className="flex justify-between items-center mb-5">
        <div>
          <div className="text-lg font-semibold text-ink flex items-center gap-1.5">
            Loan review
            <InfoTip text="Loan requests waiting for your decision, plus every loan already issued and its repayment progress." label="About Loan review" />
          </div>
          <div className="text-xs text-ink-muted">
            {data?.count ?? 0} total · {data?.results.filter((l: any) => l.status === 'PENDING_APPROVAL').length ?? 0} pending decision
          </div>
        </div>
        <div className="flex gap-2">
          <select
            aria-label="Loan status filter"
            title="Loan status filter"
            className="px-3 py-1.5 border border-ink-faint rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="PENDING_APPROVAL">Pending</option>
            <option value="UNDER_REVIEW">In review</option>
          </select>
        </div>
      </div>

      {isError && <p role="alert">Unable to load the loan approval queue.</p>}
      {!isError && !isLoading && (data?.results ?? []).length === 0 && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">No loan approvals found.</div>
      )}

      {isLoading ? (
        [1, 2, 3].map((i) => <div key={i} className="h-[100px] bg-ink-faint rounded-[10px] mb-2.5" />)
      ) : (
        (data?.results ?? []).map((loan: any) => {
          const statusVariant = STATUS_VARIANT[loan.status] ?? STATUS_VARIANT.PENDING_APPROVAL
          const isExpanded = activeId === loan.loan_id
          const rules = VALID_TRANSITIONS[loan.status] ?? { canMoveToReview: false, canApprove: false, canReject: false }

          return (
            <div key={loan.loan_id} className="bg-white border border-[#e5ede9] rounded-[10px] p-4 mb-3">
              {/* Header row */}
              <div className="grid grid-cols-[2fr_1.2fr_1fr_1fr_1fr_1fr_auto] gap-2.5 items-center mb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-mint-600 flex items-center justify-center text-[10px] font-bold text-white shrink-0">
                    {(loan.member_name || 'M').split(' ').map((n: any) => n[0]).join('')}
                  </div>
                  <div>
                    <div className="font-medium text-sm">{loan.member_name}</div>
                    {multiple && <div className="text-xs">Branch · {loan.branch?.name ?? '—'}</div>}
                    <div className="text-[10px] text-ink-faint font-mono">{loan.member_number}</div>
                  </div>
                </div>
                <div className="text-sm">{loan.loan_type_name || '—'}</div>
                <div className="text-sm font-semibold">{currencyCode()} {loan.amount.toLocaleString()}</div>
                <div className="text-xs text-ink-muted">{loan.term_months} mo</div>
                <div>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-surface-2 text-ink-muted">
                    Guarantors
                  </span>
                </div>
                <div>
                  <Badge variant={statusVariant}>{loan.status}</Badge>
                </div>
                <div className="flex gap-1.5">
                  {queued[loan.loan_id] ? (
                    <span className="text-xs text-amber-700">Awaiting further approval · {queued[loan.loan_id]}</span>
                  ) : rules.canMoveToReview || rules.canApprove ? (
                    <button
                      className={`px-3 py-1 rounded-[6px] border-none text-white text-xs font-semibold cursor-pointer transition-colors ${
                        loan.status === 'APPROVED' ? 'bg-blue-600 hover:bg-blue-700' : 'bg-mint-600 hover:bg-mint-700'
                      }`}
                      onClick={() => {
                        setActiveId(isExpanded ? null : loan.loan_id)
                        setNotes('')
                        setOverrideReason('')
                      }}
                    >
                      {isExpanded ? 'Close' : 'View details'}
                    </button>
                  ) : (
                    <span className="text-xs text-ink-faint">—</span>
                  )}
                </div>
              </div>

              {/* Expanded review panel */}
              {isExpanded && (
                <div className="border-t border-surface-3 pt-3.5">
                  <div className="grid grid-cols-2 gap-3 mb-3">
                    <div className="bg-surface-2 rounded-lg p-3">
                      <div className="font-semibold text-xs text-ink-soft mb-2">Loan summary</div>
                      {[
                        { l: 'Current status', v: loan.status },
                        { l: 'Loan type', v: loan.loan_type_name || '—' },
                        { l: 'Term', v: `${loan.term_months} months` },
                        { l: 'Applied at', v: loan.applied_at ? new Date(loan.applied_at).toLocaleDateString() : '—' },
                        { l: 'Notes', v: loan.application_notes || 'None' },
                        { l: 'CRB Score', v: loan.crb_score != null ? `${loan.crb_score} (${loan.crb_status || '—'})` : 'No CRB record' },
                      ].map((row) => (
                        <div key={row.l} className="flex justify-between py-1 border-b border-ink-faint text-xs">
                          <span className="text-ink-muted">{row.l}</span>
                          <span className="font-medium text-ink">{row.v}</span>
                        </div>
                      ))}

                      {loan.crb_listed_negative && (
                        <div className="mt-2.5 p-2 bg-red-50 border border-red-200 rounded text-xs text-red-700 font-medium">
                          CRB Warning: Negative listing detected. Approval requires an override reason (min 10 chars).
                        </div>
                      )}

                      <div className="mt-2.5 flex items-center gap-2">
                        {canCheck && <button
                          className={`px-2.5 py-1 rounded-[6px] border border-ink-faint bg-white hover:bg-surface-2 text-ink text-[11px] font-semibold cursor-pointer transition-colors ${crbRunning ? 'opacity-60' : ''}`}
                          onClick={() => handleRunCRB(loan)}
                          disabled={crbRunning}
                        >
                          {crbRunning ? 'Checking…' : loan.crb_checked_at ? 'Re-run CRB check' : 'Run CRB check'}
                        </button>}
                        {!loan.crb_checked_at && (
                          <span className="text-[10px] text-amber-700">Required before approval</span>
                        )}
                        {loan.crb_checked_at && (
                          <span className="text-[10px] text-ink-faint">
                            Last checked {new Date(loan.crb_checked_at).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs text-ink-muted mb-2">
                        {loan.status === 'PENDING_APPROVAL' || loan.status === 'BOARD_REVIEW'
                          ? 'Step 1: Move loan to UNDER_REVIEW before approval'
                          : loan.status === 'UNDER_REVIEW'
                          ? 'Step 2: Approve or Reject loan'
                          : 'No valid actions'}
                      </div>

                      <textarea
                        className="w-full p-2.5 border border-ink-faint rounded-lg text-sm resize-y min-h-[70px] box-border mb-2 focus:outline-none focus:ring-2 focus:ring-violet-500"
                        placeholder="Review notes (optional)..."
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                      />

                      {loan.crb_listed_negative && rules.canApprove && canReviewLoan(adminPermissions, 'approve') && (
                        <div className="mb-2.5">
                          <label className="block text-[11px] font-bold text-red-700 mb-1">
                            CRB Override Reason (Required for approval - min 10 chars):
                          </label>
                          <textarea
                            className="w-full p-2.5 border border-red-300 rounded-lg text-sm resize-y min-h-[60px] box-border focus:outline-none focus:ring-2 focus:ring-red-500 bg-red-50/50"
                            placeholder="State justification for approving despite negative CRB listing..."
                            value={overrideReason}
                            onChange={(e) => setOverrideReason(e.target.value)}
                          />
                        </div>
                      )}

                      <div className="flex gap-2">

                        {rules.canMoveToReview && canReviewLoan(adminPermissions, 'under_review') && (
                          <button
                            className={`flex-1 py-2 rounded-lg border-none text-white text-sm font-semibold cursor-pointer bg-blue-600 hover:bg-blue-700 transition-colors ${reviewing ? 'opacity-60' : ''}`}
                            onClick={() => handleReview(loan, 'under_review')}
                            disabled={reviewing}
                          >
                            {reviewing ? 'Processing...' : 'Move to Under Review'}
                          </button>
                        )}

                        {rules.canApprove && canReviewLoan(adminPermissions, 'approve') && (
                          <button
                            className={`flex-1 py-2 rounded-lg border-none text-white text-sm font-semibold cursor-pointer bg-mint-600 hover:bg-mint-700 transition-colors ${reviewing ? 'opacity-60' : ''}`}
                            onClick={() => handleReview(loan, 'approve')}
                            disabled={reviewing}
                          >
                            {reviewing ? 'Processing...' : 'Approve Loan'}
                          </button>
                        )}

                        {rules.canReject && canReviewLoan(adminPermissions, 'reject') && (
                          <button
                            className={`flex-1 py-2 rounded-lg border-none text-sm font-semibold cursor-pointer bg-red-50 text-red-700 hover:bg-red-100 transition-colors ${reviewing ? 'opacity-60' : ''}`}
                            onClick={() => handleReview(loan, 'reject')}
                            disabled={reviewing}
                          >
                            Reject
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )
        })
      )}

    </div>
  )
}


