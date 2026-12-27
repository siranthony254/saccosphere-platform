import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { leadership, agents, nairobiToday } from '@saccosphere/api-client'
import { useCapabilities } from '../hooks/useCapabilities'
import { currencyCode } from '@saccosphere/config'

// Money labels are getters so they read the SACCO's currency at render time.
const columns = {
  branch:'Branch',members:'Members',members_change:'Change',get savings(){return `Savings (${currencyCode()})`},get loans_out(){return `Loans out (${currencyCode()})`},
  arrears_30_pct:'30-day arrears %',npl_pct:'NPL %',new_loans_count:'New loans',get new_loans_value(){return `Value (${currencyCode()})`},
  get collected(){return `Collected (${currencyCode()})`},get due(){return `Due (${currencyCode()})`},waiting_decisions:'Decisions',open_help_requests:'Help requests',flagged:'Flagged'
}
type Column=keyof typeof columns
function Comparison(){
  const [month,choose]=useState(nairobiToday().slice(0,7))
  const [sort,set]=useState<Column>('branch')
  const [desc,reverse]=useState(false)
  const query=useQuery({queryKey:['branch-comparison',month],queryFn:()=>leadership.compare(month),enabled:!!month})
  const rows=[...(query.data??[])].sort((a,b)=>{
    const order=sort==='branch'?a.branch.name.localeCompare(b.branch.name):Number(a[sort])-Number(b[sort])
    return desc?-order:order
  })
  return <section className="glass-card glass-solid rounded-xl bg-white p-4 overflow-auto mb-4 border">
    <label className="font-semibold">Branch comparison <input type="month" value={month} onChange={e=>choose(e.target.value)}/></label>
    {query.error && <p role="alert">{query.error.message}</p>}
    <table className="text-xs text-left whitespace-nowrap mt-3">
      <thead><tr>{(Object.keys(columns) as Column[]).map(k=><th key={k} className="p-2">
        <button onClick={()=>{set(k);reverse(sort===k?!desc:false)}}>{columns[k]} {sort===k?(desc?'↓':'↑'):''}</button>
      </th>)}</tr></thead>
      <tbody>{rows.map(row=><tr key={row.branch.id} className={row.flagged?'bg-amber-50 text-amber-900':'border-t'}>
        {(Object.keys(columns) as Column[]).map(k=><td key={k} className="p-2">
          {k==='branch'?row.branch.name:k==='flagged'?(row.flagged?'Review':'—'):String(row[k])}
        </td>)}
      </tr>)}</tbody>
    </table>
    {query.isSuccess && !rows.length && <p>No snapshots for this month.</p>}
  </section>
}
function Brief(){
  const [day,choose]=useState(nairobiToday())
  const today=day===nairobiToday()
  const query=useQuery({queryKey:['agents','brief',day],queryFn:async()=>today?leadership.today():(await leadership.history(day,day))[0]??null,enabled:!!day})
  const brief=query.data
  return <section className="glass-card bg-white border rounded-xl p-4 mb-4 space-y-2">
    <label className="font-bold">Morning brief <input type="date" max={nairobiToday()} value={day} onChange={e=>choose(e.target.value)}/></label>
    {query.error && <p role="alert">{query.error.message}</p>}
    {query.isSuccess && !brief && <p>{today?'Today’s brief is not ready yet.':'No brief for this day.'}</p>}
    {brief && <><p>{brief.scope_label} · {brief.business_date}</p><p>{brief.summary}</p>
      {brief.top_items.map((item,i)=><p key={i}>{/^\/[a-z0-9-]+(?:\/[a-z0-9-]+)*\/?$/i.test(item.link)?
        <Link className="text-emerald-700 underline" to={item.link}>{item.title}</Link>:item.title} · {item.why}</p>)}
    </>}
  </section>
}
export function Leadership(){
  const {data,hasAdminPermission:can}=useCapabilities()
  const view=can('AGENT_VIEW') && can('AGENT_REVIEW')
  const list=useQuery({queryKey:['agents','list'],queryFn:agents.list,enabled:view})
  return <div className="text-sm">
    {can('AGENT_BRIEF_VIEW') && <Brief/>}
    {view && list.data && <Link className="block mb-4 underline" to="/agents">{list.data.reduce((n,a)=>n+a.waiting_proposals,0)} proposals waiting</Link>}
    {can('DASHBOARD_BRANCH_COMPARE_VIEW') && (data?.branch_scope?.branches.length??0)>1 && <Comparison/>}
  </div>
}
