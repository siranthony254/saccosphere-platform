import { useState } from 'react'
import { toast } from 'react-hot-toast'
import { useKycQueue, useReviewKyc } from '../../hooks/useKyc'
import { InfoTip } from '@saccosphere/ui'

export function KycReview() {
  const [statusFilter, setStatusFilter] = useState('')
  const { data: kycQueue, isLoading, error } = useKycQueue(statusFilter ? { status: statusFilter } : undefined)
  const { mutateAsync: reviewKyc, isPending } = useReviewKyc()
  const [reviewingId, setReviewingId] = useState<string | null>(null)
  const [decisionReason, setDecisionReason] = useState('')

  const reviewable = (status: string) => ['PENDING', 'PENDING_MANUAL', 'IPRS_MISMATCH'].includes(status)
  const manual = (status: string) => ['PENDING_MANUAL', 'IPRS_MISMATCH'].includes(status)
  const handleReview = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    if (status === 'REJECTED' && !decisionReason.trim()) {
      toast.error('Enter a rejection reason before rejecting this KYC document.')
      return
    }

    const row = kycQueue?.find(item => item.id === id)
    if (!row || !reviewable(row.status) || isPending) return
    const needsReason = status === 'APPROVED' && manual(row.status)
    if (needsReason && (decisionReason.trim().length < 10 || decisionReason.trim().length > 255)) {
      toast.error('Enter a manual verification reason of 10 to 255 characters.')
      return
    }
    try {
      await reviewKyc({
        id,
        status,
        manual_verification_reason: needsReason ? decisionReason.trim() : undefined,
        rejection_reason: status === 'REJECTED' ? decisionReason.trim() : undefined,
      })
      setReviewingId(null)
      setDecisionReason('')
      toast.success(`KYC verification ${status.toLowerCase()} successfully.`)
    } catch (error: any) {
      toast.error(error?.message || 'Failed to review KYC. Please try again.')
    }
  }

  return (
    <div className="p-5 relative">
      <div className="flex justify-between items-center mb-5">
        <div>
          <div className="text-lg font-semibold text-ink flex items-center gap-1.5">
            KYC Review
            <InfoTip text="Review members' submitted ID documents and approve or reject their identity verification." label="About KYC Review" />
          </div>
          <div className="text-xs text-ink-muted">{kycQueue?.length ?? '—'} matching records</div>
        </div>
        <select
          className="px-3 py-1.5 border border-ink-faint rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
          value={statusFilter}
          disabled={isPending}
          onChange={e => { setStatusFilter(e.target.value); setReviewingId(null); setDecisionReason('') }}
        >
          <option value="">Awaiting review</option>
          <option value="IPRS_MISMATCH">IPRS mismatch</option>
          <option value="PENDING_MANUAL">Manual review</option>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </div>

      {error ? <p role="alert">{error.message}</p> : isLoading ? (
        [1, 2, 3].map(i => <div key={i} className="h-20 bg-ink-faint rounded-[10px] mb-2.5" />)
      ) : !Array.isArray(kycQueue) || kycQueue.length === 0 ? (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-800">
          No KYC documents found.
        </div>
      ) : (
        kycQueue.map((kyc: any) => (
          <div key={kyc.id} className="bg-white border border-[#e5ede9] rounded-[10px] p-4 mb-3">
            <div className="flex justify-between items-start mb-3">
              <div className="flex gap-3 items-center">
                <div className="w-10 h-10 rounded-full bg-violet-500 flex items-center justify-center text-sm font-bold text-white">
                  KY
                </div>
                <div>
                  <div className="font-semibold text-sm text-ink">KYC record {kyc.id}</div>
                  <div className="text-xs text-ink-muted">{kyc.admin_review_reason || kyc.status_display}</div>
                </div>
              </div>
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                reviewable(kyc.status) ? 'bg-amber-50 text-amber-700' :
                kyc.status === 'APPROVED' ? 'bg-mint-50 text-mint-700' :
                'bg-red-50 text-red-800'
              }`}>
                {kyc.status}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <div className="text-[10px] text-ink-faint mb-1 uppercase tracking-wider">ID Front</div>
                {kyc.id_front ? (
                  <img src={kyc.id_front} className="w-full h-32 object-cover rounded-lg border border-surface-3 bg-surface-2" alt="ID Front" />
                ) : (
                  <div className="w-full h-32 rounded-lg bg-surface-2 flex items-center justify-center border border-dashed border-ink-faint text-ink-faint text-xs">No image</div>
                )}
              </div>
              <div>
                <div className="text-[10px] text-ink-faint mb-1 uppercase tracking-wider">ID Back</div>
                {kyc.id_back ? (
                  <img src={kyc.id_back} className="w-full h-32 object-cover rounded-lg border border-surface-3 bg-surface-2" alt="ID Back" />
                ) : (
                  <div className="w-full h-32 rounded-lg bg-surface-2 flex items-center justify-center border border-dashed border-ink-faint text-ink-faint text-xs">No image</div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 mb-3 bg-surface-2 rounded-lg p-3">
              <div>
                <div className="text-[10px] text-ink-faint mb-0.5">Submitted</div>
                <div className="text-sm font-medium text-ink-soft">{kyc.submitted_at ? new Date(kyc.submitted_at).toLocaleDateString() : '—'}</div>
              </div>
              <div>
                <div className="text-[10px] text-ink-faint mb-0.5">IPRS Verified</div>
                <div className={`text-sm font-bold ${kyc.iprs_verified ? 'text-mint-600' : 'text-amber-600'}`}>
                  {kyc.iprs_verified ? 'Yes' : 'No'}
                </div>
              </div>
            </div>


            {reviewingId === kyc.id ? (
              <div>
                {reviewable(kyc.status) && (
                  <textarea
                    className="w-full p-2.5 border border-ink-faint rounded-lg text-sm mb-2.5 resize-y min-h-[60px] box-border focus:outline-none focus:ring-2 focus:ring-violet-500"
                    placeholder={manual(kyc.status) ? 'Manual approval reason (10–255 characters) or rejection reason' : 'Reason for rejection'}
                    value={decisionReason}
                    onChange={e => setDecisionReason(e.target.value)}
                    aria-label="Decision reason"
                    required={reviewable(kyc.status)}
                  />
                )}
                <div className="flex gap-2">
                  {reviewable(kyc.status) && (
                    <>
                      <button
                        className={`px-4.5 py-2 rounded-lg border-none text-sm font-semibold cursor-pointer text-white bg-mint-600 hover:bg-mint-700 transition-colors ${isPending ? 'opacity-60' : ''}`}
                        onClick={() => handleReview(kyc.id, 'APPROVED')}
                        disabled={isPending}
                      >
                        {isPending ? 'Processing...' : 'Approve'}
                      </button>
                      <button
                        className="px-4.5 py-2 rounded-lg border-none text-sm font-semibold cursor-pointer text-red-700 bg-red-50 hover:bg-red-100 transition-colors"
                        onClick={() => handleReview(kyc.id, 'REJECTED')}
                        disabled={isPending || !decisionReason.trim()}
                      >
                        Reject
                      </button>
                    </>
                  )}
                  <button
                    className="px-4.5 py-2 rounded-lg border border-ink-faint bg-white text-sm cursor-pointer hover:bg-surface-2 transition-colors"
                    onClick={() => setReviewingId(null)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex gap-2">
                {reviewable(kyc.status) && (
                  <button
                    className="px-4 py-1.5 rounded-lg border-none text-sm font-semibold cursor-pointer text-white bg-mint-600 hover:bg-mint-700 transition-colors"
                    disabled={isPending}
                    onClick={() => { setDecisionReason(''); setReviewingId(kyc.id) }}
                  >
                    Review KYC
                  </button>
                )}
              </div>
            )}
          </div>
        ))
      )}
    </div>
  )
}
