import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api, exits, type ApiError } from '@saccosphere/api-client'
import { useQuery } from '@tanstack/react-query'
import { StepUpModal } from '../../components/auth/StepUpModal'
import { usePermission } from '../../hooks/useCapabilities'
import { useState } from 'react'
import { formatKES } from '@saccosphere/config'
import { formatBusinessDate } from '@saccosphere/api-client'
import { MembershipPicker } from '../../components/ui/MembershipPicker'
import { InfoTip, LoadingBlock } from '@saccosphere/ui'
import {
  useRefundQueue,
  useMarkRefundBankPayout,
  useDeceasedClaims,
  useCreateDeceasedClaim,
  useUploadClaimDocument,
  useVerifyClaimDocument,
  useSettleDeceasedClaim,
} from '../../hooks/useExits'

const formatCurrency = formatKES

const DOCUMENT_TYPES = [
  { value: 'DEATH_CERTIFICATE', label: 'Death certificate' },
  { value: 'SUCCESSION_CERTIFICATE', label: 'Succession certificate / grant of probate' },
  { value: 'NOMINEE_ID', label: 'Nominee national ID' },
  { value: 'BURIAL_PERMIT', label: 'Burial permit' },
  { value: 'OTHER', label: 'Other' },
]

function LeavingTab() {
  const cache = useQueryClient()
  const canFinalize = usePermission('MEMBER_EXIT_FINALIZE')
  const [status, setStatus] = useState('')
  const list = useQuery({ queryKey: ['exit-requests', status], queryFn: () => exits.list(status || undefined), retry: false })
  const finalize = useMutation({
    mutationFn: exits.finalize,
    onSuccess: () => { cache.invalidateQueries({ queryKey: ['exit-requests'] }); cache.invalidateQueries({ queryKey: ['refund-queue'] }) },
  })
  return (
    <div className="bg-white border border-[#e5ede9] rounded-[10px] p-4 space-y-3 shadow-sm text-sm">
      <p className="text-[11px] text-ink-faint bg-surface-2 p-2.5 rounded-lg">
        Members who gave notice to leave. Once the notice period is over, finalize the exit: loans are offset against
        savings and the refund goes to the refund queue for approval.
      </p>
      <select className="border rounded p-2" aria-label="Status" value={status} onChange={e => setStatus(e.target.value)}>
        <option value="">Open exits</option><option value="READY_FOR_REFUND">Ready for refund</option>
        <option value="COMPLETED">Completed</option><option value="CANCELLED">Cancelled</option>
      </select>
      {list.isLoading && <LoadingBlock />}
      {list.error && <p role="alert">{list.error.message}</p>}
      {finalize.error && <p role="alert" className="text-red-700">{finalize.error.message}</p>}
      {finalize.isSuccess && <p role="status">Exit finalized. The refund is in the refund queue.</p>}
      {list.data?.length === 0 && <p>No members in this list.</p>}
      {list.data?.map(row => <div key={row.id} className="border-t pt-2 flex flex-wrap justify-between gap-2">
        <div>
          <strong>{row.member_name}</strong>{row.member_number ? ` · ${row.member_number}` : ''}
          <p className="text-xs text-ink-muted">Notice given {formatBusinessDate(row.notice_given_at)} · may leave from {formatBusinessDate(row.earliest_exit_date)}</p>
          {row.net_refund_amount != null && <p className="text-xs">Loan offset {formatCurrency(Number(row.loan_offset_amount ?? 0))} · refund {formatCurrency(Number(row.net_refund_amount))}</p>}
        </div>
        {canFinalize && row.status === 'NOTICE_PERIOD' && (row.due
          ? <button className="rounded bg-emerald-800 text-white px-3 py-1.5 disabled:opacity-50" disabled={finalize.isPending}
              onClick={() => confirm(`Finalize ${row.member_name}'s exit? Loans are offset against savings and this cannot be undone.`) && finalize.mutate(row.id)}>Finalize exit</button>
          : <span className="text-xs text-ink-muted">Notice period still running</span>)}
      </div>)}
    </div>
  )
}

function RefundsTab() {
  const [statusFilter, setStatusFilter] = useState('')
  const { data: refunds = [], isLoading, isError } = useRefundQueue(statusFilter || undefined)
  const cache = useQueryClient()
  const canResubmit = usePermission('MEMBER_EXIT_REFUND_RESUBMIT')
  const canPay = usePermission('MEMBER_EXIT_REFUND_BANK_PAYOUT_RECORD')
  const [verify, setVerify] = useState<string | null>(null)
  const resubmit = useMutation({
    retry: false,
    mutationFn: ({id, code}: {id:string; code?:string}) => api.saccoAdmin.resubmitRefund(id, code),
    onError: (err, {id}) => setVerify((err as unknown as ApiError).status === 428 ? id : null),
    onSuccess: () => setVerify(null),
    onSettled: () => cache.invalidateQueries({queryKey:['refund-queue']}),
  })
  const markPaid = useMarkRefundBankPayout()
  const [payoutId, setPayoutId] = useState<string | null>(null)
  const canRecord = (row: typeof refunds[number]) =>
    canPay && row.payout_method === 'BANK' && (row.status === 'APPROVED' || row.status === 'LIQUIDITY_HOLD')
  const payoutModal = refunds.find(row => row.id === payoutId)
  const [bankReference, setBankReference] = useState('')

  return (
    <div className="bg-white border border-[#e5ede9] rounded-[10px] p-4 space-y-3 shadow-sm">
      {verify && <StepUpModal isOpen title="Verify refund resubmission"
        description="Enter your verification code to request approval again."
        error={resubmit.variables?.code ? resubmit.error?.message : undefined}
        onClose={() => setVerify(null)}
        onSubmitCode={code => {
          if (!resubmit.isPending && canResubmit && !isError && refunds.some(r => r.id === verify && r.needs_resubmission))
            resubmit.mutate({id:verify,code})
        }} />}
      {resubmit.isError && !verify && <p role="alert">{resubmit.error.message || 'Check the updated refund queue before retrying.'}</p>}
      {resubmit.isSuccess && <p role="status">Refund submitted for approval.</p>}
      <div className="text-[11px] text-ink-faint bg-surface-2 p-2.5 rounded-lg">
        This queue includes exit refunds and nominee payouts. It does not show the recipient.
        Confirm the refund ID and recipient against the approved payout record before marking a transfer paid.
        Amount and date alone cannot identify the recipient.
      </div>
      <div className="flex gap-2">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-1.5 border border-ink-faint rounded-lg text-sm bg-white"
        >
          <option value="">All statuses</option>
          {['PENDING_APPROVAL', 'APPROVED', 'LIQUIDITY_HOLD', 'PAYOUT_INITIATED', 'PAID', 'FAILED'].map((s) => (
            <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
          ))}
        </select>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm border-collapse">
          <thead>
            <tr className="border-b border-[#e5ede9] text-xs font-semibold text-ink-muted uppercase tracking-wider bg-surface-2">
              <th className="py-2.5 px-3">Amount</th>
              <th className="py-2.5 px-3">Method</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3">Due</th>
              <th className="py-2.5 px-3">Reference</th>
              <th className="py-2.5 px-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e5ede9]">
            {isLoading ? (
              <tr><td colSpan={6} className="py-8 text-center text-ink-muted text-sm">Loading refund queue…</td></tr>
            ) : isError ? (
              <tr><td colSpan={6} role="alert">Could not load the refund queue. Refresh to retry.</td></tr>
            ) : refunds.length === 0 ? (
              <tr><td colSpan={6} className="py-8 text-center text-ink-muted text-sm">No refund entries at this filter.</td></tr>
            ) : (
              refunds.map((r) => (
                <tr key={r.id} className="hover:bg-surface-1">
                  <td className="py-2.5 px-3 text-xs font-semibold text-ink">{formatCurrency(r.amount)}<div className="text-[10px] text-ink-muted">{r.id}</div></td>
                  <td className="py-2.5 px-3 text-xs text-ink-muted">{r.payout_method}</td>
                  <td className="py-2.5 px-3 text-xs">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-surface-2 text-ink-soft">{r.status}</span>
                    {r.approval_status && <div>Approval · {r.approval_status}</div>}
                  </td>
                  <td className="py-2.5 px-3 text-xs text-ink-muted">{formatBusinessDate(r.due_date)}</td>
                  <td className="py-2.5 px-3 text-xs text-ink-muted font-mono">{r.payout_reference || '—'}</td>
                  <td className="py-2.5 px-3 text-right">
                    {canResubmit && r.needs_resubmission && r.status === 'PENDING_APPROVAL' &&
                      <button className="text-xs font-semibold" disabled={isError || resubmit.isPending || !!verify}
                        onClick={() => {
                          if (window.confirm('Request approval again for refund ' + r.id + ' of ' + formatCurrency(r.amount) + '?'))
                            resubmit.mutate({id:r.id})
                        }}>Resubmit for approval</button>}
                    {canRecord(r) ? (
                      <button
                        onClick={() => { markPaid.reset(); setBankReference(''); setPayoutId(r.id) }}
                        className="px-2.5 py-1 rounded-[6px] border border-ink-faint bg-white hover:bg-surface-2 text-ink text-[11px] font-semibold cursor-pointer"
                      >
                        Mark paid
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {payoutModal && (
        <div className="dialog-overlay fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full p-6 shadow-xl space-y-4 border border-[#e5ede9]">
            <div className="font-bold text-base text-ink">Record bank payout</div>
            <p className="text-xs">Refund {payoutModal.id} · {formatCurrency(payoutModal.amount)}</p>
            {(isError || !canRecord(payoutModal)) && <p role="alert">The refund status has changed or could not be verified. Refresh the queue.</p>}
            {markPaid.isError && <p role="alert">Payment could not be confirmed. Refresh the queue before retrying.</p>}
            <p className="text-[11px] text-ink-muted">
              Only record this once you've actually sent the bank transfer outside SaccoSphere — this marks
              state, it doesn't move money.
            </p>
            <input
              value={bankReference}
              onChange={(e) => setBankReference(e.target.value)}
              placeholder="Bank reference"
              className="w-full p-2 border border-[#e5ede9] rounded text-xs bg-white"
            />
            <div className="flex gap-2">
              <button disabled={markPaid.isPending} onClick={() => { setPayoutId(null); setBankReference('') }} className="flex-1 py-2 border border-ink-faint rounded text-xs text-ink-muted font-semibold cursor-pointer">Cancel</button>
              <button
                onClick={() => {
                  if (!bankReference.trim()) return
                  markPaid.mutate({ id: payoutModal.id, bankReference: bankReference.trim() }, {
                    onSuccess: () => { setPayoutId(null); setBankReference('') },
                  })
                }}
                disabled={markPaid.isPending || isError || !canRecord(payoutModal) || !bankReference.trim()}
                className="flex-1 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {markPaid.isPending ? 'Saving…' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function DeceasedClaimsTab() {
  const { data: claims = [], isLoading, isError } = useDeceasedClaims()
  const createClaim = useCreateDeceasedClaim()
  const uploadDoc = useUploadClaimDocument()
  const verifyDoc = useVerifyClaimDocument()
  const settleClaim = useSettleDeceasedClaim()

  const [membership, setMembership] = useState('')
  const [reportError, setReportError] = useState<string | null>(null)

  const [activeClaimId, setActiveClaimId] = useState<string | null>(null)
  const activeClaim = claims.find((c) => c.id === activeClaimId) ?? null
  const [docType, setDocType] = useState(DOCUMENT_TYPES[0].value)
  const [settleMethod, setSettleMethod] = useState<'NONE_OUTSTANDING' | 'WELFARE_FUND' | 'INSURER' | 'ESTATE_OFFSET'>('NONE_OUTSTANDING')
  const [settleReference, setSettleReference] = useState('')
  const [settleError, setSettleError] = useState<string | null>(null)

  const selectClaim = (id: string) => {
    setActiveClaimId(id)
    setSettleReference('')
    setSettleMethod('NONE_OUTSTANDING')
    setSettleError(null)
    setDocType(DOCUMENT_TYPES[0].value)
    uploadDoc.reset()
    verifyDoc.reset()
  }

  const deathCertVerified = Array.isArray(activeClaim?.documents) && activeClaim.documents.some((d: { document_type: string; is_verified: boolean }) => d.document_type === 'DEATH_CERTIFICATE' && d.is_verified)
  const successionCertVerified = Array.isArray(activeClaim?.documents) && activeClaim.documents.some((d: { document_type: string; is_verified: boolean }) => d.document_type === 'SUCCESSION_CERTIFICATE' && d.is_verified)
  const canSettle = deathCertVerified && successionCertVerified

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !activeClaimId) return
    uploadDoc.mutate({ claimId: activeClaimId, documentType: docType, file })
    e.target.value = ''
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
      <div className="bg-white border border-[#e5ede9] rounded-[10px] p-4 space-y-3 shadow-sm md:col-span-1">
        <div className="font-bold text-sm text-ink">Report a deceased member</div>
        {reportError && <div className="p-2 bg-red-50 text-red-700 text-xs rounded font-semibold">{reportError}</div>}
        <MembershipPicker value={membership} onChange={setMembership} required />
        <button
          disabled={!membership || createClaim.isPending}
          className="px-3 py-2 bg-violet-600 text-white rounded disabled:opacity-50"
          onClick={() => {
            if (!window.confirm('Report this member as deceased? This changes their membership status immediately.')) return
            setReportError(null)
            createClaim.mutate(membership, {
              onSuccess: claim => { selectClaim(claim.id); setMembership('') },
              onError: err => setReportError(err.message || 'Failed to report this member.'),
            })
          }}
        >Report deceased member</button>
      </div>

      <div className="bg-white border border-[#e5ede9] rounded-[10px] p-4 space-y-2 shadow-sm md:col-span-2">
        <div className="font-bold text-sm text-ink mb-2">Claims</div>
        {isLoading ? (
          <div className="text-xs text-ink-muted py-4">Loading claims…</div>
        ) : isError ? (
          <p role="alert">Could not load claims. Refresh to retry.</p>
        ) : claims.length === 0 ? (
          <div className="text-xs text-ink-muted py-4">No deceased-member claims reported.</div>
        ) : (
          <div className="space-y-1.5">
            {claims.map((c) => (
              <button
                key={c.id}
                onClick={() => selectClaim(c.id)}
                className={`w-full text-left flex items-center justify-between px-3 py-2 rounded-lg text-xs cursor-pointer ${activeClaimId === c.id ? 'bg-violet-50 border border-violet-200' : 'bg-surface-2'}`}
              >
                <span className="font-mono text-ink-faint">{c.id.slice(0, 8)}</span>
                <span className="font-semibold text-ink">{c.status}</span>
                <span className="text-ink-muted">{c.reported_at ? new Date(c.reported_at).toLocaleDateString() : '—'}</span>
              </button>
            ))}
          </div>
        )}

        {activeClaim?.status === 'UNDER_REVIEW' && <p role="status">Check the approvals queue to confirm receipt before taking further action.</p>}
        {activeClaim && !isError && (
          <div className="border-t border-[#e5ede9] pt-3 mt-3 space-y-3">
            <div className="text-xs font-semibold text-ink-soft uppercase tracking-wide">Documents</div>
            <div className="space-y-1.5">
              {(uploadDoc.isError || verifyDoc.isError) && <p role="alert">The document change failed. Refresh the claim and try again.</p>}
              {activeClaim.documents.length === 0 ? (
                <div className="text-[11px] text-ink-muted">No documents uploaded yet.</div>
              ) : (
                activeClaim.documents.map((d: { id: string; document_type: string; file_name: string; is_verified: boolean }) => (
                  <div key={d.id} className="flex items-center justify-between px-2.5 py-1.5 bg-surface-2 rounded text-[11px]">
                    <div>
                      <span className="font-semibold text-ink">{DOCUMENT_TYPES.find((t) => t.value === d.document_type)?.label ?? d.document_type}</span>
                      <span className="ml-2 text-ink-faint">{d.file_name}</span>
                    </div>
                    {d.is_verified ? (
                      <span className="text-mint-700 font-bold">Verified</span>
                    ) : (
                      <button
                        onClick={() => verifyDoc.mutate({ claimId: activeClaim.id, documentId: d.id, isVerified: true })}
                        disabled={verifyDoc.isPending || activeClaim.status !== 'DOCUMENTS_PENDING'}
                        className="px-2 py-0.5 rounded bg-violet-600 hover:bg-violet-700 text-white text-[10px] font-semibold cursor-pointer disabled:opacity-50"
                      >
                        Verify
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
            {activeClaim.status === 'DOCUMENTS_PENDING' && (
              <div className="flex gap-2 items-end">
                <select value={docType} onChange={(e) => setDocType(e.target.value)} className="p-2 border border-[#e5ede9] rounded text-[11px] bg-white">
                  {DOCUMENT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
                <label className="px-3 py-2 rounded bg-white border border-ink-faint text-[11px] font-semibold cursor-pointer hover:bg-surface-2">
                  Upload file
                  <input type="file" onChange={handleFilePick} className="hidden" />
                </label>
              </div>
            )}

            {activeClaim.status === 'DOCUMENTS_PENDING' && (
              <div className="border-t border-[#e5ede9] pt-3 space-y-2">
                <div className="text-xs font-semibold text-ink-soft uppercase tracking-wide">Settle claim</div>
                <p className="text-[11px] text-ink-faint">
                  Needs a verified death certificate and succession certificate.{' '}
                  {!canSettle && <span className="text-amber-700 font-semibold">Both are not yet verified.</span>}
                </p>
                {settleError && <div className="p-2 bg-red-50 text-red-700 text-[11px] rounded font-semibold">{settleError}</div>}
                <select value={settleMethod} onChange={(e) => setSettleMethod(e.target.value as any)} className="w-full p-2 border border-[#e5ede9] rounded text-[11px] bg-white">
                  <option value="NONE_OUTSTANDING">No outstanding loan</option>
                  <option value="WELFARE_FUND">Welfare fund</option>
                  <option value="INSURER">Insurer</option>
                  <option value="ESTATE_OFFSET">Estate offset (own deposits)</option>
                </select>
                <input
                  value={settleReference}
                  onChange={(e) => setSettleReference(e.target.value)}
                  placeholder="Clearance reference (optional)"
                  className="w-full p-2 border border-[#e5ede9] rounded text-[11px] bg-white"
                />
                <button
                  onClick={() => {
                    setSettleError(null)
                    settleClaim.mutate(
                      { claimId: activeClaim.id, data: { loan_clearance_method: settleMethod, loan_clearance_reference: settleReference.trim() || undefined } },
                      {
                        onError: err => setSettleError(err.message || 'Failed to submit claim.'),
                      }
                    )
                  }}
                  disabled={!canSettle || settleClaim.isPending}
                  className="w-full py-2 bg-amber-600 hover:bg-amber-700 text-white rounded text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {settleClaim.isPending ? 'Submitting…' : 'Submit settlement for review'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export function ExitsAndClaims() {
  const [tab, setTab] = useState<'leaving' | 'refunds' | 'deceased'>('leaving')

  return (
    <div className="p-5 space-y-5">
      <div>
        <div className="text-xl font-bold text-ink flex items-center gap-1.5">
          Exits, refunds &amp; deceased-member claims
          <InfoTip text="Members leaving the SACCO, and the savings/dividend payouts owed to them — including claims filed on behalf of a member who has passed away." label="About Exits, refunds & claims" />
        </div>
        <div className="text-xs text-ink-muted">
          Voluntary-exit refund payouts and the deceased-member claim document/settlement workflow.
        </div>
      </div>

      <div className="flex border-b border-[#e5ede9] gap-4 text-sm font-medium">
        <button
          onClick={() => setTab('leaving')}
          className={`pb-2.5 px-1 border-b-2 transition-colors cursor-pointer ${tab === 'leaving' ? 'border-violet-600 text-violet-700 font-semibold' : 'border-transparent text-ink-muted hover:text-ink'}`}
        >
          Members leaving
        </button>
        <button
          onClick={() => setTab('refunds')}
          className={`pb-2.5 px-1 border-b-2 transition-colors cursor-pointer ${tab === 'refunds' ? 'border-violet-600 text-violet-700 font-semibold' : 'border-transparent text-ink-muted hover:text-ink'}`}
        >
          Refund queue
        </button>
        <button
          onClick={() => setTab('deceased')}
          className={`pb-2.5 px-1 border-b-2 transition-colors cursor-pointer ${tab === 'deceased' ? 'border-violet-600 text-violet-700 font-semibold' : 'border-transparent text-ink-muted hover:text-ink'}`}
        >
          Deceased-member claims
        </button>
      </div>

      {tab === 'leaving' ? <LeavingTab /> : tab === 'refunds' ? <RefundsTab /> : <DeceasedClaimsTab />}
    </div>
  )
}
