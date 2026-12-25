import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { api } from '@saccosphere/api-client'
import { useAuthStore } from '../store/useAuthStore'
import { Card } from './ui/Card'

function age(iso: string | null) {
  if (!iso) return ''
  const hours = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 3600000))
  return hours < 1 ? 'just now' : hours < 24 ? hours + ' h ago' : Math.round(hours / 24) + ' d ago'
}

/** Platform changes waiting for a second super admin (country rules, commercial terms, ...). */
export function PlatformDecisions() {
  const me = useAuthStore(s => s.user?.id)
  const pending = useQuery({ queryKey: ['approvals-pending'], queryFn: () => api.approvals.getPending(), staleTime: 10_000, refetchInterval: 30_000 })
  const rows = pending.data ?? []
  const forMe = rows.filter(r => !(me && String(r.requested_by) === String(me))
    && !r.decisions.some((d: { user: string | null }) => !!me && String(d.user) === String(me)))
  const asked = rows.length - forMe.length
  return <Card title="Waiting for a second super admin" action={<Link to="/approvals" className="text-[11px] font-medium text-violet-500">Open approvals</Link>}>
    {pending.isError && <p className="text-xs text-red-700">Could not load approvals.</p>}
    {pending.data && rows.length === 0 && <p className="text-xs text-ink-muted">Nothing is waiting.</p>}
    <div className="space-y-1.5">
      {forMe.slice(0, 5).map(r => <Link key={r.id} to="/approvals"
        className="flex justify-between rounded-lg border-l-4 border-l-amber-500 bg-amber-50 px-3 py-2 text-xs text-amber-900 hover:bg-amber-100">
        <span>{r.action_label}</span><span className="text-amber-700">{r.approvals_received}/{r.required_approvals} · {age(r.created_at)}</span>
      </Link>)}
    </div>
    {forMe.length > 5 && <p className="mt-2 text-xs text-ink-muted">And {forMe.length - 5} more.</p>}
    {asked > 0 && <p className="mt-2 text-xs text-ink-muted">{asked} you asked for or already decided {asked === 1 ? 'is' : 'are'} still waiting for others.</p>}
  </Card>
}
