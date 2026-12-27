import { availableApis } from '@saccosphere/schemas'
import { TransferList } from '../components/BranchTransfer'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { branches } from '@saccosphere/api-client'
import type { Branch } from '@saccosphere/schemas'
import { usePermission } from '../hooks/useCapabilities'
import { Switch } from '@saccosphere/ui'

const field = 'border rounded p-2 bg-white'
export function Branches() {
  const canImport = usePermission('BRANCH_IMPORT')
  const manage = usePermission('BRANCH_MANAGE')
  const cache = useQueryClient()
  const list = useQuery({queryKey:['branches'],queryFn:()=>branches.list()})
  const regions = useQuery({queryKey:['regions'],queryFn:branches.regions})
  const [selected, select] = useState<Branch>()
  const [regionId, setRegion] = useState('')
  const region = regions.data?.find(r=>r.id===regionId)
  const [file,setFile]=useState<File>()
  const [verified,setVerified]=useState<File>()
  const [message,notify]=useState('')
  const change = useMutation({
    mutationFn:(action:()=>Promise<unknown>)=>action(),
    onMutate:()=>notify(''),
    onSuccess:async()=>{
      await Promise.all(['branches','regions','capabilities'].map(key=>cache.invalidateQueries({queryKey:[key]})))
      select(undefined)
      setRegion('')
    },
    onError:(e:Error & {code?:string;details?:{counts?:{members:number;open_loans:number};errors?:unknown}})=>{
      const counts=e.details?.counts
      const rows=e.details?.errors
      if(e.code==='BRANCH_NOT_EMPTY' && counts) {
        notify('Move '+counts.members+' members and '+counts.open_loans+' open loans before closing.')
      } else if(e.code==='IMPORT_ROWS_INVALID' && Array.isArray(rows)) {
        setVerified(undefined)
        notify(rows.map(row=>'Row '+row.row+' · '+row.errors.join(', ')).join(' · '))
      } else notify(e.message)
    }
  })
  if(list.isLoading) return <p className="p-5">Loading branches…</p>
  if(list.error || regions.error) return <p className="p-5" role="alert">{(list.error ?? regions.error)?.message}</p>
  return <section className="p-6 space-y-5 text-sm">
    <h1 className="text-xl font-bold">Branches and regions</h1>
    {message && <p role="status" className="p-3 bg-amber-50">{message}</p>}
    <fieldset disabled={change.isPending} className="space-y-4">
      {list.data?.map(b=><div key={b.id} className="flex gap-4 items-center bg-white rounded p-3">
        <strong>{b.code} · {b.name}</strong><span>{b.region?.name} {b.county}</span>
        <span>{b.member_count} members · {b.is_head_office?'Head office':b.status}</span>
        {manage && <button className="ml-auto underline" onClick={()=>select(b)}>Edit</button>}
        {manage && !b.is_head_office && b.status==='OPEN' && <button className="text-red-700" onClick={()=>{
          if(confirm('Close '+b.name+'?')) change.mutate(()=>branches.close(b.id))
        }}>Close</button>}
      </div>)}
      {manage && <>
        <form key={selected?.id ?? 'new'} className="flex flex-wrap gap-2" onSubmit={e=>{
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          const value = (key:string)=>String(data.get(key)??'').trim()
          const body={name:value('name'),code:value('code'),county:value('county'),address:value('address'),phone:value('phone'),
            opened_on:value('opened_on') || null,region_id:value('region') || null}
          change.mutate(()=>selected?branches.edit(selected.id,body):branches.create(body))
        }}>
          {(['name','code','county','address','phone','opened_on'] as const).map(key=><label key={key}>{key.replace('_',' ')}
            <input className={field+' block'} name={key} required={key==='name' || key==='code'} type={key==='opened_on'?'date':'text'} defaultValue={selected?.[key] ?? ''}/></label>)}
          <select className={field} name="region" aria-label="Region" defaultValue={selected?.region?.id}>
            <option value="">No region</option>{regions.data?.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
          <button className="bg-emerald-800 text-white p-2 rounded">{selected?'Save branch':'Add branch'}</button>
          {selected && <button type="button" onClick={()=>select(undefined)}>Cancel</button>}
        </form>
        <h2 className="font-bold">Regions</h2>
        <form key={regionId} className="flex gap-3 flex-wrap" onSubmit={e=>{
          e.preventDefault()
          const data=new FormData(e.currentTarget)
          const name=String(data.get('name'))
          change.mutate(()=>region?branches.editRegion(region.id,name,data.has('active')):branches.addRegion(String(data.get('code')),name))
        }}>
          <select aria-label="Edit region" className={field} value={regionId} onChange={e=>setRegion(e.target.value)}>
            <option value="">New region</option>{regions.data?.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
          <input className={field} required name="code" placeholder="Code" defaultValue={region?.code} readOnly={!!region}/>
          <input className={field} required name="name" placeholder="Name" defaultValue={region?.name}/>
          {region && <label><Switch name="active" defaultChecked={region.is_active??true}/> Active</label>}
          <button className={field}>Save region</button>
        </form>
      </>}
      {canImport && <>
        <h2 className="font-bold">Import branches</h2>
        <p>CSV columns · name,code,region_code,county,phone</p>
        <input type="file" accept=".csv" onChange={e=>{setFile(e.target.files?.[0]);setVerified(undefined)}}/>
        <button className={field} disabled={!file} onClick={()=>file && change.mutate(async()=>{
          setVerified(undefined)
          const result=await branches.upload(file,true)
          if(result.errors.length || !result.rows) return notify('Check the CSV rows before importing.')
          setVerified(file)
          notify(result.rows+' rows validated. You can import this file.')
        })}>Validate CSV</button>
        {verified && verified===file && <button className={field} onClick={()=>change.mutate(async()=>{
          const result=await branches.upload(verified,false)
          setVerified(undefined)
          notify(result.created+' branches imported.')
        })}>Import validated file</button>}
      </>}
    </fieldset>
    {availableApis.branchTransfers && manage && <TransferList />}
  </section>
}
