import { availableApis } from '@saccosphere/schemas'
import { useFeature, useTerms } from '../hooks/useCapabilities'
import { Leadership } from '../components/Leadership'
import { useCapabilities } from '../hooks/useCapabilities'
import { canSeeCard, canOpen } from '../hooks/access'
import { useSaccoAdminDashboard, useDisbursementsDashboard, useContributionsDashboard } from '../hooks/useSaccoAdminDashboard'
import { useLiquidityStatus, useNPLDashboard } from '../hooks/useLiquidityNpl'
import { useSacco } from '../hooks/useSacco'
import { useKycQueue } from '../hooks/useKyc'
import { InfoTip, ProgressBar, RingGauge } from '@saccosphere/ui'
import { useAuthStore } from '../store/useAuthStore'
import { Link } from 'react-router-dom'
import { AddOnPreviews, Decisions, SectorToday } from '../components/DashboardExtras'
import { currencyCode } from '@saccosphere/config'
import { useEffect, useState } from 'react'

// Rolls a figure up from zero when it first shows. Skipped when the person
// has asked their device for less motion, and the real value is always what
// screen readers get.
function useCountUp(target: number, ms = 900) {
  const [shown, setShown] = useState(target)
  useEffect(() => {
    if (typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(target)
      return
    }
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms)
      setShown(target * (1 - Math.pow(1 - t, 3)))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, ms])
  return shown
}

// Greets by the time of day on the person's own device.
function greeting(hour: number) {
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
}

const rateTone = (pct: number) => (pct >= 80 ? 'good' : pct >= 50 ? 'warn' : 'bad')

// The first job waiting for this person, in a bold card at the top. It uses
// the same list as "Pending actions", in the same order.
function FocusCard({ first, total }: { first?: { path: string; label: string }; total: number }) {
  return (
    <div className="focus-card relative mb-5 overflow-hidden rounded-2xl p-5 text-white shadow-lg"
      style={{ background: 'linear-gradient(120deg, rgb(var(--accent-700)) 0%, rgb(var(--accent-500)) 60%, rgb(var(--accent-400)) 100%)' }}>
      <div aria-hidden className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
      <div className="relative flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-widest text-white/70">Today's focus</div>
          {first ? <>
            <div className="mt-1 text-xl font-semibold leading-snug">{first.label}</div>
            <div className="mt-1 text-xs text-white/75">{total === 1 ? 'This is the only thing waiting for you.' : `${total} things are waiting for you. This one first.`}</div>
          </> : <>
            <div className="mt-1 text-xl font-semibold leading-snug">Nothing needs your attention right now</div>
            <div className="mt-1 text-xs text-white/75">New applications, loans and documents to check will show here.</div>
          </>}
        </div>
        {first && <Link to={first.path} className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink no-underline shadow-sm transition-transform hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0">
          Open it
        </Link>}
      </div>
    </div>
  )
}

function MetricCard({ label, value, count, format, delta, deltaColor = 'text-mint-600' }: { label: string; value: string; count?: number; format?: (n: number) => string; delta?: string; deltaColor?: string }) {
  const rolled = useCountUp(count ?? 0)
  const display = count != null && format ? format(rolled) : value
  return (
    <div className="glass-card bg-white border border-[#e5ede9] rounded-[10px] p-[14px_16px]">
      <div className="text-[10px] text-ink-muted mb-1.5 font-medium uppercase tracking-widest">{label}</div>
      <div className="text-[22px] font-semibold text-ink leading-none mb-1 tabular-nums" aria-label={value}>
        <span aria-hidden="true">{display}</span>
      </div>
      {delta && <div className={`text-[11px] ${deltaColor}`}>{delta}</div>}
    </div>
  )
}

export function Dashboard() {
  const terms=useTerms()
  const savings=useFeature('SAVINGS').enabled
  const { adminPermissions: permissions } = useCapabilities()
  const card = (code:string) => canSeeCard(permissions, code)
  const { data, isLoading, error } = useSaccoAdminDashboard()
  const { data: disbursements, isError: payoutError } = useDisbursementsDashboard()
  const { data: contributions, isError: contributionError } = useContributionsDashboard()
  const { data: liquidity } = useLiquidityStatus()
  const { data: npl } = useNPLDashboard()
  const { data: sacco } = useSacco()
  const { data: kycQueue } = useKycQueue()
  const { user } = useAuthStore()
  const pendingKyc = kycQueue?.length ?? '—'

  if (isLoading) return (
    <div className="p-5">
      <div className="text-sm text-ink-muted">Loading dashboard...</div>
      {[1,2,3,4].map(i => <div key={i} className="h-20 bg-ink-faint rounded-[10px] mb-3" />)}
    </div>
  )

  if (card('MEMBERS') && (error || !data)) return (
    <div className="p-5">
      <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
        <div className="font-semibold mb-1">Failed to load dashboard</div>
        <div className="text-sm text-red-800">{error?.message || 'Unable to fetch dashboard data. Please check your connection.'}</div>
      </div>
    </div>
  )

  const d: Partial<NonNullable<typeof data>> = card('MEMBERS') ? data ?? {} : {}
  const fmt = (n: number) => n >= 1e9 ? `${currencyCode()} ${(n/1e9).toFixed(1)}B` : n >= 1e6 ? `${currencyCode()} ${(n/1e6).toFixed(1)}M` : `${currencyCode()} ${n.toLocaleString()}`

  const plural = (n: number, one: string, many: string) => n + ' ' + (n === 1 ? one : many)
  const pendingActions = [
    { count: d.pending_applications, text: (n: number) => plural(n, 'membership application', 'membership applications') + ' to review', tone: 'bg-amber-50 border-l-amber-500 text-amber-700', path: '/applications' },
    { count: d.pending_loan_approvals, text: (n: number) => plural(n, 'loan', 'loans') + ' in the application process', tone: 'bg-amber-50 border-l-amber-500 text-amber-700', path: '/loans' },
    { count: d.members_in_arrears, text: (n: number) => plural(n, 'defaulted loan', 'defaulted loans'), tone: 'bg-red-50 border-l-red-500 text-red-700', path: '/collections' },
    { count: typeof pendingKyc === 'number' ? pendingKyc : undefined, text: (n: number) => plural(n, 'KYC document', 'KYC documents') + ' to verify', tone: 'bg-blue-50 border-l-blue-500 text-blue-700', path: '/kyc' },
  ].filter(a => typeof a.count === 'number' && a.count > 0 && canOpen(a.path, permissions))

  return (
    <div className="dash-glass p-5">
      {/* Top bar */}
      <div className="flex justify-between items-center mb-5">
        <div>
          {user?.first_name && <div className="text-xs font-medium text-mint-700 mb-0.5">{greeting(new Date().getHours())}, {user.first_name}</div>}
          <div className="text-lg font-semibold text-ink flex items-center gap-1.5">
            {sacco?.name || 'Dashboard'}
            <InfoTip text="Your home base — a quick read on how this SACCO is doing today: members, savings, loans and what needs your attention." label="About the Dashboard" />
          </div>
          <div className="text-xs text-ink-muted">Live SACCO Admin Data · {new Date().toLocaleDateString('en-KE', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
        </div>
        <div className="flex gap-2">
          <div className="flex items-center gap-1.5 text-xs text-mint-600 bg-mint-50 px-2.5 py-1 rounded-md">
            <div className="live-dot w-1.5 h-1.5 rounded-full bg-mint-600" />
            Live
          </div>
        </div>
      </div>

      {card('APPROVALS') && <FocusCard total={pendingActions.length}
        first={pendingActions[0] && { path: pendingActions[0].path, label: pendingActions[0].text(pendingActions[0].count as number) }} />}
      {availableApis.agents && <Leadership />}
      {!card('MEMBERS') && <p className="mb-4 text-sm text-ink-muted">Your role has limited dashboard access. Open an available service from the menu.</p>}
      {/* Primary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        {card('MEMBERS') && d.total_members != null && <MetricCard label={'Total ' + terms.members} value={d.total_members.toLocaleString()} count={d.total_members} format={n => Math.round(n).toLocaleString()} />}
        {savings && card('SAVINGS') && d.total_savings_kes != null && <MetricCard label="Total savings" value={fmt(d.total_savings_kes)} count={d.total_savings_kes} format={n => fmt(Math.round(n))} />}
        {card('LOANS') && d.active_loans_count != null && d.active_loans_kes != null && <MetricCard label="Active loans" value={d.active_loans_count.toLocaleString()} count={d.active_loans_count} format={n => Math.round(n).toLocaleString()} delta={`${fmt(d.active_loans_kes)} outstanding`} deltaColor="text-amber-600" />}
        {card('ARREARS') && d.default_rate_pct != null && <MetricCard label="Default rate" value={`${d.default_rate_pct}%`} deltaColor="text-red-700" />}
      </div>

      <SectorToday />
      <AddOnPreviews />

      {/* Liquidity & NPL Analytics Widgets */}
      <div className="grid md:grid-cols-2 gap-4 mb-5">
        {/* Liquidity Status Card */}
        {card('LIQUIDITY') && <div className="glass-card bg-white border border-[#e5ede9] rounded-[10px] p-4">
          <div className="flex justify-between items-center mb-3">
            <div className="font-semibold text-sm text-ink">Liquidity Status & Reserves</div>
            {liquidity && (
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                liquidity.at_risk ? 'bg-amber-50 text-amber-700' : 'bg-mint-50 text-mint-700'
              }`}>
                {liquidity.at_risk ? 'AT RISK' : 'HEALTHY'}
              </span>
            )}
          </div>
          <div className="flex items-center gap-4">
          {liquidity && <RingGauge percent={Number(liquidity.utilisation_pct)} label="Reserve utilisation"
            tone={liquidity.at_risk ? 'warn' : 'good'} />}
          <div className="space-y-2 flex-1 min-w-0">
            <div className="flex justify-between py-1 border-b border-surface-3">
              <span className="text-xs text-ink-muted">Available Reserves</span>
              <span className="text-xs font-semibold text-ink">{liquidity ? fmt(liquidity.available_reserves) : '—'}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-surface-3">
              <span className="text-xs text-ink-muted">Pending Disbursements</span>
              <span className="text-xs font-semibold text-ink-muted">{liquidity ? fmt(liquidity.pending_disbursements) : '—'}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-xs text-ink-muted">Reserve Utilisation</span>
              <span className="text-xs font-bold text-mint-700">
                {liquidity ? `${liquidity.utilisation_pct}%` : '—'}
              </span>
            </div>
          </div>
          </div>
        </div>}

        {/* NPL Non-Performing Loans Classification */}
        {card('ARREARS') && permissions?.includes('NPL_DASHBOARD_VIEW') && <div className="glass-card bg-white border border-[#e5ede9] rounded-[10px] p-4">
          <div className="flex justify-between items-center mb-3">
            <div className="font-semibold text-sm text-ink">Non-Performing Loans (NPL)</div>
            <span className="text-xs font-bold text-red-700">
              NPL Ratio: {npl ? `${npl.npl_ratio_pct.toFixed(2)}%` : '—'}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="bg-amber-50 p-2 rounded-lg">
              <div className="text-[10px] text-amber-800 font-medium uppercase">Watch</div>
              <div className="text-sm font-bold text-amber-900">{npl?.watch.loan_count ?? '—'}</div>
            </div>
            <div className="bg-orange-50 p-2 rounded-lg">
              <div className="text-[10px] text-orange-800 font-medium uppercase">Substandard</div>
              <div className="text-sm font-bold text-orange-900">{npl?.substandard.loan_count ?? '—'}</div>
            </div>
            <div className="bg-red-50 p-2 rounded-lg">
              <div className="text-[10px] text-red-800 font-medium uppercase">Doubtful</div>
              <div className="text-sm font-bold text-red-900">{npl?.doubtful.loan_count ?? '—'}</div>
            </div>
            <div className="bg-red-100 p-2 rounded-lg">
              <div className="text-[10px] text-red-900 font-medium uppercase">Loss</div>
              <div className="text-sm font-bold text-red-950">{npl?.loss.loan_count ?? '—'}</div>
            </div>
          </div>
        </div>}
      </div>

      {/* Disbursements & Contributions */}
      <div className="grid md:grid-cols-2 gap-4 mb-5">
        {card('FINANCIALS') && card('LOANS') && <div className="glass-card bg-white border border-[#e5ede9] rounded-[10px] p-4">
          <div className="font-semibold text-sm text-ink mb-3">Disbursements</div>
          {disbursements ? (
            <div className="space-y-2">
              <div className="flex justify-between py-1 border-b border-surface-3">
                <span className="text-xs text-ink-muted">Disbursed today</span>
                <span className="text-xs font-semibold text-ink">{disbursements.disbursed_today.count} · {fmt(disbursements.disbursed_today.total_amount)}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-surface-3">
                <span className="text-xs text-ink-muted">Pending disbursement</span>
                <span className="text-xs font-semibold text-amber-700">{disbursements.pending_disbursement.count} · {fmt(disbursements.pending_disbursement.total_amount)}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-xs text-ink-muted">Total disbursements</span>
                <span className="text-xs font-semibold text-ink">{disbursements.total_disbursements.count} · {fmt(disbursements.total_disbursements.total_amount)}</span>
              </div>
            </div>
          ) : (
            <div className="text-xs text-ink-muted">{payoutError ? 'Disbursements unavailable' : 'Loading disbursements…'}</div>
          )}
        </div>}
        {savings && card('FINANCIALS') && card('SAVINGS') && <div className="glass-card bg-white border border-[#e5ede9] rounded-[10px] p-4">
          <div className="font-semibold text-sm text-ink mb-3">Contributions</div>
          {contributions ? (
            <div className="flex items-start gap-4">
            <RingGauge percent={contributions.contribution_rate_pct} label="Contribution rate"
              tone={rateTone(contributions.contribution_rate_pct)} display={`${contributions.contribution_rate_pct.toFixed(0)}%`} />
            <div className="space-y-2 flex-1 min-w-0">
              <div className="flex justify-between py-1 border-b border-surface-3">
                <span className="text-xs text-ink-muted">Received today</span>
                <span className="text-xs font-semibold text-ink">{contributions.received_today.count} · {fmt(contributions.received_today.total_amount)}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-surface-3">
                <span className="text-xs text-ink-muted">Expected this month</span>
                <span className="text-xs font-semibold text-ink-muted">{fmt(contributions.expected_this_month.total_amount)}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-surface-3">
                <span className="text-xs text-ink-muted">Received so far</span>
                <span className="text-xs font-semibold text-mint-700">{fmt(contributions.received_so_far_this_month.total_amount)}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-xs text-ink-muted">Contribution rate</span>
                <span className={`text-xs font-semibold ${contributions.contribution_rate_pct >= 80 ? 'text-mint-700' : contributions.contribution_rate_pct >= 50 ? 'text-amber-700' : 'text-red-700'}`}>
                  {contributions.contribution_rate_pct.toFixed(1)}%
                </span>
              </div>
              {Number(contributions.expected_this_month.total_amount) > 0 && <ProgressBar
                percent={100 * Number(contributions.received_so_far_this_month.total_amount) / Number(contributions.expected_this_month.total_amount)}
                label="Received so far against expected this month" tone={rateTone(contributions.contribution_rate_pct)} />}
            </div>
            </div>
          ) : (
            <div className="text-xs text-ink-muted">{contributionError ? 'Contributions unavailable' : 'Loading contributions…'}</div>
          )}
        </div>}
      </div>

      {card('APPROVALS') && (
      <div className="grid md:grid-cols-2 gap-4">
        <Decisions />
        <div className="glass-card bg-white border border-[#e5ede9] rounded-[10px] p-4">
          <div className="font-semibold text-sm text-ink mb-3">Pending actions</div>
          {pendingActions.length === 0 && <p className="text-xs text-ink-muted">Nothing needs your attention.</p>}
          {pendingActions.map(a => (
            <Link key={a.path} to={a.path} className={`${a.tone} block rounded-lg px-3 py-2 mb-2 text-sm border-l-4 hover:brightness-95`}>
              {a.text(a.count as number)}
            </Link>
          ))}
        </div>
      </div>)}
    </div>
  )
}