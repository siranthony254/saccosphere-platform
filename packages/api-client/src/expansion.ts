import { branch, region, publicBranch } from '@saccosphere/schemas'
import { z } from 'zod'
import { organisationPreview, organisationType, queuedApproval, type OrganisationType } from '@saccosphere/schemas'
import { apiCall } from './core'

const id = (value: string) => z.string().uuid().parse(value)
const required = (value: string) => z.string().trim().min(1).parse(value)
export const organisations = {
  preview: async (sacco: string, type: OrganisationType, to_licence?: string) =>
    organisationPreview.parse(await apiCall('POST', '/sectors/saccos/' + id(sacco) + '/organisation-type/preview/', { to_type: organisationType.parse(type), to_licence })),
  request: async (sacco: string, type: OrganisationType, reason: string, to_licence?: string, verification_code?: string) =>
    queuedApproval.parse(await apiCall('POST', '/sectors/saccos/' + id(sacco) + '/organisation-type/', { to_type: organisationType.parse(type), reason: z.string().trim().min(1).max(500).parse(reason), to_licence, verification_code })),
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
const branchWrite = branch.pick({code:true,name:true,county:true,address:true,phone:true,opened_on:true})
  .partial({county:true,address:true,phone:true,opened_on:true})
  .extend({region_id:z.string().uuid().nullable().optional()})
type BranchWrite = z.infer<typeof branchWrite>
export const branches = {
  list:(saccoId?:string)=>rows('/branches/',branch,undefined,saccoId ? id(saccoId) : undefined),
  get:async(key:string)=>branch.parse(await apiCall('GET','/branches/'+id(key)+'/')),
  create:(body:BranchWrite)=>apiCall('POST','/branches/',branchWrite.parse(body)),
  edit:(key:string,body:Partial<BranchWrite>)=>apiCall('PATCH','/branches/'+id(key)+'/',branchWrite.partial().parse(body)),
  close:(key:string)=>apiCall('POST','/branches/'+id(key)+'/close/'),
  regions:()=>rows('/branches/regions/',region),
  addRegion:(code:string,name:string)=>apiCall('POST','/branches/regions/',{code:required(code),name:required(name)}),
  editRegion:(key:string,name:string,is_active:boolean)=>apiCall('PATCH','/branches/regions/'+id(key)+'/',{name:required(name),is_active}),
  publicList:(slug:string)=>rows('/branches/public/'+encodeURIComponent(required(slug))+'/',publicBranch),
  upload:async(file:File,dryRun:boolean)=>{
    const form = new FormData()
    form.append('file',file)
    return z.object({
      rows:z.number().int().nonnegative(),created:z.number().int().nonnegative(),dry_run:z.literal(dryRun),
      errors:z.array(z.object({row:z.number().int(),errors:z.array(z.string())})),
    }).parse(await apiCall('POST','/branches/import/',form,{params:{dry_run:dryRun}}))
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
    target_user_id:id(user),role_id:id(role),scope:{kind,branch_ids:kind==='BRANCHES'?ids:[],region_ids:kind==='REGIONS'?ids:[]}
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

const uid=z.string().uuid()
const named=z.object({id:uid,name:z.string()})
const working=z.object({start:z.string(),end:z.string(),weekdays_only:z.boolean()})
const agent=z.object({
  id:uid,code:z.string(),name:z.string(),status:z.enum(['ACTIVE','PAUSED','PAUSED_BUDGET','OFF']),
  staff_account_name:z.string(), scope:z.object({kind:z.string(),branch_ids:z.array(uid).optional()}),
  working_hours:working, autonomy:z.record(z.string(),z.number().int().min(1).max(4)),
  monthly_cap:kes,spent_this_month:kes,waiting_proposals:z.number().int()
})
export type Agent=z.infer<typeof agent>
const proposal=z.object({
  id:uid,agent:named,action:z.string(),subject:z.object({type:z.string(),id:uid,label:z.string()}),
  branch:named.nullable(),content:z.string(),reason:z.string(),status:z.string(),created_at:z.string(),expires_at:z.string(),
})
const message=z.object({code:z.string(),name:z.string(),sample_en:z.string(),sample_sw:z.string(),approved:z.boolean()})
const activity=z.object({id:uid,action:z.string(),reason:z.string(),run_id:uid.optional(),created_at:z.string().optional()})
async function cursorPage<T>(url:string,schema:z.ZodType<T>,params:Record<string,string|undefined>){
  return z.object({results:z.array(schema),next_cursor:z.string().nullish()}).parse(await apiCall('GET',url,undefined,{params}))
}
type Decision={approval_request_id?:string;id?:string;status?:string}
const act=(path:string,data?:unknown)=>apiCall<Decision>('POST','/agents/'+path+'/',data)
export const agents={
  list:()=>rows('/agents/',agent),
  catalog:()=>rows('/agents/catalog/',z.object({code:z.string(),name:z.string(),description:z.string(),
    actions:z.array(z.string()),max_autonomy:z.union([z.number(),z.record(z.string(),z.number())])})),
  create:(code:string,scope:{kind:ScopeKind;branch_ids:string[]},working_hours:Agent['working_hours'],monthly_cap:string)=>
    apiCall<Decision>('POST','/agents/',{code:required(code),scope,working_hours:working.parse(working_hours),monthly_cap:kes.parse(monthly_cap)}),
  update:(key:string,body:Partial<Pick<Agent,'autonomy'|'working_hours'|'monthly_cap'|'scope'>>)=>
    apiCall<Decision>('PATCH','/agents/'+id(key)+'/',agent.pick({autonomy:true,working_hours:true,monthly_cap:true,scope:true}).partial().parse(body)),
  pause:(key:string,paused:boolean)=>act(id(key)+(paused?'/pause':'/resume')),
  pauseAll:(paused:boolean)=>act(paused?'pause-all':'resume-all'),
  proposals:(status:string,agent?:string,cursor?:string)=>cursorPage('/agents/proposals/',proposal,{status,agent,cursor}),
  approve:(key:string,edited?:string)=>act('proposals/'+id(key)+'/approve',edited?{edited_content:required(edited)}:{}),
  reject:(key:string,reason:string)=>act('proposals/'+id(key)+'/reject',{reason:required(reason)}),
  feedback:(key:string,rating:number,note:string)=>act('proposals/'+id(key)+'/feedback',{rating:z.number().int().min(1).max(5).parse(rating),note}),
  activity:(params:{agent?:string;member?:string;from?:string;to?:string;cursor?:string})=>cursorPage('/agents/activity/',activity,params),
  run:(key:string)=>apiCall<Record<string,unknown>>('GET','/agents/runs/'+id(key)+'/'),
  messages:()=>rows('/agents/message-kinds/',message.extend({id:uid})),
  addMessage:(body:z.infer<typeof message>)=>act('message-kinds',message.parse({...body,approved:false})),
  editMessage:(key:string,body:Partial<z.infer<typeof message>>)=>apiCall<Decision>('PATCH','/agents/message-kinds/'+id(key)+'/',message.partial().parse(body)),
  overview:()=>rows('/agents/super/overview/',z.object({sacco_id:uid,sacco_name:z.string(),agents:z.number(),spend:kes,error_rate:z.union([z.string(),z.number()])})),
  stopPlatform:()=>act('super/pause-all'),
}

const brief = z.object({
  business_date:z.string(),scope_label:z.string(),summary:z.string(),
  top_items:z.array(z.object({title:z.string(),why:z.string(),link:z.string()})),
  figures:z.record(z.string(),z.unknown()),generated_at:z.string(),
})
const comparison=z.object({
  branch:named,members:z.number(),members_change:z.number(),savings:kes,loans_out:kes,
  arrears_30_pct:z.union([z.string(),z.number()]),npl_pct:z.union([z.string(),z.number()]),
  new_loans_count:z.number(),new_loans_value:kes,collected:kes,due:kes,
  waiting_decisions:z.number(),open_help_requests:z.number(),flagged:z.boolean(),
})
export const leadership={
  compare:(month:string)=>rows('/dashboard/branch-comparison/',comparison,{month:period(month)}),
  today:async()=>{
    try{return brief.parse(await apiCall('GET','/agents/briefs/today/'))}
    catch(error){if((error as {status?:number}).status===404)return null;throw error}
  },
  history:(from:string,to:string)=>rows('/agents/briefs/',brief,{from,to}),
}

// F10 is read-only until the bank settlement and authorisation payloads are published.
// Reuse the existing approved-loan fields. Never promote a summary to an actionable payout.
export async function bankQueue() {
  const records=await rows('/lending/payouts/',z.object({
    loan_id:uid,member_name:z.string().min(1),loan_type_name:z.string().min(1),
    amount:kes,status:z.literal('APPROVED'),disbursement_date:z.null(),term_months:z.number().int().positive()
  }))
  if(new Set(records.map(r=>r.loan_id)).size!==records.length) throw new Error('Duplicate payout records.')
  return records
}

const featureCode = (code:string)=>encodeURIComponent(required(code))
const platformSwitch = z.object({
  code:z.string(),label:z.string(),state:z.enum(['ON','OFF','PILOT']),pilot_sacco_ids:z.array(uid),
  note:z.string(),updated_at:z.string().nullable(),
})
const localSetting=z.object({code:z.string(),enabled:z.boolean(),reason:z.string()})
export const switchboard = {
  list:()=>rows('/accounts/features/switches/',platformSwitch),
  catalog:()=>rows('/accounts/features/',z.object({code:z.string(),label:z.string(),sacco_can_switch_off:z.boolean()})),
  tenant:async(key:string)=>z.object({
    sacco_id:z.literal(id(key)),organisation_type:organisationType,licence_category:z.string(),features_version:z.number(),
    features:z.record(z.string(),z.object({enabled:z.boolean(),reason:z.string().nullable()})),settings:z.array(localSetting)
  }).parse(await apiCall('GET','/accounts/features/saccos/'+id(key)+'/')),
  update:async({code,...payload}:{code:string;state:string;pilot_sacco_ids:string[];note:string})=>{
    const body=platformSwitch.pick({state:true,pilot_sacco_ids:true,note:true}).parse(payload)
    return platformSwitch.parse(await apiCall('PUT','/accounts/features/switches/'+featureCode(code)+'/',body))
  },
  setting:async({id:key,code,...body}:{id:string;code:string;enabled:boolean;reason:string})=>
    localSetting.parse(await apiCall('PUT','/accounts/features/saccos/'+id(key)+'/'+featureCode(code)+'/',body)),
}
