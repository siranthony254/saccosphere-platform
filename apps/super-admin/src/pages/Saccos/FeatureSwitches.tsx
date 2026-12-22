import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { switchboard } from '@saccosphere/api-client'
import { useAllSaccos } from '../../hooks/usePlatformData'

const field='p-2 border rounded text-sm'
export function FeatureSwitches(){
  const list=useQuery({queryKey:['feature-switches'],queryFn:switchboard.list,retry:false})
  const tenants=useAllSaccos()
  const cache=useQueryClient()
  const update=useMutation({mutationFn:switchboard.update,onSuccess:async()=>{
    await Promise.all(['feature-switches','tenant-features','capabilities'].map(key=>cache.invalidateQueries({queryKey:[key]})))
  }})
  return <section className="p-5 space-y-3 text-sm">
    <h1 className="font-bold text-xl">Platform feature switches</h1>
    <p>Changes affect all organisations. Pilot access is limited to the SACCOs selected below.</p>
    {list.isLoading && <p>Loading switches…</p>}
    {(list.error || tenants.error || update.error) && <p role="alert">{(list.error??tenants.error??update.error)?.message}</p>}
    {update.data && <p role="status">{update.data.label} · {update.data.state}</p>}
    {list.data?.map(row=><details key={row.code+row.updated_at} className="border p-4 rounded-xl bg-white">
      <summary className="cursor-pointer">{row.label} · {row.state}</summary>
      <form className="grid gap-3 mt-3" onSubmit={e=>{
        e.preventDefault()
        const data=new FormData(e.currentTarget)
        const state=String(data.get('state'))
        const pilots=state==='PILOT'?data.getAll('pilot').map(String):[]
        if(confirm('Set '+row.label+' to '+state+' across the platform?')) update.mutate({
          code:row.code,state,pilot_sacco_ids:pilots,note:String(data.get('note')??'')
        })
      }}>
        <select className={field} name="state" aria-label="Switch state" defaultValue={row.state}>
          <option value="ON">On for everyone</option><option value="OFF">Off for everyone</option><option value="PILOT">Pilot only</option>
        </select>
        <fieldset className="max-h-48 overflow-auto">
          <legend>Pilot SACCOs</legend>
          {tenants.data?.results.map(s=><label key={s.id} className="block">
            <input type="checkbox" name="pilot" value={s.id} defaultChecked={row.pilot_sacco_ids.includes(s.id)}/> {s.name}
          </label>)}
        </fieldset>
        <input name="note" className={field} placeholder="Change note" defaultValue={row.note}/>
        <button disabled={update.isPending || !tenants.data || row.pilot_sacco_ids.some(id=>!tenants.data?.results.some(t=>t.id===id))}
          className="justify-self-start rounded p-2 bg-violet-700 text-white disabled:opacity-50">Save platform switch</button>
      </form>
    </details>)}
  </section>
}

export function TenantFeatures({id}:{id:string}){
  const list=useQuery({queryKey:['tenant-features',id],queryFn:()=>switchboard.tenant(id),retry:false})
  const catalog=useQuery({queryKey:['feature-catalogue'],queryFn:switchboard.catalog,retry:false})
  const save=useMutation({mutationFn:switchboard.setting,onSuccess:()=>list.refetch()})
  if(list.error || catalog.error)return <p role="alert">Feature settings unavailable.</p>
  if(!list.data || !catalog.data)return null
  return <details className="rounded-lg bg-white border my-4 p-4 text-sm">
    <summary>Feature settings · {list.data.licence_category}</summary>
    {save.error && <p role="alert">{save.error.message}</p>}
    {save.data && <p role="status">{save.data.code} setting saved.</p>}
    {catalog.data.map(feature=>{
      const state=list.data.features[feature.code]
      const local=list.data.settings.find(s=>s.code===feature.code)
      if(!state)return null
      return <form key={feature.code+list.data.features_version} className="flex gap-3 items-center py-2 border-t"
        onSubmit={e=>{
          e.preventDefault()
          const form=new FormData(e.currentTarget)
          save.mutate({id,code:feature.code,enabled:form.has('enabled'),reason:String(form.get('reason')??'')})
        }}>
        <span className="flex-1">{feature.label} · {state.enabled?'Enabled':state.reason}</span>
        {feature.sacco_can_switch_off && <>
          <label><input type="checkbox" name="enabled" defaultChecked={local?.enabled??true}/> Allow locally</label>
          <input name="reason" placeholder="Reason" className={field} defaultValue={local?.reason}/>
          <button disabled={save.isPending} className={field}>Save</button>
        </>}
      </form>
    })}
  </details>
}
