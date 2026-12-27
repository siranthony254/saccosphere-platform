import { BillingQuote, InvoiceCharges, invoiceTypeLabel } from '@saccosphere/ui'
import { MissingGroupCounts } from './MissingGroupCounts'
import { MissingPricing } from './MissingPricing'
import { StartBilling } from './StartBilling'
import { ManualCharge } from './ManualCharge'
import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'react-hot-toast'
import { api, formatBusinessDate, formatNairobiDate } from '@saccosphere/api-client'
import { useInvoices, useInvoice, useDownloadInvoice, useIsAddingCharge, useMarkInvoicePaid } from '../../hooks/useBilling'
import { useAllSaccos } from '../../hooks/usePlatformData'
import { PageHeader } from '../../components/ui/PageHeader'

const STATUS_OPTIONS = ['', 'draft', 'sent', 'paid', 'overdue', 'suspended', 'cancelled']
const PAYMENT_METHODS: Array<'mpesa' | 'bank' | 'internal'> = ['mpesa', 'bank', 'internal']

export function Billing() {
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null)
  const [saccoFilter, setSaccoFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [paymentRef, setPaymentRef] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<'mpesa' | 'bank' | 'internal'>('mpesa')
  const [withheld, setWithheld] = useState('')
  const [certificate, setCertificate] = useState('')
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null)

  const {
    data: invoices,
    isLoading,
    isError: listError,
  } = useInvoices({
    sacco_id: saccoFilter || undefined,
    status: statusFilter || undefined,
  })
  const {
    data: selectedInvoice,
    isError: detailError,
    isFetching: checkingInvoice,
  } = useInvoice(selectedInvoiceId || '')
  const { data: saccos } = useAllSaccos()
  const downloadInvoice = useDownloadInvoice()
  const markPaid = useMarkInvoicePaid()
  const addingCharge = useIsAddingCharge()

  const resendMutation = useMutation({
    mutationFn: (id: string) => api.superAdmin.resendInvoice(id),
    onSuccess: () => setNotice({ ok: true, text: 'Invoice email queued.' }),
    onError: (err: any) => setNotice({ ok: false, text: err?.message || 'Failed to resend invoice.' }),
  })

  const [exemptionReason, setExemptionReason] = useState('')
  const [isExempt, setIsExempt] = useState(true)

  const exemptionMutation = useMutation({
    mutationFn: (data: { saccoId: string; exempt: boolean; reason?: string }) =>
      api.superAdmin.updateBillingExemption(data.saccoId, { exempt: data.exempt, reason: data.reason }),
    onSuccess: () => {
      setNotice({ ok: true, text: 'SACCO billing exemption status updated successfully.' })
      setExemptionReason('')
    },
    onError: (err: any) =>
      setNotice({ ok: false, text: err?.message || 'Failed to update billing exemption.' }),
  })

  // Switching SACCO mid-request would hide its result.
  const saccoLocked = exemptionMutation.isPending || markPaid.isPending || addingCharge

  const selectSacco = (id: string) => {
    setSaccoFilter(id)
    setSelectedInvoiceId(null)
    setPaymentRef('')
    setIsExempt(true)
    setExemptionReason('')
    setNotice(null)
  }

  const handleMarkPaid = async () => {
    if (selectedInvoice && saccoFilter && selectedInvoice.sacco_id !== saccoFilter) {
      setNotice({ok:false,text:'Invoice does not belong to the selected SACCO. Refresh before continuing.'})
      return
    }
    if (!selectedInvoice || !paymentRef.trim()) {
      setNotice({ ok: false, text: 'A payment reference is required.' })
      return
    }
    if (
      !window.confirm(
        'Confirm receipt of KES ' +
          selectedInvoice.amount.toLocaleString('en-KE') +
          ' for ' +
          selectedInvoice.sacco_name + ' · ' + selectedInvoice.invoice_number +
          ' via ' +
          paymentMethod +
          ' (' +
          paymentRef.trim() +
          ')?'
      )
    )
      return
    try {
      const res = await markPaid.mutateAsync({
        id: selectedInvoice.id,
        amount: Math.round((selectedInvoice.amount - (Number(withheld) || 0)) * 100) / 100,
        payment_ref: paymentRef.trim(),
        payment_method: paymentMethod,
        withholding_amount: Number(withheld) || undefined,
        withholding_certificate: certificate.trim() || undefined,
      })
      setWithheld(''); setCertificate('')
      setNotice({ ok: true, text: res.detail || (res.sacco_is_billing_suspended ? 'Invoice marked paid. SACCO access remains suspended.' : 'Invoice marked paid.') })
      setPaymentRef('')
    } catch (err: any) {
      setNotice({ ok: false, text: err?.message || 'Failed to mark invoice paid.' })
    }
  }

  const handleDownload = async (id: string, format: 'pdf' = 'pdf') => {
    try {
      const result = await downloadInvoice.mutateAsync({ id, format })
      const url = URL.createObjectURL(result.blob)
      const a = document.createElement('a')
      a.href = url
      a.download = result.filename
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to download invoice.')
    }
  }

  return (
    <div className="p-5">
      <PageHeader
        title="Billing & Invoices"
        subtitle="Monthly, onboarding, Connect activation and one-off invoices across all SACCOs"
        info="Start billing for new SACCOs, review subscriptions, Connect usage and transaction charges, add one-off charges, record payments or manage exemptions."
      />

      {notice && (
        <p role="status" className={notice.ok ? 'mb-3 text-sm text-mint-700' : 'mb-3 text-sm text-red-700'}>
          {notice.text}
        </p>
      )}
      <StartBilling />
      <MissingPricing onSelect={selectSacco} disabled={saccoLocked} />
      <MissingGroupCounts />
      <div className="flex gap-2.5 mb-4">
        <select
          className="py-2 px-3 border border-mid rounded-lg text-[13px] outline-none bg-surface"
          disabled={saccoLocked}
          value={saccoFilter}
          onChange={(e) => selectSacco(e.target.value)}
        >
          <option value="">All SACCOs</option>
          {(saccos?.results ?? []).map((s: any) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <select
          className="py-2 px-3 border border-mid rounded-lg text-[13px] outline-none bg-surface"
          disabled={markPaid.isPending}
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value)
            setSelectedInvoiceId(null)
            setPaymentRef('')
            setNotice(null)
          }}
        >
          {STATUS_OPTIONS.map((s) => (
            <option key={s || 'all'} value={s}>
              {s ? s[0].toUpperCase() + s.slice(1) : 'All statuses'}
            </option>
          ))}
        </select>
      </div>

      {saccoFilter && <BillingQuote saccoId={saccoFilter} pricing={api.pricing} />}
      {saccoFilter && (
        <ManualCharge
          key={saccoFilter}
          saccoId={saccoFilter}
          saccoName={saccos?.results?.find((s: any) => s.id === saccoFilter)?.name ?? 'the selected SACCO'}
        />
      )}
      {!saccoFilter && (
        <p className="mb-2 text-sm">Select a SACCO to check a pricing quote or add a one-off charge.</p>
      )}


      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* Invoices list */}
        <div className="bg-surface border border-mid rounded-[10px] overflow-x-auto">
          <div className="p-3 border-b border-surface-2 font-semibold text-sm text-ink">
            Invoices{invoices ? ` (${invoices.length})` : ''}
          </div>
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr className="bg-surface-2">
                {['Invoice', 'Period', 'Amount', 'Status', 'Actions'].map((h) => (
                  <th
                    key={h}
                    className="text-left py-2 px-3 text-[11px] text-ink-muted font-medium border-b border-mid"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {listError ? (
                <tr>
                  <td colSpan={5} className="p-6" role="alert">
                    Unable to load invoices.
                  </td>
                </tr>
              ) : isLoading ? (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-ink-muted">
                    Loading invoices...
                  </td>
                </tr>
              ) : !invoices || invoices.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-ink-muted">
                    No invoices found.
                  </td>
                </tr>
              ) : (
                invoices.map((invoice: any) => (
                  <tr
                    key={invoice.id}
                    className={`border-b border-surface-2 cursor-pointer hover:bg-violet-50/50 ${selectedInvoiceId === invoice.id ? 'bg-violet-50' : ''}`}
                    onClick={() => {
                      if (!markPaid.isPending && selectedInvoiceId !== invoice.id) {
                        setSelectedInvoiceId(invoice.id)
                        setPaymentRef('')
                        setNotice(null)
                      }
                    }}
                  >
                    <td className="py-2.5 px-3 font-medium text-xs">
                      <button className="underline">{invoice.invoice_number}</button>
                      <div className="text-xs">{invoice.sacco_name}</div>
                      <div className="mt-1 text-ink-muted">
                        {invoiceTypeLabel(invoice.invoice_type)}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-ink-muted text-xs">{invoice.period || '—'}</td>
                    <td className="py-2.5 px-3 font-medium">KES {invoice.amount?.toLocaleString() || '0'}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          invoice.status === 'paid'
                            ? 'bg-mint-50 text-mint-700'
                            : invoice.status === 'sent' || invoice.status === 'draft'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-red-50 text-red-800'
                        }`}
                      >
                        {invoice.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex gap-1">
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleDownload(invoice.id, 'pdf')
                          }}
                          className="px-2 py-1 rounded text-xs bg-violet-50 text-violet-700 hover:bg-violet-100 cursor-pointer"
                        >
                          PDF
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            resendMutation.mutate(invoice.id)
                          }}
                          disabled={resendMutation.isPending || invoice.status === 'paid'}
                          className="px-2 py-1 rounded text-xs bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-semibold cursor-pointer disabled:opacity-50"
                        >
                          Resend
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Invoice detail */}
        <div className="bg-surface border border-mid rounded-[10px] p-4">
          <div className="font-semibold text-sm text-ink mb-4">Invoice Details</div>
          {detailError ? (
            <p role="alert">Unable to verify invoice details.</p>
          ) : selectedInvoice ? (
            <div className="space-y-3">
              <div>
                <div className="text-xs text-ink-muted mb-1">Invoice Number</div>
                <div className="text-sm font-medium">
                  {selectedInvoice.sacco_name} · {selectedInvoice.invoice_number} ·{' '}
                  {invoiceTypeLabel(selectedInvoice.invoice_type)}
                </div>
              </div>
              <div>
                <div className="text-xs text-ink-muted mb-1">Amount</div>
                <div className="text-sm font-medium">
                  KES {selectedInvoice.amount?.toLocaleString() || '0'}
                </div>
              </div>
              <div>
                <div className="text-xs text-ink-muted mb-1">Status</div>
                <div className="text-sm capitalize">{selectedInvoice.status}</div>
              </div>
              <div>
                <div className="text-xs text-ink-muted mb-1">Period</div>
                <div className="text-sm">{selectedInvoice.period || '—'}</div>
              </div>
              <div>
                <div className="text-xs text-ink-muted mb-1">Due Date</div>
                <div className="text-sm">
                  {formatBusinessDate(selectedInvoice.due_date)}
                </div>
              </div>
              <div>
                <div className="text-xs text-ink-muted mb-1">Sent</div>
                <div className="text-sm">
                  {formatNairobiDate(selectedInvoice.sent_at)}
                </div>
              </div>
              <div>
                <div className="text-xs text-ink-muted mb-1">Line items</div>
                <div className="text-sm">
                  {selectedInvoice.line_items_count ?? selectedInvoice.line_items?.length ?? 0}
                </div>
              </div>

              <InvoiceCharges totals={selectedInvoice.by_type} lines={selectedInvoice.line_items} vat={selectedInvoice} />
              {selectedInvoice.status !== 'paid' && (
                <div className="mt-4 pt-4 border-t border-surface-2 space-y-2">
                  <div className="text-xs font-semibold text-ink">Record payment</div>
                  <p className="text-[11px] text-ink-faint">
                    Marks the invoice paid and immediately clears the SACCO's billing suspension. Amount is
                    taken from the invoice total ({`KES ${selectedInvoice.amount?.toLocaleString() || '0'}`}).
                  </p>
                  <input
                    className="w-full py-1.5 px-2 border border-mid rounded-lg text-[13px] outline-none"
                    placeholder="Payment reference (M-Pesa code, bank ref…)"
                    maxLength={100}
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                  />
                  <select
                    className="w-full py-1.5 px-2 border border-mid rounded-lg text-[13px] outline-none bg-surface"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as 'mpesa' | 'bank' | 'internal')}
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m[0].toUpperCase() + m.slice(1)}
                      </option>
                    ))}
                  </select>
                  <details className="text-[12px]">
                    <summary className="cursor-pointer">The SACCO withheld tax (5% withholding certificate)</summary>
                    <div className="mt-1 grid gap-1">
                      <input className="w-full py-1.5 px-2 border border-mid rounded-lg text-[13px] outline-none" type="number" step="0.01" min="0"
                        placeholder="Amount withheld (KES)" value={withheld} onChange={(e) => setWithheld(e.target.value)} />
                      <input className="w-full py-1.5 px-2 border border-mid rounded-lg text-[13px] outline-none" maxLength={60}
                        placeholder="KRA withholding certificate number" value={certificate} onChange={(e) => setCertificate(e.target.value)} />
                      <p className="text-ink-muted">The cash received plus the amount withheld must cover the invoice total.</p>
                    </div>
                  </details>
                  <button
                    onClick={handleMarkPaid}
                    disabled={markPaid.isPending || checkingInvoice || listError || !paymentRef.trim()}
                    className="w-full py-2 rounded-lg bg-mint-600 hover:bg-mint-700 text-white text-[13px] font-semibold disabled:opacity-50"
                  >
                    {markPaid.isPending ? 'Recording…' : 'Mark as paid'}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="text-sm text-ink-muted">
              {selectedInvoiceId ? 'Loading invoice…' : 'Select an invoice to view details.'}
            </div>
          )}
        </div>
      </div>

      {/* SACCO Billing Exemption Controls */}
      <div className="mt-5 bg-surface border border-mid rounded-[10px] p-4">
        <div className="font-semibold text-sm text-ink mb-1">
          SACCO Billing Exemption &amp; Overdue Suspension Bypass
        </div>
        <p className="text-xs text-ink-muted mb-3">
          This exemption prevents automatic suspension for overdue invoices. Fees still accrue and existing
          invoices remain payable.
        </p>

        {saccoFilter ? (
          <div className="max-w-md space-y-3 pt-2">
            <div className="flex items-center gap-3">
              <label className="text-xs text-ink-muted font-medium">Action</label>
              <button
                type="button"
                disabled={exemptionMutation.isPending}
                onClick={() => {
                  setIsExempt(!isExempt)
                  setExemptionReason('')
                }}
                className={`px-3 py-1 text-xs font-bold rounded-full border cursor-pointer ${
                  isExempt
                    ? 'bg-amber-50 text-amber-800 border-amber-300'
                    : 'bg-surface-2 text-ink-muted border-mid'
                }`}
              >
                {isExempt ? 'Grant exemption' : 'Lift exemption'}
              </button>
            </div>

            <div>
              <label className="text-xs text-ink-muted mb-1 block">
                Audit Justification / Exemption Reason
              </label>
              <textarea
                rows={2}
                placeholder="Reason for granting billing exemption..."
                disabled={!isExempt || exemptionMutation.isPending}
                value={exemptionReason}
                onChange={(e) => setExemptionReason(e.target.value)}
                className="w-full py-1.5 px-2 border border-mid rounded-lg text-xs outline-none bg-surface"
                required={isExempt}
              />
            </div>

            <button
              onClick={() => {
                if (!saccoFilter || (isExempt && !exemptionReason.trim())) return
                exemptionMutation.mutate({ saccoId: saccoFilter, exempt: isExempt, reason: exemptionReason })
              }}
              disabled={exemptionMutation.isPending || (isExempt && !exemptionReason.trim())}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            >
              {exemptionMutation.isPending ? 'Updating...' : 'Update Exemption Status'}
            </button>
          </div>
        ) : (
          <p className="text-xs text-amber-800 bg-amber-50 p-2.5 rounded-lg border border-amber-200">
            Select a specific SACCO in the dropdown filter above to manage its billing exemption status.
          </p>
        )}
      </div>
    </div>
  )
}
