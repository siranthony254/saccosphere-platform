import { branch, region, publicBranch, type Branch } from '@saccosphere/schemas'
import { z } from 'zod'
import { organisationPreview, organisationType, queuedApproval, type OrganisationType } from '@saccosphere/schemas'
import { apiCall } from './core'

const id = (value: string) => z.string().uuid().parse(value)
const required = (value: string) => z.string().trim().min(1).parse(value)
export const organisations = {
  preview: async (sacco: string, type: OrganisationType) =>
    organisationPreview.parse(await apiCall('POST', '/sectors/saccos/' + id(sacco) + '/organisation-type/preview/', { to_type: organisationType.parse(type) })),
  request: async (sacco: string, type: OrganisationType, reason: string) =>
    queuedApproval.parse(await apiCall('POST', '/sectors/saccos/' + id(sacco) + '/organisation-type/', { to_type: organisationType.parse(type), reason: required(reason) })),
}

async function rows<T>(url:string, schema:z.ZodType<T>, params?:Record<string,unknown>, saccoId?:string) {
  const result:T[] = []
  for (let page=1; page<=1000; page++) {
    const data = await apiCall<unknown>('GET',url,undefined,{params:{...params,page},saccoId})
    if(Array.isArray(data)) return result.concat(z.array(schema).parse(data))
    const list=z.object({results:z.array(schema),next:z.string().nullish()}).parse(data)
    result.push(...list.results)
    if(!list.next) return result
  }
  throw new Error('Too many pages. Narrow your search.')
}
export const branches = {
  list:(saccoId?:string)=>rows('/branches/',branch,undefined,saccoId ? id(saccoId) : undefined),
  get:(key:string)=>apiCall<Branch>('GET','/branches/'+id(key)+'/'),
  create:(body:Omit<Branch,'id'>)=>apiCall('POST','/branches/',branch.omit({id:true}).parse(body)),
  edit:(key:string,body:Partial<Omit<Branch,'id'>>)=>apiCall('PATCH','/branches/'+id(key)+'/',branch.omit({id:true}).partial().parse(body)),
  close:(key:string)=>apiCall('POST','/branches/'+id(key)+'/close/'),
  regions:()=>rows('/branches/regions/',region),
  addRegion:(code:string,name:string)=>apiCall('POST','/branches/regions/',{code:required(code),name:required(name)}),
  editRegion:(key:string,name:string,is_active:boolean)=>apiCall('PATCH','/branches/regions/'+id(key)+'/',{name:required(name),is_active}),
  publicList:(slug:string)=>rows('/branches/public/'+encodeURIComponent(required(slug))+'/',publicBranch),
  upload:(file:File,dryRun:boolean)=>{
    const form = new FormData()
    form.append('file',file)
    return apiCall<{errors?:unknown[];row_errors?:unknown[]}>('POST','/branches/import/',form,{params:{dry_run:dryRun}})
  },
}

export type ScopeKind = 'SACCO'|'REGIONS'|'BRANCHES'
export const lookupMember = (q:string)=>rows('/branches/member-lookup/',z.object({
  membership_id:z.string().uuid(),name:z.string(),member_number:z.string(),home_branch:z.object({name:z.string()}).nullable(),
  status:z.string(),savings_total:z.string(),loan_balance:z.string(),
}),{q:required(q)})
export const assignScope = (user:string,role:string,kind:ScopeKind,selected:string[]) => {
  const ids = kind==='SACCO' ? [] : z.array(z.string().uuid()).min(1).parse(selected)
  return apiCall<{id?:string;approval_request_id?:string}>('POST','/saccoadmin/assignments/',{
    user_id:id(user),role_id:id(role),scope:{kind,branch_ids:kind==='BRANCHES'?ids:[],region_ids:kind==='REGIONS'?ids:[]}
  })
}

export const snapshotStatus = () => rows('/intelligence/super/snapshot-status/',z.object({
  sacco_id:z.string().uuid(),sacco_name:z.string(),last_business_date:z.string().nullable(),
  days_kept:z.number().int().nonnegative(),status:z.enum(['OK','LATE','FAILED']),
}))

const kes=z.string().regex(/^\d+\.\d{2}$/)
const period=(month:string)=>z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).parse(month)
const budget=z.object({monthly_limit:kes,spent_this_month:kes,warn_at_percent:z.number(),status:z.enum(['OK','WARNED','BLOCKED']),currency:z.literal('KES')})
export const gateway={
  settings:async()=>budget.parse(await apiCall('GET','/aigateway/settings/')),
  limit:async(monthly_limit:string)=>queuedApproval.or(budget).parse(await apiCall('PATCH','/aigateway/settings/',{monthly_limit:kes.parse(monthly_limit)})),
  usage:async(month:string)=>z.object({by_task:z.array(z.object({task:z.string(),calls:z.number(),cost:kes})),total:kes})
    .parse(await apiCall('GET','/aigateway/usage/',undefined,{params:{month:period(month)}})),
  platform:(month:string)=>rows('/aigateway/super/usage/',z.object({sacco_id:z.string().uuid(),sacco_name:z.string(),cost:kes,calls:z.number(),failure_rate:z.union([z.string(),z.number()])}),{month:period(month)}),
}

const transferRef = z.union([z.string(),z.object({name:z.string()})])
const transfer = z.object({
  id:z.string().uuid(),member:transferRef,from_branch:transferRef,to_branch:transferRef,
  status:z.string(),effective_date:z.string().nullable(),
})
export const transfers = {
  list:()=>rows('/branches/transfers/',transfer),
  submit:async(member:string,to:string,reason:string)=>queuedApproval.parse(await apiCall('POST','/branches/transfers/',{
    membership_id:id(member),to_branch_id:id(to),reason:required(reason)
  })),
  mine:async(sacco:string)=>{
    const result=await apiCall<unknown>('GET','/members/me/branch-transfer/',undefined,{saccoId:id(sacco)})
    if(result===null || (Array.isArray(result)&&!result.length) || (typeof result==='object' && result && 'data' in result && result.data===null)) return null
    return z.object({status:z.string()}).parse(result)
  },
  ask:(sacco:string,to:string,reason:string)=>apiCall('POST','/members/me/branch-transfer/',{
    sacco_id:id(sacco),to_branch_id:id(to),reason:required(reason)
  },{saccoId:id(sacco)}),
}
