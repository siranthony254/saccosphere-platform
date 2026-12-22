import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { gateway, nairobiToday } from '@saccosphere/api-client'

export function AIUsage(){
  const [month,setMonth]=useState(nairobiToday().slice(0,7))
  const usage=useQuery({queryKey:['platform-ai',month],queryFn:()=>gateway.platform(month),retry:false,enabled:!!month})
  return <section className="mb-4 rounded-xl border p-4 text-sm">
    <label className="font-bold">AI usage by SACCO <input className="ml-3" type="month" value={month} onChange={e=>setMonth(e.target.value)}/></label>
    {usage.error && <p>AI usage unavailable for this month.</p>}
    {usage.data?.map(row=><p key={row.sacco_id}>{row.sacco_name} · {row.calls} calls · KES {row.cost} · Failure rate {row.failure_rate}</p>)}
    {usage.data?.length===0 && <p>No usage reported.</p>}
  </section>
}
