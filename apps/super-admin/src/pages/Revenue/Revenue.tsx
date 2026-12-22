import { useRevenueChart, useRevenueSummary } from '../../hooks/usePlatformData'
import { PageHeader } from '../../components/ui/PageHeader'
import { MetricCard } from '../../components/ui/MetricCard'
import { Card } from '../../components/ui/Card'
import { DataTable } from '../../components/ui/DataTable'

function formatKes(value: number): string {
  return 'KES ' + value.toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

type SaccoRevenueRow = {
  sacco_name: string
  total_invoiced: number
  total_paid: number
  outstanding: number
}

// Keep the backend's decimal digits, including amounts beyond JS number precision.
function exactKes(amount: string) {
  const [whole, fraction] = amount.split('.')
  return 'KES ' + whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + fraction
}

export function Revenue() {
  const chart = useRevenueChart()
  const periods = chart.data ?? []
  const detailed = periods.length > 0 && periods.every(row => row.by_type !== undefined)
  const { data: summary, isLoading: summaryLoading, error: revenueError } = useRevenueSummary()

  if (summaryLoading) return <div className="p-6 text-ink-muted">Loading revenue data...</div>

  if (revenueError || !summary) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-800">
          <div className="font-semibold mb-1">Failed to load revenue data</div>
          <div className="text-[13px] text-red-900">
            {revenueError?.message || 'Unable to fetch revenue data. Please check your connection.'}
          </div>
        </div>
      </div>
    )
  }

  const series = [
    { key: 'billed', label: 'Billed', color: 'bg-indigo-500' },
    { key: 'collected', label: 'Collected', color: 'bg-emerald-500' },
    { key: 'owed', label: 'Owed', color: 'bg-amber-500' },
  ] as const
  const peak = detailed ? Math.max(1, ...periods.flatMap(row =>
    series.map(field => Math.abs(Number(row[field.key]))))) : 1
  const rows = summary.by_month
  const maxPaid = Math.max(...rows.map((r: any) => r.total_paid), 1)
  const bySacco = (summary?.by_sacco ?? []) as SaccoRevenueRow[]

  return (
    <div className="p-5">
      <PageHeader
        title="Revenue & billing"
        subtitle="Platform-wide earnings, collections and arrears"
        info="Paid totals group all invoice types by billing month. Open invoices exclude drafts. SACCO balances include unpaid drafts."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 mb-5">
        <MetricCard
          label="Revenue — all time"
          value={summary ? formatKes(summary.total_revenue_all_time) : '—'}
          delta="Paid invoices, lifetime"
          accent
        />
        <MetricCard
          label="Paid for this billing month"
          value={summary ? formatKes(summary.revenue_this_month) : '—'}
          delta={summary ? `Last month ${formatKes(summary.revenue_last_month)}` : ''}
        />
        <MetricCard
          label="Outstanding"
          value={summary ? formatKes(summary.outstanding_invoices_total) : '—'}
          delta={
            summary
              ? `${summary.outstanding_invoices_count} open · ${summary.overdue_invoices_count} overdue`
              : ''
          }
        />
        <MetricCard
          label="Suspended SACCOs"
          value={summary ? `${summary.suspended_saccos_count}` : '—'}
          delta="Billing-blocked"
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {detailed ? (
          <Card title="Billed, collected and owed">
            <div className="flex gap-4 text-xs text-ink-muted">
              {series.map(field => (
                <span key={field.key} className="flex items-center gap-1">
                  <span className={field.color + ' h-2 w-2 rounded-sm'} />{field.label}
                </span>
              ))}
            </div>
            <div className="overflow-x-auto">
              <div className="flex gap-2 pt-5 min-w-max">
                {periods.map(row => (
                  <div key={row.month} className="flex-1 text-center">
                    <div className="flex h-36 items-end justify-center gap-0.5 border-b border-mid">
                      {series.map(field => (
                        <div key={field.key} className={field.color + ' w-2 rounded-t-sm'}
                          style={{ height: Math.max(0, Number(row[field.key]) / peak * 100) + '%' }}
                          title={row.month + ' · ' + field.label + ' ' + exactKes(row[field.key]!)} />
                      ))}
                    </div>
                    <div className="text-[10px] mt-2 text-ink-muted">{row.month.slice(5)}/{row.month.slice(2,4)}</div>
                  </div>
                ))}
              </div>
            </div>
            <p className="mt-3 text-xs text-ink-muted">Monthly amounts in KES. Exact balances and credits appear below.</p>
          </Card>
        ) : (
        <Card title="Paid invoices by billing month">
          {rows.length === 0 ? (
            <div className="text-xs text-ink-muted">No revenue data returned from the backend.</div>
          ) : (
            <>
              <div className="h-24 flex items-end gap-1 mb-2">
                {rows.map((row: any, i: number) => (
                  <div
                    key={row.month}
                    className="flex-1 bg-indigo-400 rounded-t min-w-[8px]"
                    style={{ height: `${(row.total_paid / maxPaid) * 100}%`, opacity: 0.4 + (i % 3) * 0.2 }}
                    title={`${row.month}: ${formatKes(row.total_paid)}`}
                  />
                ))}
              </div>
              <div className="flex justify-between text-[9px] text-ink-faint">
                {rows.slice(-12).map((row: any) => (
                  <span key={row.month}>{row.month.slice(5, 7)}</span>
                ))}
              </div>
            </>
          )}
        </Card>
        )}

        <Card title="Invoiced vs collected by SACCO">
          {summaryLoading ? (
            <div className="text-xs text-ink-muted">Loading SACCO revenue...</div>
          ) : bySacco.length === 0 ? (
            <div className="text-xs text-ink-muted">No SACCO revenue data returned from the backend.</div>
          ) : (
            <DataTable
              columns={[
                { key: 'sacco_name', header: 'SACCO', render: (row: SaccoRevenueRow) => row.sacco_name },
                {
                  key: 'total_invoiced',
                  header: 'Invoiced',
                  render: (row: SaccoRevenueRow) => formatKes(row.total_invoiced),
                },
                {
                  key: 'total_paid',
                  header: 'Collected',
                  render: (row: SaccoRevenueRow) => formatKes(row.total_paid),
                },
                {
                  key: 'outstanding',
                  header: 'Unpaid incl. drafts',
                  render: (row: SaccoRevenueRow) => (
                    <span className={row.outstanding > 0 ? 'font-semibold text-red-700' : 'text-ink-muted'}>
                      {formatKes(row.outstanding)}
                    </span>
                  ),
                },
              ]}
              data={bySacco}
              keyExtractor={(row: SaccoRevenueRow) => row.sacco_name}
            />
          )}
        </Card>
      </div>

      {chart.isError && (
        <div role="alert" className="mt-4 text-sm text-red-700">
          Could not load the monthly breakdown. <button className="underline" onClick={() => void chart.refetch()}>Retry</button>
        </div>
      )}
      {detailed ? (
        <Card title="Monthly revenue breakdown" className="mt-4">
          <p className="mb-3 text-xs text-ink-muted">Billed by service month. Collections reflect the month payment was received. Expand a month to see charges by type.</p>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs tabular-nums whitespace-nowrap">
              <thead className="text-ink-muted">
                <tr>{['Month', 'Billed', 'Collected', 'Owed', 'Credits'].map(label =>
                  <th key={label} className="px-3 py-2 first:text-left">{label}</th>)}</tr>
              </thead>
              {periods.map(row => (
                <tbody key={row.month} className="border-t border-mid">
                  <tr>
                    <th scope="row" className="text-left px-3 py-3">{row.month}</th>
                    {(['billed', 'collected', 'owed', 'credits'] as const).map(field =>
                      <td key={field} className="px-3 py-3">{exactKes(row[field]!)}</td>)}
                  </tr>
                  <tr><td colSpan={5} className="text-left px-3 pb-3">
                    <details>
                      <summary className="cursor-pointer text-violet-600">Charges by type for {row.month}</summary>
                      <dl className="mt-2 space-y-1">
                        {Object.entries(row.by_type!).map(([code, amount]) => (
                          <div key={code} className="flex justify-between gap-4">
                            <dt>{code.replace(/_/g, ' ')}</dt><dd>{exactKes(amount)}</dd>
                          </div>
                        ))}
                        {Object.keys(row.by_type!).length === 0 && <div>No charges for this month.</div>}
                      </dl>
                    </details>
                  </td></tr>
                </tbody>
              ))}
            </table>
          </div>
        </Card>
      ) : (
      <Card title="Invoices by billing month" className="mt-4">
        <DataTable
          columns={[
            { key: 'month', header: 'Month', render: (row: any) => row.month },
            {
              key: 'total_invoiced',
              header: 'Invoiced',
              render: (row: any) => formatKes(row.total_invoiced),
            },
            {
              key: 'balance',
              header: 'Unpaid incl. drafts',
              render: (row: any) => formatKes(row.total_invoiced - row.total_paid),
            },
            {
              key: 'total_paid',
              header: 'Paid',
              render: (row: any) => (
                <span className="font-semibold text-violet-600">{formatKes(row.total_paid)}</span>
              ),
            },
          ]}
          data={rows}
          keyExtractor={(row: any) => row.month}
        />
      </Card>
      )}
    </div>
  )
}
