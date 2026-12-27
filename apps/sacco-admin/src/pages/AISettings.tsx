import { UsageMeter } from '../components/UsageMeter'
import { Link } from 'react-router-dom'
import { availableApis } from '@saccosphere/schemas'
import { useState } from 'react'
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query'
import { gateway, nairobiToday } from '@saccosphere/api-client'
import { usePermission } from '../hooks/useCapabilities'

export function AISettings() {
  const [month,setMonth]=useState(nairobiToday().slice(0,7))
  const [limit,setLimit]=useState('')
  const cache=useQueryClient()
  const manage=usePermission('AI_SETTINGS_MANAGE')
  const canSeeBilling=usePermission('PLATFORM_INVOICE_VIEW')
  const settings=useQuery({queryKey:['ai-settings'],queryFn:gateway.settings,retry:false})
  const usage=useQuery({queryKey:['ai-usage',month],queryFn:()=>gateway.usage(month),enabled:!!month})
  const save=useMutation({mutationFn:gateway.limit,onSuccess:()=>cache.invalidateQueries({queryKey:['ai-settings']})})
  const info=settings.data
  return <section className="p-6 space-y-4 text-sm">
    <h1 className="text-xl font-bold">AI usage and limits</h1>
    {settings.isLoading && <p>Loading settings…</p>}
    {settings.error && <p role="alert">{settings.error.message}</p>}
    {info && <div className="bg-white rounded-lg p-4 space-y-3">
      <p>This month · KES {info.spent_this_month} of {info.monthly_limit}</p>
      <p role="status">{info.status==='BLOCKED'?'AI limit reached for this month.':info.status==='WARNED'?'Approaching the monthly limit.':'Within budget.'} Warning at {info.warn_at_percent}%.</p>
      {manage && <form onSubmit={e=>{e.preventDefault();save.mutate(limit)}}>
        <label>Monthly limit in KES <input className="border p-2" placeholder="8000.00" value={limit} onChange={e=>{save.reset();setLimit(e.target.value)}} /></label>
        <button className="rounded p-2 bg-emerald-800 text-white disabled:opacity-50" disabled={save.isPending || !/^\d+\.\d{2}$/.test(limit)}>Submit limit</button>
        <p>Increases need a second approver.</p>
        {save.data && <p role="status">{'approval_request_id' in save.data?'Waiting for a second approver':'Limit updated'}</p>}
        {save.error && <p role="alert">{save.error.message}</p>}
      </form>}
    </div>}
    <label>Usage month <input type="month" value={month} onChange={e=>setMonth(e.target.value)}/></label>
    {usage.error && <p role="alert">{usage.error.message}</p>}
    {usage.data && <div className="bg-white rounded-lg p-4">
      {usage.data.by_task.map(t=><p key={t.task}>{t.task} · {t.calls} calls · KES {t.cost}</p>)}
      <strong>Total KES {usage.data.total}</strong>
    </div>}
    {availableApis.usageMeter && canSeeBilling && <UsageMeter month={month} />}
    {availableApis.adminAsk && <p>Questions to the AI assistant are counted here. <Link className="underline" to="/ask">Ask AI</Link></p>}
  </section>
}
