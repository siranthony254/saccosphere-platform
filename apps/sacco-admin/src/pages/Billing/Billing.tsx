import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { api, formatBillingMonth, formatBusinessDate } from '@saccosphere/api-client'
import { useInvoices, useInvoice, useCurrentMonthBilling, useDownloadInvoice } from '../../hooks/useBilling'
import { useAuthStore } from '../../store/useAuthStore'
import { BillingQuote, InvoiceCharges, InfoTip, invoiceTypeLabel } from '@saccosphere/ui'

const statusStyles: Record<string, { bg: string; color: string }> = {
  paid: { bg: 'bg-mint-50', color: 'text-mint-700' },
  suspended: { bg: 'bg-red-50', color: 'text-red-700' },
  pending: { bg: 'bg-amber-50', color: 'text-amber-700' },
  overdue: { bg: 'bg-red-50', color: 'text-red-700' },
}

export function Billing() {
  const saccoId = useAuthStore((s) => s.saccoId)
  const [invoiceId, selectInvoice] = useState('')
  const detail = useInvoice(invoiceId)
  const { data: invoiceData, isLoading, isError } = useInvoices()
  const { data: currentMonth, isError: previewError } = useCurrentMonthBilling()
  const { mutate: downloadInvoice } = useDownloadInvoice()

  const resendMutation = useMutation({
    mutationFn: (id: string) => api.saccoAdmin.resendInvoice(id),
    onSuccess: () => toast.success('Invoice email queued.'),
    onError: (err: any) => toast.error(err?.message || 'Failed to resend invoice.'),
  })

  const handleDownload = (id: string, format: 'pdf') => {
    downloadInvoice(
      { id, format },
      {
        onSuccess: ({ blob, filename }) => {
          const url = URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = url
          a.download = filename
          document.body.appendChild(a)
          a.click()
          document.body.removeChild(a)
          URL.revokeObjectURL(url)
        },
        onError: (err: any) => toast.error(err?.message || 'Failed to download invoice document.'),
      }
    )
  }

  return (
    <div className="p-5">
      {/* Header */}
      <div className="flex justify-between items-center mb-5">
        <div>
          <div className="text-lg font-semibold text-ink flex items-center gap-1.5">
            SaaS Billing & Invoices
            <InfoTip
              text="Review invoice charges and download issued invoices."
              label="About SaaS Billing & Invoices"
            />
          </div>
          <div className="text-xs text-ink-muted">
            <Link to="/billing/terms" className="mr-2 text-violet-600 underline">Our terms with SaccoSphere</Link>
            Onboarding, monthly subscriptions, Connect services, transaction fees and one-off charges
          </div>
        </div>
      </div>

      {saccoId && <BillingQuote saccoId={saccoId} pricing={api.pricing} />}
      {/* Current month running total (preview — invoice cut on the 1st) */}
      <p className="mb-3 text-xs text-ink-muted">
        The preview and invoice list cover all SACCOs accessible to this login. Only the pricing quote is
        specific to the selected SACCO.
      </p>
      {previewError && (
        <p role="alert" className="mb-3 text-sm text-red-700">
          Current charges unavailable.
        </p>
      )}
      {currentMonth && !previewError && (
        <div className="mb-5 bg-white border border-[#e5ede9] rounded-[10px] p-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="text-[11px] text-ink-muted font-medium uppercase tracking-wide">
                Uninvoiced charges so far
                {currentMonth.billing_month ? ` · ${formatBillingMonth(currentMonth.billing_month)}` : ''}
              </div>
              <div className="text-2xl font-bold text-ink mt-0.5">
                KES {currentMonth.projected_invoice_total.toLocaleString()}
              </div>
              <div className="text-xs text-ink-muted">
                {currentMonth.transactions_count.toLocaleString()} invoice lines
              </div>
            </div>
            {currentMonth.note && (
              <p className="text-[11px] text-ink-faint max-w-xs text-right">{currentMonth.note}</p>
            )}
          </div>
          <InvoiceCharges totals={currentMonth.by_type} />
          <p className="text-xs text-ink-muted">
            Monthly subscription and Connect charges may be added at month-end.
          </p>
        </div>
      )}
      {invoiceId && (
        <section className="mb-4 rounded-lg border bg-surface p-4">
          <button className="float-right text-sm underline" onClick={() => selectInvoice('')}>
            Close
          </button>
          {detail.isError ? (
            <p role="alert">Unable to verify invoice details. Refresh and try again.</p>
          ) : detail.data ? (
            <>
              <h2 className="font-semibold">
                {detail.data.invoice_number} ·{' '}
                {invoiceTypeLabel(detail.data.invoice_type)}
              </h2>
              <InvoiceCharges totals={detail.data.by_type} lines={detail.data.line_items} vat={detail.data} />
              <p className="font-semibold">
                Total KES {detail.data.amount.toLocaleString('en-KE', { minimumFractionDigits: 2 })}
              </p>
            </>
          ) : (
            <p>Loading invoice…</p>
          )}
        </section>
      )}

      {/* Invoices Table */}
      <div className="bg-white border border-[#e5ede9] rounded-[10px] overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-surface-2 border-b border-[#e5ede9]">
              {[
                'Invoice No.',
                'Billing Period',
                'Amount (KES)',
                'Status',
                'Due Date',
                'Paid Date',
                'Actions',
              ].map((h) => (
                <th key={h} className="text-left px-3 py-2 text-[11px] text-ink-muted font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {isError ? (
              <tr>
                <td colSpan={7} role="alert" className="p-5">
                  Unable to load invoices.
                </td>
              </tr>
            ) : isLoading ? (
              [1, 2, 3].map((i) => (
                <tr key={i}>
                  <td colSpan={7} className="p-5">
                    <div className="h-5 bg-ink-faint rounded-[4px]" />
                  </td>
                </tr>
              ))
            ) : (invoiceData?.results ?? []).length === 0 ? (
              <tr>
                <td colSpan={7} className="p-10 text-center text-ink-muted italic">
                  No billing invoices issued yet.
                </td>
              </tr>
            ) : (
              (invoiceData?.results ?? []).map((inv, ri) => {
                const style = statusStyles[inv.status] ?? statusStyles.pending
                return (
                  <tr
                    key={inv.id}
                    className={`${ri % 2 === 0 ? 'bg-white' : 'bg-surface-2'} border-b border-surface-3`}
                  >
                    <td className="px-3 py-3 font-mono font-semibold text-ink">
                      <button className="underline" onClick={() => selectInvoice(inv.id)}>
                        {inv.invoice_number}
                      </button>
                      <div className="text-xs font-normal">
                        {invoiceTypeLabel(inv.invoice_type)}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs text-ink">{inv.period}</td>
                    <td className="px-3 py-3 font-semibold text-ink">KES {inv.amount.toLocaleString()}</td>
                    <td className="px-3 py-3">
                      <span
                        className={`${style.bg} ${style.color} px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase`}
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-xs text-ink-muted">{formatBusinessDate(inv.due_date)}</td>
                    <td className="px-3 py-3 text-xs text-ink-muted">{inv.paid_date ?? '—'}</td>
                    <td className="px-3 py-3 flex gap-1.5">
                      <button
                        onClick={() => handleDownload(inv.id, 'pdf')}
                        className="px-2.5 py-1 rounded border border-ink-faint bg-white text-ink text-[11px] font-medium hover:bg-surface-2 cursor-pointer"
                      >
                        PDF
                      </button>
                      <button
                        onClick={() => resendMutation.mutate(inv.id)}
                        disabled={resendMutation.isPending || inv.status === 'paid'}
                        className="px-2.5 py-1 rounded border border-violet-200 bg-violet-50 text-violet-700 text-[11px] font-semibold hover:bg-violet-100 cursor-pointer disabled:opacity-50"
                      >
                        Resend
                      </button>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
