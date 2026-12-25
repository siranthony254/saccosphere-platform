import { useState } from 'react'
import { useIsMutating, useQueryClient, useMutation } from '@tanstack/react-query'
import { setBranchId, getBranchId, lookupMember } from '@saccosphere/api-client'
import { useCapabilities } from '../hooks/useCapabilities'
import { currencyCode } from '@saccosphere/config'

export function ScopeBar() {
  const { data, hasAdminPermission } = useCapabilities()
  const scope = data?.branch_scope
  const cache = useQueryClient()
  const busy = useIsMutating()
  const [query, setQuery] = useState('')
  const lookup = useMutation({ mutationFn: lookupMember })
  if (!scope || !scope.branches.length || (scope.can_view_all && scope.branches.length === 1)) return null
  return <div className="border-b bg-white p-3 text-sm">
    <div className="flex gap-4 flex-wrap items-center">
      {scope.branches.length > 1 && <label>Branch <select className="border rounded p-2" value={getBranchId() ?? ''} disabled={busy>0}
        onChange={async e=>{
          const id=e.target.value
          if(id && !scope.branches.some(b=>b.id===id)) return
          await cache.cancelQueries()
          setBranchId(id || null)
          lookup.reset()
          setQuery('')
          await cache.resetQueries()
        }}>
        <option value="">All permitted branches</option>
        {scope.branches.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}
      </select></label>}
      {hasAdminPermission('MEMBER_LOOKUP_ANY_BRANCH') && <form onSubmit={e=>{e.preventDefault();lookup.mutate(query)}}>
        <input className="border p-2 rounded" placeholder="Member across branches" value={query} onChange={e=>{lookup.reset();setQuery(e.target.value)}} />
        <button disabled={lookup.isPending || !query.trim()} className="ml-2 font-semibold">Search · audited</button>
      </form>}
    </div>
    {lookup.error && <p role="alert">{lookup.error.message}</p>}
    {lookup.data?.length===0 && <p>No members found.</p>}
    {lookup.data?.map(m=><p className="mt-2" key={m.membership_id}>{m.name} · {m.member_number} · {m.home_branch?.name} · {m.status} · Savings {currencyCode()} {m.savings_total} · Loans {currencyCode()} {m.loan_balance}</p>)}
  </div>
}
