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
    <OrganisationTypes rows={list.data?.filter(row=>row.kind==='organisation_type') ?? []} busy={update.isPending}
      save={(code,state,note)=>update.mutate({code,state,pilot_sacco_ids:[],note})}/>
    <h2 className="pt-2 font-semibold">Features</h2>
    {list.data?.filter(row=>row.kind!=='organisation_type').map(row=><details key={row.code+row.updated_at} className="border p-4 rounded-xl bg-white">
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

/** Organisation types other than SACCO start off. Turning one on lets a SACCO
 *  be changed to it (each change still needs a second super admin); the
 *  apps then use that type's words, features and dashboards on their own. */
function OrganisationTypes({rows,busy,save}:{rows:{code:string;label:string;state:string;note:string}[];busy:boolean
  save:(code:string,state:string,note:string)=>void}){
  if(!rows.length)return null
  return <div className="rounded-xl border bg-white p-4">
    <h2 className="font-semibold">Organisation types</h2>
    <p className="mt-1 text-ink-soft">SACCOs are always open. Turn a type on when you are ready to host it; switching it off
      stops new changes to that type and leaves existing ones as they are.</p>
    <ul className="mt-3 divide-y">
      {rows.map(row=><li key={row.code} className="flex flex-wrap items-center gap-3 py-2">
        <span className="flex-1">{row.label.replace('Organisation type: ','')}</span>
        <span className={row.state==='ON'?'font-semibold text-green-700':'text-ink-soft'}>{row.state==='ON'?'On':'Off'}</span>
        <button type="button" disabled={busy} className="rounded border px-3 py-1 disabled:opacity-50"
          onClick={()=>{
            const next=row.state==='ON'?'OFF':'ON'
            const note=prompt((next==='ON'?'Turn on ':'Turn off ')+row.label.replace('Organisation type: ','')+'? Say why (kept in the audit log).')
            if(note!==null)save(row.code,next,note)
          }}>{row.state==='ON'?'Turn off':'Turn on'}</button>
      </li>)}
    </ul>
  </div>
}
