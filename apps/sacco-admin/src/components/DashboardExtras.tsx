import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { api, coffee, dairy, intelligence } from '@saccosphere/api-client'
import { availableApis } from '@saccosphere/schemas'
import { canOpen } from '../hooks/access'
import { useCapabilities } from '../hooks/useCapabilities'
import { useAuthStore } from '../store/useAuthStore'
import { currencyCode } from '@saccosphere/config'

const box = 'glass-card bg-white border border-[#e5ede9] rounded-[10px] p-4'
const kes = (v: string | number | null | undefined) => currencyCode() + ' ' + Number(v ?? 0).toLocaleString('en-KE', { maximumFractionDigits: 0 })
const amount = (v: string) => Number(v).toLocaleString('en-KE', { maximumFractionDigits: 1 })

function age(iso: string | null) {
  if (!iso) return ''
  const hours = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 3600000))
  return hours < 1 ? 'just now' : hours < 24 ? hours + ' h ago' : Math.round(hours / 24) + ' d ago'
}

/** Requests waiting for a second admin: the ones this person can decide first, then the ones they asked for. */
export function Decisions() {
  const { adminPermissions } = useCapabilities()
  const me = useAuthStore(s => s.user?.id)
  const allowed = canOpen('/approvals', adminPermissions)
  const pending = useQuery({ queryKey: ['approvals-pending'], queryFn: () => api.approvals.getPending(), enabled: allowed, staleTime: 10_000, refetchInterval: 30_000 })
  if (!allowed) return null
  const rows = pending.data ?? []
  const mine = (r: (typeof rows)[number]) => !!me && String(r.requested_by) === String(me)
  const decided = (r: (typeof rows)[number]) => r.decisions.some((d: { user: string | null }) => !!me && String(d.user) === String(me))
  const forMe = rows.filter(r => !mine(r) && !decided(r))
  const asked = rows.filter(mine)
  return <div className={box}>
    <div className="mb-3 flex items-center justify-between">
      <div className="text-sm font-semibold text-ink">Waiting for a second admin</div>
      <Link to="/approvals" className="text-xs text-violet-700 underline">Open approvals</Link>
    </div>
    {pending.isError && <p className="text-xs text-red-700">Could not load approvals.</p>}
    {pending.data && rows.length === 0 && <p className="text-xs text-ink-muted">Nothing is waiting.</p>}
    {forMe.length > 0 && <p className="mb-2 text-xs font-medium text-amber-800">{forMe.length} waiting for your decision</p>}
    <ul className="grid gap-1.5">
      {forMe.slice(0, 5).map(r => <li key={r.id}>
        <Link to="/approvals" className="flex justify-between rounded-lg border-l-4 border-l-amber-500 bg-amber-50 px-3 py-2 text-sm text-amber-900 hover:bg-amber-100">
          <span>{r.action_label}{r.amount != null && ' · ' + kes(r.amount)}</span>
          <span className="text-xs text-amber-700">{r.approvals_received}/{r.required_approvals} · {age(r.created_at)}</span>
        </Link>
      </li>)}
    </ul>
    {asked.length > 0 && <p className="mt-2 text-xs text-ink-muted">You asked for {asked.length} {asked.length === 1 ? 'change' : 'changes'} that another admin still has to approve.</p>}
  </div>
}

function DairyCard() {
  const summary = useQuery({ queryKey: ['dairy', 'summary', 'dashboard'], queryFn: () => dairy.summary(), staleTime: 60_000 })
  const s = summary.data
  return <Link to="/agriculture/dairy" className={box + ' block hover:border-violet-300'}>
    <div className="mb-2 text-sm font-semibold text-ink">Dairy today</div>
    {summary.isError && <p className="text-xs text-red-700">Could not load dairy.</p>}
    {s && <div className="grid gap-1 text-xs">
      <div className="flex justify-between"><span className="text-ink-muted">Milk accepted</span><span className="font-semibold">{amount(s.today.accepted_litres)} L · {s.today.farmers} farmers</span></div>
      <div className="flex justify-between"><span className="text-ink-muted">This month</span><span className="font-semibold">{amount(s.month.accepted_litres)} L · {s.month.rejected_percent}% rejected</span></div>
      <div className="flex justify-between"><span className="text-ink-muted">Price</span><span className="font-semibold">{s.price ? kes(s.price.price_per_litre) + ' / L' : 'Not set'}</span></div>
      <div className="flex justify-between"><span className="text-ink-muted">Supplies owed</span><span className="font-semibold">{kes(s.supplies_owed)}</span></div>
      {!s.price && <p className="mt-1 text-red-700">No milk price is set, so milk can't be recorded.</p>}
      {s.pending_price && <p className="mt-1 text-amber-800">A new price is waiting for approval.</p>}
      {s.low_stock.length > 0 && <p className="mt-1 text-amber-800">{s.low_stock.length} {s.low_stock.length === 1 ? 'supply is' : 'supplies are'} running low.</p>}
    </div>}
  </Link>
}

function CoffeeCard() {
  const summary = useQuery({ queryKey: ['coffee', 'summary', 'dashboard'], queryFn: () => coffee.summary(), staleTime: 60_000 })
  const s = summary.data
  return <Link to="/agriculture/coffee" className={box + ' block hover:border-violet-300'}>
    <div className="mb-2 text-sm font-semibold text-ink">Coffee</div>
    {summary.isError && <p className="text-xs text-red-700">Could not load coffee.</p>}
    {s && <div className="grid gap-1 text-xs">
      <div className="flex justify-between"><span className="text-ink-muted">Cherry today</span><span className="font-semibold">{amount(s.today.kg)} kg · {s.today.farmers} farmers</span></div>
      {s.season ? <>
        <div className="flex justify-between"><span className="text-ink-muted">Season {s.season.name}</span><span className="font-semibold">{amount(s.season.kg)} kg · {s.season.status_label}</span></div>
        <div className="flex justify-between"><span className="text-ink-muted">Paid to farmers</span><span className="font-semibold">{kes(s.season.paid_to_farmers)}{s.season.farmer_share_percent && ' · ' + s.season.farmer_share_percent + '% of sales'}</span></div>
      </> : <p className="mt-1 text-red-700">No season is open, so cherry can't be weighed.</p>}
      {s.pending_round && <p className="mt-1 text-amber-800">A pay round is waiting for approval.</p>}
    </div>}
  </Link>
}

/** F-41: what an Intelligence pack the SACCO does not hold would show (counts only). Shown only while it is offered. */
export function AddOnPreviews() {
  const { adminPermissions } = useCapabilities()
  const show = !!availableApis.addOnPreviews && !!adminPermissions?.includes('INTELLIGENCE_VIEW')
  const data = useQuery({ queryKey: ['intelligence', 'previews'], queryFn: intelligence.previews, enabled: show, retry: false })
  const rows = (data.data?.results ?? []).filter(row => row.message)
  if (!show || rows.length === 0) return null
  return <div className="mb-5 grid gap-4 md:grid-cols-2">
    {rows.map(row => <Link key={row.pack} to="/settings/add-ons" className={box + ' block text-sm hover:border-violet-300'}>
      <div className="font-semibold">What {row.label} would show you</div>
      <p className="mt-1 text-ink-muted">{row.message}</p>
      <p className="mt-2 text-xs text-ink-faint">As of {row.as_of}. Turn it on in Settings, Add-ons.</p>
    </Link>)}
  </div>
}

/** Sector work that runs every day, shown only where the module, the API and the person's access all allow it. */
export function SectorToday() {
  const { adminPermissions, isModuleEnabled } = useCapabilities()
  const showDairy = availableApis.dairy && isModuleEnabled('agriculture.dairy') && canOpen('/agriculture/dairy', adminPermissions)
  const showCoffee = availableApis.coffee && isModuleEnabled('agriculture.coffee') && canOpen('/agriculture/coffee', adminPermissions)
  if (!showDairy && !showCoffee) return null
  return <div className="mb-5 grid gap-4 md:grid-cols-2">
    {showDairy && <DairyCard />}
    {showCoffee && <CoffeeCard />}
  </div>
}
