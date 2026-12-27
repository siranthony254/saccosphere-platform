import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { agents, type Agent } from '@saccosphere/api-client'
import { useCapabilities } from '../hooks/useCapabilities'
import { Switch } from '@saccosphere/ui'

const box='border bg-white rounded-xl p-4 space-y-3'
const input='border rounded p-2 bg-white'
const button='rounded bg-emerald-800 text-white px-3 py-2 disabled:opacity-50'
type Task=()=>Promise<{approval_request_id?:string}|undefined>
const value=(form:FormData,key:string)=>String(form.get(key)??'').trim()

export function Agents(){
  const {data,hasAdminPermission:can}=useCapabilities()
  const manage=can('AGENT_MANAGE')
  const review=can('AGENT_REVIEW')
  const [tab,show]=useState('Agents')
  const cache=useQueryClient()
  const list=useQuery({queryKey:['agents','list'],queryFn:agents.list,retry:false})
  const catalog=useQuery({queryKey:['agents','catalog'],queryFn:agents.catalog,retry:false})
  const change=useMutation({mutationFn:(task:Task)=>task(),onSuccess:()=>cache.invalidateQueries({queryKey:['agents']})})
  const scope=data?.branch_scope
  const target=scope?.branches ?? []
  return <section className="space-y-4 p-5 text-sm">
    <h1 className="text-xl font-bold">Agents</h1>
    <nav className="flex gap-2 flex-wrap">{['Agents',...(review?['Inbox']:[]),'Activity',...(manage?['Messages']:[])].map(t=>
      <button className={tab===t?button:input} key={t} onClick={()=>{show(t);change.reset()}} disabled={change.isPending}>{t}</button>)}</nav>
    {change.error && <p role="alert" className="text-red-700">{change.error.message}</p>}
    {change.isSuccess && <p role="status">{change.data?.approval_request_id?'Waiting for a second approver':'Request submitted'}</p>}
    <fieldset className="space-y-3" disabled={change.isPending}>
      {tab==='Agents' && <>
        {list.error && <p role="alert">{list.error.message}</p>}
        {manage && <div className="flex gap-3">{[true,false].map(stop=>
          <button className={input} key={String(stop)} onClick={()=>{if(confirm((stop?'Pause':'Resume')+' all agents for this SACCO?')) change.mutate(()=>agents.pauseAll(stop))}}>{stop?'Pause all':'Resume all'}</button>)}</div>}
        {list.data?.map(a=>{
          const kind=catalog.data?.find(k=>k.code===a.code)
          return <div className={box} key={a.id}>
            <h2 className="font-bold">{a.name} · {a.status}</h2>
            <p>{a.staff_account_name} · KES {a.spent_this_month} of {a.monthly_cap} · {a.waiting_proposals} waiting</p>
            {manage && <button className={input} disabled={a.status!=='ACTIVE' && a.status!=='PAUSED'} onClick={()=>change.mutate(()=>agents.pause(a.id,a.status==='ACTIVE'))}>{a.status==='ACTIVE'?'Pause':'Resume'}</button>}
            {manage && kind && <form className="flex flex-wrap gap-2" onSubmit={e=>{
              e.preventDefault()
              const form=new FormData(e.currentTarget)
              const autonomy=Object.fromEntries(Object.keys(a.autonomy).map(key=>[key,Number(form.get(key))]))
              change.mutate(()=>agents.update(a.id,{autonomy,monthly_cap:value(form,'cap'),working_hours:hours(form)}))
            }}>
              {Object.entries(a.autonomy).map(([action,level])=>{
                const max=typeof kind.max_autonomy==='number'?kind.max_autonomy:kind.max_autonomy[action]
                return <label key={action}>{action} <select name={action} defaultValue={level} className={input}>
                  {[1,2,3,4].filter(n=>n<=max).map(n=><option key={n}>{n}</option>)}
                </select></label>
              })}
              <Schedule agent={a}/><button className={button}>Save settings</button>
              <p>Level 4 requires a second approver.</p>
            </form>}
          </div>
        })}
        {catalog.error && <p role="alert">Catalogue unavailable. {catalog.error.message}</p>}
        {manage && catalog.data?.map(k=><form key={k.code} className={box} onSubmit={e=>{
          e.preventDefault()
          const form=new FormData(e.currentTarget)
          const location=value(form,'scope')
          if(!location)return
          change.mutate(()=>agents.create(k.code,location==='SACCO'?{kind:'SACCO',branch_ids:[]}:{kind:'BRANCHES',branch_ids:[location]},hours(form),value(form,'cap')))
        }}>
          <strong>{k.name}</strong><p>{k.description}</p>
          <p>Actions start at level 2 · {k.actions.join(', ')}</p>
          <div className="flex gap-2 flex-wrap">
            <select name="scope" aria-label="Agent scope" required className={input}>
              <option value="">Select scope</option>
              {scope?.can_view_all && <option value="SACCO">Whole SACCO</option>}
              {target.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <Schedule/><button className={button}>Add agent</button>
          </div>
        </form>)}
      </>}
      {tab==='Inbox' && review && <Inbox submit={change.mutate} list={list.data??[]}/>}
      {tab==='Activity' && <Activity list={list.data??[]}/>}
      {tab==='Messages' && manage && <Messages submit={change.mutate}/>}
    </fieldset>
  </section>
}

function hours(form:FormData){
  return {start:value(form,'start'),end:value(form,'end'),weekdays_only:form.has('weekdays')}
}
function Schedule({agent}:{agent?:Agent}){
  return <>
    <label>From <input required type="time" name="start" defaultValue={agent?.working_hours.start} className={input}/></label>
    <label>Until <input required type="time" name="end" defaultValue={agent?.working_hours.end} className={input}/></label>
    <label><Switch name="weekdays" defaultChecked={agent?.working_hours.weekdays_only}/> Weekdays only</label>
    <label>Monthly cap (KES) <input name="cap" required pattern="[0-9]+[.][0-9]{2}" placeholder="3000.00" defaultValue={agent?.monthly_cap} className={input}/></label>
  </>
}
function Inbox({submit,list}:{submit:(task:Task)=>void;list:Agent[]}){
  const [agent,choose]=useState('')
  const [cursor,page]=useState<string>()
  const inbox=useQuery({queryKey:['agents','inbox',agent,cursor],queryFn:()=>agents.proposals('WAITING',agent||undefined,cursor)})
  return <>
    <select className={input} value={agent} onChange={e=>{choose(e.target.value);page(undefined)}}>
      <option value="">All agents</option>{list.map(a=><option value={a.id} key={a.id}>{a.name}</option>)}
    </select>
    {inbox.error && <p role="alert">{inbox.error.message}</p>}
    {inbox.data?.results.length===0 && <p>No proposals waiting.</p>}
    {inbox.data?.results.map(p=><form key={p.id} className={box} onSubmit={e=>{
      e.preventDefault()
      const form=new FormData(e.currentTarget)
      const action=(e.nativeEvent as SubmitEvent).submitter?.getAttribute('value')
      if(action==='reject')submit(()=>agents.reject(p.id,value(form,'reason')))
      if(action==='approve' && Date.parse(p.expires_at)>Date.now() && confirm('Approve this proposal?')){
        const content=value(form,'content')
        if(content)submit(()=>agents.approve(p.id,content===p.content?undefined:content))
      }
      if(action==='feedback')submit(()=>agents.feedback(p.id,Number(form.get('rating')),value(form,'note')))
    }}>
      <strong>{p.agent.name} · {p.action} · {p.subject.label}</strong>
      <p>{p.branch?.name} · {p.reason} · Expires {p.expires_at}</p>
      <textarea className={input+' w-full'} aria-label="Proposed content" name="content" defaultValue={p.content}/>
      <div className="flex flex-wrap gap-2">
        <button className={button} disabled={p.status!=='WAITING'||Date.parse(p.expires_at)<=Date.now()} value="approve">Approve</button>
        <input className={input} name="reason" placeholder="Rejection reason"/><button className={input} value="reject">Reject</button>
        <select name="rating" aria-label="Rating">{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select>
        <input className={input} name="note" placeholder="Feedback note"/><button className={input} value="feedback">Rate</button>
      </div>
    </form>)}
    {cursor && <button onClick={()=>page(undefined)}>First page</button>}
    {inbox.data?.next_cursor && <button className={input} onClick={()=>page(inbox.data?.next_cursor??undefined)}>Next page</button>}
  </>
}
function Activity({list}:{list:Agent[]}){
  const [filters,set]=useState<Record<string,string>>({})
  const [run,open]=useState('')
  const log=useQuery({queryKey:['agents','activity',filters],queryFn:()=>agents.activity(filters)})
  const detail=useQuery({queryKey:['agents','run',run],queryFn:()=>agents.run(run),enabled:!!run})
  return <>
    <form className="flex gap-3 flex-wrap" onSubmit={e=>{
      e.preventDefault()
      const form=new FormData(e.currentTarget)
      set(Object.fromEntries(['agent','member','from','to'].filter(k=>form.get(k)).map(k=>[k,value(form,k)])))
      open('')
    }}>
      <select className={input} name="agent"><option value="">All agents</option>{list.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select>
      <input className={input} name="member" placeholder="Member ID"/>
      <label>From <input type="date" name="from"/></label><label>To <input type="date" name="to"/></label>
      <button className={button}>Filter</button>
    </form>
    {(log.error||detail.error) && <p role="alert">{(log.error??detail.error)?.message}</p>}
    {log.data?.results.map(r=><p key={r.id}>{r.created_at} · {r.action} · {r.reason} {r.run_id && <button className={input} onClick={()=>open(r.run_id!)}>View run</button>}</p>)}
    {log.data?.next_cursor && <button className={input} onClick={()=>set({...filters,cursor:log.data!.next_cursor!})}>Next page</button>}
    {detail.data && <dl className={box}>{['trigger','started_at','ended_at','records_read','cost','outcome'].map(k=><div key={k}><dt>{k}</dt><dd>{String(detail.data[k]??'—')}</dd></div>)}</dl>}
  </>
}
function Messages({submit}:{submit:(task:Task)=>void}){
  const messages=useQuery({queryKey:['agents','messages'],queryFn:agents.messages})
  if(messages.error)return <p role="alert">{messages.error.message}</p>
  return <>{[undefined,...(messages.data??[])].map(m=><form key={m?.id??'new'} className={box} onSubmit={e=>{
    e.preventDefault()
    const form=new FormData(e.currentTarget)
    const body={code:value(form,'code'),name:value(form,'name'),sample_en:value(form,'en'),sample_sw:value(form,'sw'),approved:false}
    submit(()=>m?agents.editMessage(m.id,body):agents.addMessage(body))
  }}>
    <strong>{m?.approved?'Approved':m?'Draft':'New message'}</strong>
    <input className={input} required name="code" placeholder="Code" defaultValue={m?.code}/>
    <input className={input} required name="name" placeholder="Name" defaultValue={m?.name}/>
    <textarea required className={input+' w-full'} name="en" placeholder="English" defaultValue={m?.sample_en}/>
    <textarea required className={input+' w-full'} name="sw" placeholder="Kiswahili" defaultValue={m?.sample_sw}/>
    <button className={input}>Save draft</button>
    {m&&!m.approved&&<button type="button" className={button} onClick={()=>submit(()=>agents.editMessage(m.id,{approved:true}))}>Request approval of saved draft</button>}
  </form>)}</>
}
