import { useNavigate } from 'react-router-dom'
import {
  usePlatformOverview,
  usePlatformLiveFeed,
  useTopSaccos,
  usePlatformAlerts,
  useRevenueSummary,
} from '../hooks/usePlatformData'

import { useEffect, useState } from 'react'
import { Icon, Skeleton } from '@saccosphere/ui'
import { useAuthStore } from '../store/useAuthStore'
import { PageHeader } from '../components/ui/PageHeader'
import { MetricCard } from '../components/ui/MetricCard'
import { Card } from '../components/ui/Card'
import { DataTable } from '../components/ui/DataTable'
import { Badge } from '../components/ui/Badge'
import { SaccoAvatar } from '../components/saccos/SaccoAvatar'
import { HealthDot } from '../components/ui/HealthDot'
import { PlatformDecisions } from '../components/PlatformDecisions'
import type { TopSaccos, PlatformAlert } from '@saccosphere/schemas'

function formatKes(value: number): string {
  if (value >= 1_000_000_000) return `KES ${(value / 1_000_000_000).toFixed(1)}B`
  if (value >= 1_000_000) return `KES ${(value / 1_000_000).toFixed(1)}M`
  if (value >= 1_000) return `KES ${(value / 1_000).toFixed(0)}K`
  return `KES ${value.toLocaleString()}`
}

// Greets by the time of day on the person's own device.
const greeting = (hour: number) => (hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening')

// Paid invoices per billing month as bars that grow in (at once under
// reduced motion). The latest month is the strongest colour.
function RevenueBars({ rows }: { rows: { month: string; total_paid: number }[] }) {
  const [grown, setGrown] = useState(false)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setGrown(true))
    return () => cancelAnimationFrame(frame)
  }, [])
  const shown = rows.slice(-12)
  const max = Math.max(...shown.map(r => r.total_paid), 1)
  return (
    <>
      <div className="h-24 flex items-end gap-1" role="img"
        aria-label={'Paid invoices by month: ' + shown.map(r => `${r.month} ${formatKes(r.total_paid)}`).join(', ')}>
        {shown.map((row, i) => (
          <div key={row.month} title={`${row.month}: ${formatKes(row.total_paid)}`}
            className="flex-1 min-w-[8px] rounded-t-md transition-[height,filter] duration-700 ease-out hover:brightness-110 motion-reduce:transition-none"
            style={{
              height: grown ? `${Math.max((row.total_paid / max) * 100, row.total_paid > 0 ? 3 : 0)}%` : '0%',
              transitionDelay: `${i * 40}ms`,
              background: i === shown.length - 1
                ? 'linear-gradient(to top, rgb(var(--accent-600)), rgb(var(--accent-400)))'
                : 'linear-gradient(to top, rgb(var(--accent-300) / 0.7), rgb(var(--accent-200) / 0.7))',
            }} />
        ))}
      </div>
      <div className="flex gap-1 text-[9px] text-ink-faint mt-2" aria-hidden="true">
        {shown.map(row => <span key={row.month} className="flex-1 min-w-[8px] text-center">{String(row.month).slice(5, 7)}</span>)}
      </div>
    </>
  )
}

const alertBadgeVariant = (severity: string): 'error' | 'warning' | 'info' => {
  const s = severity.toLowerCase()
  if (s === 'critical' || s === 'high') return 'error'
  if (s === 'medium' || s === 'warning') return 'warning'
  return 'info'
}

export function Overview() {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const { data: overview, isLoading: overviewLoading, error: overviewError } = usePlatformOverview()

  const { feed, connected } = usePlatformLiveFeed()
  const { data: topSaccos, isLoading: topLoading } = useTopSaccos()
  const { data: alerts, isLoading: alertsLoading } = usePlatformAlerts()
  const { data: summary, isLoading: revenueLoading, isError: revenueError } = useRevenueSummary()
  const revenue = summary?.by_month

  return (
    <div className="p-5">
      {overviewLoading ? (
        <div role="status" aria-label="Loading platform data">
          <Skeleton className="h-3 w-28 mb-2" />
          <Skeleton className="h-5 w-48 mb-6" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
            {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-[76px] rounded-[10px]" />)}
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            {[1, 2].map(i => <Skeleton key={i} className="h-40 rounded-[10px]" />)}
          </div>
        </div>
      ) : overviewError || !overview ? (
        <div className="p-6">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-800">
            <div className="font-semibold mb-1">Failed to load overview</div>
            <div className="text-[13px] text-red-900">
              {overviewError && typeof overviewError === 'object' && 'message' in overviewError
                ? String((overviewError as any).message)
                : 'Unable to fetch platform data. Please check your connection.'}
            </div>
          </div>
        </div>
      ) : (
        <>
          {user?.first_name && <div className="text-xs font-medium text-violet-700 mb-0.5">{greeting(new Date().getHours())}, {user.first_name}</div>}
          <PageHeader
            title="System overview"
            subtitle={`SaccoSphere platform · All SACCOs · ${new Date().toLocaleDateString('en-KE', { day: 'numeric', month: 'long', year: 'numeric' })}`}
            info="Your home base — a quick read on how the whole platform is doing today: SACCOs, members, money moving, and anything that needs your attention."
            actions={
              <div
                className={`flex items-center gap-1.5 text-xs py-1.5 px-3 rounded-md ${
                  overview.all_systems_operational ? 'bg-mint-50 text-mint-700' : 'bg-red-50 text-red-700'
                }`}
              >
                <div className={`w-1.5 h-1.5 rounded-full ${overview.all_systems_operational ? 'bg-mint-500' : 'bg-red-500'}`} />
                <span>{overview.all_systems_operational ? 'All systems operational' : 'System issues detected'}</span>
              </div>
            }
          />

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
            <MetricCard
              label="Platform transaction volume"
              value={formatKes(overview.transaction_volume_mtd_kes)}
              count={overview.transaction_volume_mtd_kes}
              format={n => formatKes(Math.round(n))}
              delta={overview.transaction_volume_change_pct
                ? `${overview.transaction_volume_change_pct >= 0 ? '+' : ''}${overview.transaction_volume_change_pct.toFixed(1)}% vs last month`
                : 'No change data'}
              accent
            />
            <MetricCard
              label="Active SACCOs"
              value={overview.active_saccos.toLocaleString()}
              count={overview.active_saccos}
              format={n => Math.round(n).toLocaleString()}
              delta="Registered & active"
            />
            <MetricCard
              label="Total members"
              value={overview.total_members.toLocaleString()}
              count={overview.total_members}
              format={n => Math.round(n).toLocaleString()}
              delta="Approved memberships"
            />
            <MetricCard
              label="Charges recorded (MTD)"
              value={formatKes(overview.platform_revenue_mtd_kes)}
              count={overview.platform_revenue_mtd_kes}
              format={n => formatKes(Math.round(n))}
              delta="By line creation date"
            />
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-4">
              <PlatformDecisions />
              <Card
                title="Paid invoices by billing month"
              >
                {revenueError ? <p role="alert">Invoice totals unavailable.</p> : revenueLoading ? (
                  <div className="text-xs text-ink-muted">Loading revenue chart...</div>
                ) : (revenue ?? []).length === 0 ? (
                  <div className="text-xs text-ink-muted">No revenue data returned from the backend.</div>
                ) : (
                  <RevenueBars rows={revenue ?? []} />
                )}
              </Card>

              <Card title="Platform alerts">
                {alertsLoading ? (
                  <div className="text-xs text-ink-muted">Loading alerts...</div>
                ) : (alerts ?? []).length === 0 ? (
                  <div className="text-xs text-ink-muted">No platform alerts.</div>
                ) : (
                  <div className="space-y-2">
                    {(alerts ?? []).slice(0, 5).map((alert: PlatformAlert) => (
                      <div key={alert.id} className="text-xs text-ink-soft leading-relaxed">
                        <span className="font-medium">{alert.sacco_name}:</span> {alert.description}
                        <Badge variant={alertBadgeVariant(alert.severity)} className="ml-2">
                          {alert.severity}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>

            <div className="space-y-4">
              <Card
                title="Top SACCOs by transaction volume"
                action={<span className="text-[11px] text-violet-500 font-medium cursor-pointer" onClick={() => navigate('/saccos')}>All SACCOs</span>}
              >
                {topLoading ? (
                  <div className="text-xs text-ink-muted">Loading top SACCOs...</div>
                ) : (topSaccos ?? []).length === 0 ? (
                  <div className="text-xs text-ink-muted">No SACCO data returned from the backend.</div>
                ) : (
                  <DataTable
                    columns={[
                      {
                        key: 'sacco',
                        header: 'SACCO',
                        render: (row: TopSaccos) => (
                          <div className="flex items-center gap-2">
                            <SaccoAvatar name={row.sacco_name} size="sm" />
                            <span className="font-medium">{row.sacco_name}</span>
                          </div>
                        ),
                      },
                      { key: 'member_count', header: 'Members', render: (row: TopSaccos) => row.member_count.toLocaleString() },
                      {
                        key: 'txn_volume_this_month',
                        header: 'Txn volume',
                        render: (row: TopSaccos) => formatKes(row.txn_volume_this_month),
                      },
                      {
                        key: 'platform_fee_this_month',
                        header: 'Platform fee',
                        render: (row: TopSaccos) => <Badge variant="success">{formatKes(row.platform_fee_this_month)}</Badge>,
                      },
                      {
                        key: 'health_status',
                        header: 'Health',
                        render: (row: TopSaccos) => <HealthDot status={row.health_status.toLowerCase()} />,
                      },
                    ]}
                    data={topSaccos ?? []}
                    keyExtractor={(row: TopSaccos) => row.sacco_id}
                    onRowClick={(row: TopSaccos) => navigate(`/saccos/${row.sacco_id}`)}
                  />
                )}
              </Card>


              <Card
                title="Live transaction feed — all SACCOs"
                action={
                  <div className="flex items-center gap-1 text-[11px] text-violet-500">
                    <div className="w-1.5 h-1.5 rounded-full bg-violet-500" />
                    <span>{connected ? 'Real-time' : 'Connecting...'}</span>
                  </div>
                }
              >
                <DataTable
                  columns={[
                    { key: 'time', header: 'Time', render: (row: any) => <span className="text-ink-faint font-mono text-[10px]">{row.time}</span> },
                    { key: 'member', header: 'Member', render: (row: any) => <span>{row.member}</span> },
                    { key: 'sacco', header: 'SACCO', render: (row: any) => <span className="text-ink-muted">{row.sacco}</span> },
                    { key: 'type', header: 'Type', render: (row: any) => <span>{row.type}</span> },
                    {
                      key: 'amount',
                      header: 'Amount',
                      render: (row: any) => (
                        <span className={`font-semibold ${row.status === 'failed' ? 'text-red-700' : 'text-mint-700'}`}>
                          {row.status === 'failed' ? '-' : '+'}{row.amount.toLocaleString()}
                        </span>
                      ),
                    },
                    {
                      key: 'status',
                      header: 'Status',
                      render: (row: any) => (
                        <Badge variant={row.status === 'completed' ? 'success' : 'error'}>
                          <Icon name={row.status === 'completed' ? 'check' : 'x'} size={12} />
                        </Badge>
                      ),
                    },
                  ]}
                  data={feed}
                  emptyMessage="No transactions returned from the backend yet."
                  keyExtractor={(row: any, index: number) => `${row.id}-${index}`}
                />
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
