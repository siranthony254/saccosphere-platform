import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { transfers } from '@saccosphere/api-client'
import { useCapabilities } from '../hooks/useCapabilities'

export function MoveMember({member,home}:{member:string;home?:string}) {
  const { data,hasAdminPermission }=useCapabilities()
  const choices=data?.branch_scope?.branches ?? []
  const action=useMutation({mutationFn:(form:FormData)=>transfers.submit(member,String(form.get('to')),String(form.get('reason')))})
  if(!hasAdminPermission('BRANCH_MANAGE') || choices.length<2) return null
  return <details className="mb-3 bg-white p-3 rounded text-sm">
    <summary>Move member to another branch</summary>
    {action.data?<p>Waiting for a second approver · {action.data.approval_request_id}</p>:
    <form onSubmit={e=>{e.preventDefault();action.mutate(new FormData(e.currentTarget))}}>
      <select required name="to" aria-label="New branch" className="p-2 border">
        <option value="">Select branch</option>{choices.filter(b=>b.id!==home).map(b=><option key={b.id} value={b.id}>{b.name}</option>)}
      </select>
      <input required name="reason" className="p-2 border" placeholder="Reason for move"/>
      <button disabled={action.isPending} className="p-2 text-emerald-700">Request approval</button>
      {action.error && <p role="alert">{action.error.message}</p>}
    </form>}
  </details>
}
function label(v:string|{name:string}){return typeof v==='string'?v:v.name}
export function TransferList(){
  const cache=useQueryClient()
  const { hasAdminPermission }=useCapabilities()
  const [declining,setDeclining]=useState('')
  const [reason,setReason]=useState('')
  const history=useQuery({queryKey:['branch-transfers'],queryFn:transfers.list})
  const decline=useMutation({mutationFn:()=>transfers.decline(declining,reason),onSuccess:()=>{setDeclining('');setReason('');cache.invalidateQueries({queryKey:['branch-transfers']})}})
  // Staff can turn down a request a member made before anyone approves it.
  const canDecline=(t:{status:string;source?:string})=>t.status==='REQUESTED' && t.source==='MEMBER' && hasAdminPermission('BRANCH_MEMBER_TRANSFER_REQUEST')
  return <section><h2 className="font-semibold">Branch transfers</h2>
    {history.error && <p role="alert">{history.error.message}</p>}
    {decline.error && <p role="alert">{decline.error.message}</p>}
    {history.data?.map(t=><div key={t.id}>
      <p>{label(t.member)} · {label(t.from_branch)} → {label(t.to_branch)} · {t.status} · {t.effective_date ?? 'No effective date yet'}
        {canDecline(t) && declining!==t.id && <button className="ml-2 text-red-700" onClick={()=>{decline.reset();setDeclining(t.id)}}>Turn down</button>}</p>
      {declining===t.id && <form className="flex gap-2" onSubmit={e=>{e.preventDefault();decline.mutate()}}>
        <input required className="p-2 border" placeholder="Reason the member will see" value={reason} onChange={e=>setReason(e.target.value)}/>
        <button disabled={decline.isPending||!reason.trim()} className="p-2 text-red-700">Turn down request</button>
        <button type="button" className="p-2" onClick={()=>setDeclining('')}>Keep it</button>
      </form>}
    </div>)}
    {history.data?.length===0 && <p>No transfers.</p>}
  </section>
}
