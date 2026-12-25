const labels: Record<string, string> = {
  deposit: 'Member deposits',
  repayment: 'Loan repayments',
  disbursement: 'Loan disbursements',
  withdrawal: 'Savings withdrawals',
  subscription_fee: 'Monthly subscription',
  onboarding_fee: 'One-time onboarding',
  connect_sms_usage: 'Connect SMS',
  connect_iprs_usage: 'Connect identity checks (IPRS)',
  connect_crb_usage: 'Connect credit checks (CRB)',
  connect_comms_fee: 'Communications management',
  connect_ussd_usage: 'Connect USSD sessions',
  connect_monthly_fee: 'Connect monthly service fees',
  connect_activation_fee: 'One-time Connect activation',
  manual_charge: 'One-off charge',
  annual_subscription_fee: 'Yearly subscription',
}
const invoiceTypes: Record<string, string> = {
  RECURRING: 'Monthly',
  ONBOARDING: 'One-time onboarding',
  CONNECT_ACTIVATION: 'One-time Connect activation',
  MANUAL_CHARGE: 'One-off charge',
  ANNUAL_SUBSCRIPTION: 'Yearly subscription',
}
export const invoiceTypeLabel = (type: string) => invoiceTypes[type] ?? type
const money = (n: number) =>
  'KES ' + n.toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
type Breakdown = Record<string, { count: number; total_fee: number; total_gross_amount: number }>
type Line = {
  transaction_type: string
  transaction_ref: string | null
  rate_applied: string
  fee_model: string
  description?: string
  gross_amount: number
  net_amount: number
  platform_fee: number
  created_at: string
}
type Vat = { vat_amount?: number; vat_rate?: number; total_amount?: number; amount?: number; prices_include_vat?: boolean }
export function InvoiceCharges({ totals, lines, vat }: { totals: Breakdown; lines?: Line[]; vat?: Vat }) {
  const rows = Object.entries(totals).filter(([, row]) => row.count > 0)
  if (!rows.length) return <p className="my-3 text-xs text-ink-muted">No charges recorded.</p>
  return (
    <div className="my-3 min-w-0 text-xs">
      <h3 className="mb-2 font-semibold">Charges by type</h3>
      <dl>
        {rows.map(([code, row]) => (
          <div key={code} className="flex justify-between gap-3 border-t border-surface-3 py-2">
            <dt>
              {labels[code] ?? code}{' '}
              <span className="text-ink-muted">
                ({row.count} {row.count === 1 ? 'line' : 'lines'})
              </span>
            </dt>
            <dd className="whitespace-nowrap font-medium tabular-nums">{money(row.total_fee)}</dd>
          </div>
        ))}
        {vat?.vat_amount ? <>
          <div className="flex justify-between gap-3 border-t border-surface-3 py-2">
            <dt>VAT at {vat.vat_rate}%{vat.prices_include_vat ? ' (included in the prices above)' : ''}</dt>
            <dd className="whitespace-nowrap font-medium tabular-nums">{money(vat.vat_amount)}</dd>
          </div>
          <div className="flex justify-between gap-3 border-t border-surface-3 py-2 font-semibold">
            <dt>Total due</dt>
            <dd className="whitespace-nowrap tabular-nums">{money(vat.total_amount ?? vat.amount ?? 0)}</dd>
          </div>
        </> : null}
      </dl>
      {lines && (
        <details className="mt-2">
          <summary className="cursor-pointer font-medium">Rates and references ({lines.length})</summary>
          <div className="mt-2 max-h-80 overflow-auto">
            {lines.map((line, i) => (
              <div key={i} className="space-y-1 break-words border-t border-surface-3 py-3">
                <p className="flex justify-between gap-2 font-semibold">
                  <span>{labels[line.transaction_type] ?? line.transaction_type}</span>
                  <span>{money(line.platform_fee)}</span>
                </p>
                {/* For one-off charges rate_applied is just a cut-off copy of the description. */}
                <p className="whitespace-pre-wrap">
                  {line.description || `${line.rate_applied} · ${line.fee_model}`}
                </p>
                {line.transaction_ref && (
                  <p>
                    Reference {line.transaction_ref} · Gross {money(line.gross_amount)} · Net{' '}
                    {money(line.net_amount)}
                  </p>
                )}
                <p className="text-ink-muted">
                  {new Date(line.created_at).toLocaleString('en-KE', { timeZone: 'Africa/Nairobi' })} EAT
                </p>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  )
}
