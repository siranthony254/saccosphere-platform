import { branch, region, publicBranch, setAvailableApis } from '@saccosphere/schemas'
import { z } from 'zod'
import { organisationPreview, organisationType, queuedApproval, type OrganisationType } from '@saccosphere/schemas'
import { apiCall, axiosInstance } from './core'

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
const meterRow=z.object({service:z.string(),label:z.string(),uses:z.number().int(),cost:kes})
const budget=z.object({monthly_limit:kes,spent_this_month:kes,warn_at_percent:z.number(),status:z.enum(['OK','WARNED','BLOCKED']),currency:z.literal('KES')})
// F-40: AI plans by member count. 0 means no limit (staff questions a month: 0 means none).
const aiTier=z.object({code:z.string(),name:z.string(),max_members:z.number().nullable(),monthly_fee:kes.nullable(),
  admin_questions_month:z.number(),staff_questions_day:z.number(),member_messages_month:z.number(),member_messages_week:z.number(),
  member_messages_day:z.number(),session_messages:z.number(),is_placeholder:z.boolean(),effective_from:z.string()})
export type AITier=z.infer<typeof aiTier>
const used=z.object({limit:z.number(),used:z.number(),renews_on:z.string().nullable()})
const aiAllowance=z.object({tier:z.string().nullable(),tier_name:z.string().nullable(),has_add_on:z.boolean(),members:z.number(),
  month:used,today:used.optional()})
export type AIAllowance=z.infer<typeof aiAllowance>
const aiPlan=aiAllowance.extend({plan:aiTier.nullable(),monthly_fee:kes.nullable(),price_is_placeholder:z.boolean(),warning:z.string()})
export type AIPlan=z.infer<typeof aiPlan>
const profitFlag=z.enum(['LOSS','NO_PRICE','LOW_MARGIN','FREE_ALLOWANCE','OK'])
const aiProfit=z.object({month:z.string(),currency:z.literal('KES'),warning:z.string(),target_margin_percent:z.string(),
  totals:z.object({revenue:kes,cost:kes,platform_cost:kes,free_allowance_cost:kes,profit:z.string(),margin_percent:z.string().nullable()}),
  results:z.array(z.object({sacco_id:z.string().uuid(),sacco_name:z.string(),members:z.number(),has_add_on:z.boolean(),tier:z.string().nullable(),
    fee:kes.nullable(),fee_billed:z.boolean(),member_cost:kes,staff_cost:kes,cost:kes,profit:z.string().nullable(),
    margin_percent:z.string().nullable(),flag:profitFlag}))})
export type AIProfit=z.infer<typeof aiProfit>
export const gateway={
  settings:async()=>budget.parse(await apiCall('GET','/aigateway/settings/')),
  limit:async(monthly_limit:string)=>queuedApproval.or(budget).parse(await apiCall('PATCH','/aigateway/settings/',{monthly_limit:kes.parse(monthly_limit)})),
  usage:async(month:string)=>z.object({by_task:z.array(z.object({task:z.string(),calls:z.number(),cost:kes})),total:kes})
    .parse(await apiCall('GET','/aigateway/usage/',undefined,{params:{month:period(month)}})),
  platform:(month:string)=>rows('/aigateway/super/usage/',z.object({sacco_id:z.string().uuid(),sacco_name:z.string(),cost:kes,calls:z.number(),failure_rate:z.union([z.string(),z.number()])}),{month:period(month)}),
  // One meter for every billed service (AI, SMS, payments, ...). Invoices still come from billing.
  meter:async(month:string)=>z.object({month:z.string(),services:z.array(meterRow),total:kes,currency:z.literal('KES')})
    .parse(await apiCall('GET','/aigateway/meter/',undefined,{params:{month:period(month)}})),
  platformMeter:async(month:string)=>z.object({month:z.string(),services:z.array(meterRow),currency:z.literal('KES'),
    saccos:z.array(z.object({sacco_id:z.string().uuid(),sacco_name:z.string(),services:z.array(meterRow)}))})
    .parse(await apiCall('GET','/aigateway/super/meter/',undefined,{params:{month:period(month)}})),
  // F-40: the AI plans in force and the AI profit check (super admin only).
  tiers:async()=>z.object({warning:z.string(),results:z.array(aiTier)}).parse(await apiCall('GET','/aigateway/super/tiers/')),
  profit:async(month:string)=>aiProfit.parse(await apiCall('GET','/aigateway/super/profit/',undefined,{params:{month:period(month)}})),
}

export type MeterRow=z.infer<typeof meterRow>

// F-39: the admin AI assistant (a paid add-on, sold like an Intelligence
// module). Answers come only from the SACCO's own figures and name them.
const askSource=z.object({key:z.string(),label:z.string(),value:z.string(),unit:z.string(),link:z.string(),as_of:z.string().nullable(),
  origin:z.enum(['LIVE','PAST_REPORT','REPORT_FILE']),warning:z.string()})
const askAnswer=z.object({answer:z.string(),sources:z.array(askSource),checked:z.boolean(),scope:z.string(),figures_date:z.string().nullable(),
  allowance:aiAllowance.optional()})
export type AdminAskAnswer=z.infer<typeof askAnswer>
export const adminAsk={
  ask:async(question:string)=>askAnswer.parse(await apiCall('POST','/aigateway/admin-ask/',
    {question:z.string().trim().min(3).max(500).parse(question)},{idempotent:true})),
  // F-40: the SACCO's AI plan, its price and the questions used (never the platform's cost).
  plan:async()=>aiPlan.parse(await apiCall('GET','/aigateway/allowance/')),
}

const policyLevel=z.enum(['BRANCH','REGION','SACCO'])
const policy=z.object({action_type:z.string(),label:z.string(),approver_level:policyLevel,approver_level_label:z.string(),
  required_approvals:z.number().int(),source:z.string(),bands:z.number().int(),fixed:z.boolean()})
export type ApprovalPolicyRow=z.infer<typeof policy>
const policyList=z.object({policies:z.array(policy),warning:z.string()})
export const approvalPolicies={
  list:async()=>policyList.parse(await apiCall('GET','/approvals/policies/')),
  // Stricter applies at once; less strict waits for a second person (202).
  setLevel:async(action_type:string,approver_level:string)=>queuedApproval.or(policyList).parse(
    await apiCall('PATCH','/approvals/policies/level/',{action_type:required(action_type),approver_level:policyLevel.parse(approver_level)})),
}

const transferRef = z.union([z.string(),z.object({name:z.string()})])
const transfer = z.object({
  id:z.string().uuid(),member:transferRef,from_branch:transferRef,to_branch:transferRef,
  status:z.string(),effective_date:z.string().nullable(),source:z.string().optional(),
})
export const transfers = {
  list:()=>rows('/branches/transfers/',transfer),
  submit:async(member:string,to:string,reason:string)=>queuedApproval.parse(await apiCall('POST','/branches/transfers/',{
    membership_id:id(member),to_branch_id:id(to),reason:required(reason)
  })),
  mine:async(sacco:string)=>{
    let result=await apiCall<unknown>('GET','/members/me/branch-transfer/',undefined,{saccoId:id(sacco),params:{sacco_id:id(sacco)}})
    if(result && typeof result==='object' && 'open_request' in result) result=(result as {open_request:unknown}).open_request
    if(result===null || (Array.isArray(result)&&!result.length) || (typeof result==='object' && result && 'data' in result && result.data===null)) return null
    return z.object({status:z.string()}).parse(result)
  },
  // The member withdraws their own open request.
  cancel:(sacco:string)=>apiCall('DELETE','/members/me/branch-transfer/',undefined,{saccoId:id(sacco),params:{sacco_id:id(sacco)}}),
  // Staff turn down a request a member made.
  decline:(transfer:string,reason:string)=>apiCall('POST','/branches/transfers/'+id(transfer)+'/decline/',{reason:required(reason)}),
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
  resumePlatform:()=>act('super/resume-all'),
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

// F10: approved loans waiting to be paid. A bank payout is recorded with the
// bank reference and date; above the SACCO's limit it waits for a second person.
const payoutRow=z.object({
  loan:z.object({id:uid,amount:kes,term_months:z.number().int().positive(),status:z.string(),disbursement_status:z.string().nullable()}),
  member:z.object({id:uid,member_number:z.string().nullable(),name:z.string()}),
  product:named.nullable(),
  branch_id:uid.nullable(),
  bank_payout:z.object({id:uid,bank_reference:z.string(),paid_on:z.string(),approval_request_id:uid.nullable()}).nullable(),
})
export type PayoutRow=z.infer<typeof payoutRow>
export async function bankQueue() {
  const records=await rows('/lending/payouts/',payoutRow)
  if(new Set(records.map(r=>r.loan.id)).size!==records.length) throw new Error('Duplicate payout records.')
  return records
}
export async function recordBankPayout(loanId:string,body:{bank_reference:string;paid_on:string;proof?:File|null}) {
  const form=new FormData()
  form.append('bank_reference',required(body.bank_reference))
  form.append('paid_on',z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(body.paid_on))
  if(body.proof) form.append('proof',body.proof)
  return apiCall<Record<string,unknown>&{approval_request_id?:string;error_code?:string}>(
    'POST','/lending/payouts/'+id(loanId)+'/bank/',form,{idempotent:true})
}

const percent=z.string().regex(/^\d{1,3}\.\d{2}$/)
const comparisonLimits=z.object({arrears_30_pct_limit:percent,npl_pct_limit:percent})
export const comparisonFlags={
  get:async()=>comparisonLimits.parse(await apiCall('GET','/dashboard/branch-comparison/limits/')),
  set:async(body:Partial<z.infer<typeof comparisonLimits>>)=>
    comparisonLimits.parse(await apiCall('PATCH','/dashboard/branch-comparison/limits/',comparisonLimits.partial().parse(body))),
}

// F-15 rule book. Values are text so decimals never lose precision.
const ruleCode=(code:string)=>encodeURIComponent(z.string().regex(/^[A-Z0-9_]+$/).parse(code))
const ruleRow=z.object({
  code:z.string(),label:z.string(),explanation:z.string(),group:z.string(),group_label:z.string(),unit:z.string(),
  whole_number:z.boolean(),min_value:z.string().nullable(),max_value:z.string().nullable(),
  sensitive:z.boolean(),needs_second_person:z.boolean(),legal:z.boolean(),subject_to_legal_confirmation:z.boolean(),
  warning:z.object({level:z.string(),text:z.string()}).nullable(),source:z.string(),
  sacco_direction:z.enum(['LOWER_ONLY','HIGHER_ONLY','ANY']).nullable(),members_told:z.boolean(),applies_to:z.array(z.string()),
  default_value:z.string().nullable(),country_value:z.string().nullable(),can_edit:z.boolean(),
  sacco_value:z.string().nullable().optional(),effective_value:z.string().nullable().optional(),
  value_source:z.string().optional(),sacco_value_ignored:z.boolean().optional(),
  saccos_with_own_value:z.number().int().optional(),
  // F-22: whose country value this row shows, and (super admin) whether that country set its own.
  country:z.string().nullish(),country_has_own_value:z.boolean().optional(),
  upcoming:z.object({value:z.string().nullable(),effective_from:z.string()}).nullable(),
  pending_change:z.object({id:uid,action:z.string(),new_value:z.string().nullable(),effective_from:z.string(),approval_request_id:uid.nullable()}).nullable(),
})
export type RuleRow=z.infer<typeof ruleRow>
const ruleCountry=z.object({
  code:z.string(),name:z.string(),status:z.string(),status_label:z.string(),saccos:z.number().int(),
  missing_legal_values:z.array(z.object({code:z.string(),label:z.string()})),can_copy_into:z.boolean(),
})
export type RuleCountry=z.infer<typeof ruleCountry>
const ruleBook=z.object({as_of:z.string(),country:ruleCountry.optional(),groups:z.array(z.object({group:z.string(),label:z.string(),rules:z.array(ruleRow)}))})
const ruleChange=z.object({
  id:uid,rule_code:z.string(),label:z.string(),scope:z.enum(['COUNTRY','SACCO']),sacco_id:uid.nullable(),sacco_name:z.string().nullable(),
  country:z.string().nullish(),country_name:z.string().nullish(),
  action:z.enum(['SET','USE_COUNTRY_VALUE']),old_value:z.string().nullable(),new_value:z.string().nullable(),effective_from:z.string(),
  reason:z.string(),status:z.string(),failure_reason:z.string().nullable(),requested_by:z.string().nullable(),
  approval_request_id:uid.nullable(),created_at:z.string(),applied_at:z.string().nullable(),
})
export type RuleChange=z.infer<typeof ruleChange>
export type RuleChangeInput={action:'SET'|'USE_COUNTRY_VALUE';value?:string;effective_from?:string;reason:string}
const changeBody=(body:RuleChangeInput)=>({
  action:body.action,
  value:body.action==='SET'?z.string().trim().regex(/^\d+(\.\d+)?$/,'Enter a number.').parse(body.value):undefined,
  effective_from:body.effective_from||undefined,
  reason:z.string().trim().min(1,'Give a reason.').max(1000).parse(body.reason),
})
const changeResult=ruleChange.extend({error_code:z.string().optional()})
export const rulebook={
  rules:async()=>ruleBook.parse(await apiCall('GET','/rulebook/rules/')),
  change:async(code:string,body:RuleChangeInput)=>changeResult.parse(await apiCall('POST','/rulebook/rules/'+ruleCode(code)+'/change/',changeBody(body),{idempotent:true})),
  history:()=>rows('/rulebook/changes/',ruleChange),
  // F-22: each call is for one country (two-letter code); the server uses Kenya when it is left out.
  country:{
    rules:async(country?:string)=>ruleBook.parse(await apiCall('GET','/rulebook/country/rules/',undefined,{params:country?{country:countryCode(country)}:{}})),
    change:async(code:string,body:RuleChangeInput,country?:string)=>changeResult.parse(await apiCall('POST','/rulebook/country/rules/'+ruleCode(code)+'/change/',
      {...changeBody(body),...(country?{country:countryCode(country)}:{})},{idempotent:true})),
    saccos:async(code:string,country?:string)=>z.object({code:z.string(),country_value:z.string().nullable(),saccos:z.array(z.object({
      sacco_id:uid,sacco_name:z.string(),value:z.string().nullable(),effective_from:z.string(),ignored:z.boolean(),
    }))}).parse(await apiCall('GET','/rulebook/country/rules/'+ruleCode(code)+'/saccos/',undefined,{params:country?{country:countryCode(country)}:{}})),
    history:(params:{sacco?:string;scope?:'COUNTRY'|'SACCO';country?:string}={})=>
      rows('/rulebook/country/changes/',ruleChange,{...params,...(params.country?{country:countryCode(params.country)}:{})}),
    // Start a draft country (no SACCOs yet) from another country's values.
    copy:async(from:string,to:string,reason:string)=>z.object({copied:z.number().int(),country:ruleCountry}).parse(
      await apiCall('POST','/rulebook/country/rules/copy/',{from:countryCode(from),to:countryCode(to),reason:z.string().trim().min(1,'Give a reason.').max(1000).parse(reason)},{idempotent:true})),
  },
}

const featureCode = (code:string)=>encodeURIComponent(required(code))
const platformSwitch = z.object({
  code:z.string(),kind:z.enum(['feature','organisation_type']).default('feature'),label:z.string(),
  state:z.enum(['ON','OFF','PILOT']),pilot_sacco_ids:z.array(uid),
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

// In-app notices for admins (rule changes and other updates from the other portal).
const notice=z.object({
  id:uid,title:z.string(),message:z.string(),category:z.string(),is_read:z.boolean(),
  action_url:z.string().nullable(),created_at:z.string(),
})
export type AdminNotice=z.infer<typeof notice>
export const adminNotices={
  unread:async()=>{
    const data=await apiCall<unknown>('GET','/notifications/',undefined,{params:{is_read:'false'}})
    return Array.isArray(data)?z.array(notice).parse(data):z.object({results:z.array(notice)}).parse(data).results
  },
  read:(key:string)=>apiCall<void>('POST','/notifications/'+id(key)+'/read/'),
  readAll:()=>apiCall<void>('POST','/notifications/read-all/'),
}

// Pilot outreach (leads app): super admin screens. Nothing here sends an
// email - a person sends the invitation and then marks it as sent.
export const PILOT_STAGES = ['NOT_SENT','SENT','VISITED','TRIED_DEMO','REPLIED','MEETING','JOINED','DECLINED'] as const
const pilotStage=z.enum(PILOT_STAGES)
const when=z.string().nullable()
const pilotRow=z.object({
  id:uid,name:z.string(),licence_type:z.string(),county:z.string(),sector:z.string(),contact_email:z.string(),
  stage:pilotStage,sent_at:when,first_visited_at:when,last_visited_at:when,visit_count:z.number().int(),
  demo_opened_at:when,replied_at:when,meeting_requested_at:when,meeting_at:when,joined_at:when,declined_at:when,
  do_not_contact:z.boolean(),
})
export type PilotRow=z.infer<typeof pilotRow>
const pilotDetail=pilotRow.extend({
  register_year:z.number().int().nullable(),register_number:z.string(),postal_address:z.string(),physical_location:z.string(),
  contact_name:z.string(),contact_role:z.string(),contact_phone:z.string(),contact_source:z.string(),notes:z.string(),
  draft_subject:z.string(),draft_body:z.string(),draft:z.object({subject:z.string(),body:z.string(),edited:z.boolean()}),
  invite_url:z.string(),link_expires_at:when,created_at:z.string(),updated_at:z.string(),
  replies:z.array(z.object({id:uid,full_name:z.string(),role:z.string(),phone:z.string(),email:z.string(),
    member_count:z.number().int().nullable(),interests:z.array(z.string()),comments:z.string(),questions:z.string(),
    wants_meeting:z.boolean(),meeting_kind:z.string(),meeting_preference:z.string(),created_at:z.string()})),
  joins:z.array(z.object({id:uid,full_name:z.string(),role:z.string(),email:z.string(),may_name_us:z.boolean(),
    terms_version:z.string(),terms_text:z.string(),confirmed_at:when,created_at:z.string()})),
})
export type PilotDetail=z.infer<typeof pilotDetail>
export type PilotEdit=Partial<Pick<PilotDetail,'name'|'county'|'sector'|'postal_address'|'physical_location'|'contact_name'|
  'contact_role'|'contact_email'|'contact_phone'|'contact_source'|'notes'|'draft_subject'|'draft_body'|'meeting_at'|'do_not_contact'>>
const reached=z.object({total:z.number(),sent:z.number(),visited:z.number(),tried_demo:z.number(),replied:z.number(),meeting:z.number(),joined:z.number()})
const pilotPath=(key:string,rest='')=>'/leads/admin/pilot/prospects/'+id(key)+'/'+rest
export const pilot={
  summary:async()=>z.object({reached,stages:z.record(z.string(),z.number()),code_emails_ready:z.boolean(),counties:z.array(z.string())})
    .parse(await apiCall('GET','/leads/admin/pilot/summary/')),
  list:(filters:{stage?:string;licence_type?:string;county?:string;sector?:string;search?:string}={})=>
    rows('/leads/admin/pilot/prospects/',pilotRow,Object.fromEntries(Object.entries(filters).filter(([,v])=>v))),
  get:async(key:string)=>pilotDetail.parse(await apiCall('GET',pilotPath(key))),
  add:async(body:{name:string}&PilotEdit)=>pilotDetail.parse(await apiCall('POST','/leads/admin/pilot/prospects/',{...body,name:required(body.name)})),
  edit:async(key:string,body:PilotEdit)=>pilotDetail.parse(await apiCall('PATCH',pilotPath(key),body)),
  markSent:async(key:string)=>pilotDetail.parse(await apiCall('POST',pilotPath(key,'sent/'))),
  newLink:async(key:string)=>pilotDetail.parse(await apiCall('POST',pilotPath(key,'new-link/'))),
  // A super admin's look at the private page is not counted as a visit.
  preview:async(token:string)=>apiCall<Record<string,unknown>>('POST','/leads/pilot/open/',{token,preview:true}),
}

// F-16 countries (super admin). Sensitive changes return 202 and wait for a second super admin.
const countryField=z.object({field:z.string(),locked:z.boolean(),sensitive:z.boolean(),needs_second_person:z.boolean(),
  warning:z.object({level:z.string(),text:z.string()}).nullable()})
const countryChange=z.object({
  id:uid,country:z.string(),country_name:z.string(),kind:z.enum(['SETTINGS','STATUS','SACCO_MOVE']),sacco_id:uid.nullable(),
  sacco_name:z.string().nullable(),changes:z.record(z.string(),z.tuple([z.unknown(),z.unknown()])),reason:z.string(),status:z.string(),
  failure_reason:z.string().nullable(),requested_by:z.string().nullable(),approval_request_id:uid.nullable(),
  created_at:z.string(),applied_at:z.string().nullable(),
})
export type CountryChange=z.infer<typeof countryChange>
const countryRow=z.object({
  id:uid,code:z.string(),name:z.string(),status:z.enum(['DRAFT','PILOT','LIVE','CLOSED']),status_label:z.string(),
  currency_code:z.string(),currency_name:z.string(),currency_minor_units:z.number().int(),
  phone_country_code:z.string(),phone_national_length:z.number().int(),phone_mobile_prefixes:z.array(z.string()),
  timezone:z.string(),id_document_types:z.array(z.string()),payment_provider:z.string(),sms_provider:z.string(),
  identity_provider:z.string(),savings_regulator:z.string(),lender_regulator:z.string(),legal_note:z.string(),
  sacco_count:z.number().int(),readiness:z.array(z.object({code:z.string(),text:z.string()})),updated_at:z.string(),
})
const countryDetail=countryRow.extend({fields:z.array(countryField),next_statuses:z.array(z.string()),pending_change:countryChange.nullable()})
export type CountryRow=z.infer<typeof countryRow>
export type CountryDetail=z.infer<typeof countryDetail>
export type CountrySettings=Partial<Omit<CountryRow,'id'|'code'|'status'|'status_label'|'sacco_count'|'readiness'|'updated_at'>>
const countryCode=(code:string)=>z.string().regex(/^[A-Za-z]{2}$/).parse(code).toUpperCase()
const why=(reason:string)=>z.string().trim().min(1,'Give a reason.').parse(reason)
const countryResult=countryChange.extend({error_code:z.string().optional()})
const provider=z.object({code:z.string(),label:z.string(),countries:z.array(z.string()),note:z.string()})
export const countries={
  list:async()=>z.array(countryRow).parse(await apiCall('GET','/countries/')),
  get:async(code:string)=>countryDetail.parse(await apiCall('GET','/countries/'+countryCode(code)+'/')),
  create:async(body:CountrySettings&{code:string})=>countryDetail.parse(await apiCall('POST','/countries/',{...body,code:countryCode(body.code)})),
  update:async(code:string,body:CountrySettings,reason:string)=>countryResult.parse(await apiCall('PATCH','/countries/'+countryCode(code)+'/',{...body,reason:why(reason)})),
  setStatus:async(code:string,status:string,reason:string)=>countryResult.parse(await apiCall('POST','/countries/'+countryCode(code)+'/status/',{status,reason:why(reason)})),
  saccos:async(code:string)=>z.array(z.object({id:uid,name:z.string(),slug:z.string().nullable()})).parse(await apiCall('GET','/countries/'+countryCode(code)+'/saccos/')),
  move:async(sacco:string,country:string,reason:string)=>countryResult.parse(await apiCall('POST','/countries/saccos/'+id(sacco)+'/move/',{country:countryCode(country),reason:why(reason)})),
  history:(params:{country?:string;sacco?:string}={})=>rows('/countries/changes/',countryChange,params),
  providers:async()=>z.record(z.string(),z.array(provider)).parse(await apiCall('GET','/countries/providers/')),
}

// F-17 commercial terms: dated versions; sensitive terms wait for a second super admin (202).
const termField=z.object({
  key:z.string(),section:z.string(),label:z.string(),kind:z.enum(['bool','int','decimal','choice','list','text']),
  default:z.unknown().optional(),sensitive:z.boolean(),effect:z.enum(['live','recorded']),warning:z.string(),
  min:z.string().or(z.number()).nullable(),max:z.string().or(z.number()).nullable(),choices:z.array(z.string()).nullable(),help:z.string(),
})
export type TermField=z.infer<typeof termField>
const termChange=z.object({key:z.string(),label:z.string(),old:z.unknown(),new:z.unknown()})
const termsVersion=z.object({
  id:uid,number:z.number().int().nullable(),status:z.string(),status_label:z.string(),effective_from:z.string(),
  changes:z.array(termChange),based_on:z.number().int().nullable(),reason:z.string(),failure_reason:z.string(),
  requested_by:z.string().nullable(),approval_request_id:uid.nullable(),approved_at:z.string().nullable(),created_at:z.string().nullable(),
})
export type TermsVersion=z.infer<typeof termsVersion>
const versionSummary=z.object({number:z.number().int().nullable(),effective_from:z.string().nullable(),starting_values:z.boolean()})
const termsView=z.object({
  version:versionSummary,terms:z.record(z.string(),z.unknown()),
  scheduled:z.array(versionSummary.extend({changes:z.array(termChange)})),
  sections:z.array(z.object({key:z.string(),label:z.string()})),fields:z.array(termField),notices:z.array(z.string()),
  pending:termsVersion.nullable().optional(),recommended:z.record(z.string(),z.unknown()).optional(),
})
export type CommercialTermsView=z.infer<typeof termsView>
// Prices & services: everything SaccoSphere charges. A change waits for a second super admin, then becomes a
// new dated row that billing, payments and the public price list use from its start date.
export const PRICE_KINDS=['PLAN','CONNECT','INTELLIGENCE','AI_TIER','TRANSACTION_FEES','AI_COST','SACCO_PLAN','SACCO_CONNECT'] as const
export type PriceKind=typeof PRICE_KINDS[number]
const priceValue=z.union([z.string(),z.number(),z.boolean(),z.null(),z.array(z.tuple([z.number().nullable(),z.string()]))])
const priceValues=z.record(z.string(),priceValue)
export type PriceValues=z.infer<typeof priceValues>
const priceChange=z.object({
  id:uid,kind:z.enum(PRICE_KINDS),kind_label:z.string(),code:z.string(),what:z.string(),
  sacco:z.object({id:uid,name:z.string()}).nullable(),values:priceValues,previous:priceValues,is_rise:z.boolean(),
  effective_from:z.string(),reason:z.string(),status:z.enum(['PENDING_APPROVAL','APPLIED','REJECTED','EXPIRED','CANCELLED','FAILED']),
  status_label:z.string(),failure_reason:z.string(),requested_by:z.string().nullable(),requested_by_id:z.string().nullable(),
  approval_request_id:z.string().nullable(),applied_at:z.string().nullable(),created_at:z.string(),
})
export type PriceChange=z.infer<typeof priceChange>
const priceSection=z.object({
  kind:z.enum(PRICE_KINDS),label:z.string(),warning:z.string().nullable(),
  fields:z.array(z.object({key:z.string(),label:z.string(),type:z.enum(['text','bool','int','int_or_null','money_or_null','percent','tiers'])})),
  items:z.array(z.object({code:z.string(),label:z.string(),current:priceValues.nullable(),
    upcoming:z.array(z.object({effective_from:z.string(),values:priceValues.nullable()})),pending:priceChange.nullable()})),
})
export type PriceSection=z.infer<typeof priceSection>
export const prices={
  book:async()=>z.object({warning:z.string(),notice_days:z.number(),sections:z.array(priceSection)}).parse(await apiCall('GET','/commercial/prices/')),
  saccoBook:async(sacco:string)=>z.object({sacco:z.object({id:uid,name:z.string()}),plan:z.object({code:z.string(),name:z.string()}).nullable(),
    billable_members:z.number(),sections:z.array(priceSection)}).parse(await apiCall('GET','/commercial/prices/saccos/'+id(sacco)+'/')),
  changes:async(status?:PriceChange['status'])=>z.object({results:z.array(priceChange)})
    .parse(await apiCall('GET','/commercial/prices/changes/',undefined,{params:status?{status}:{}})),
  propose:async(body:{kind:PriceKind;code:string;sacco?:string;values:PriceValues;effective_from:string;reason:string})=>
    priceChange.extend({error_code:z.string().optional()}).parse(await apiCall('POST','/commercial/prices/changes/',{...body,reason:why(body.reason)})),
  withdraw:async(changeId:string)=>priceChange.parse(await apiCall('POST','/commercial/prices/changes/'+id(changeId)+'/withdraw/')),
}
export const commercialTerms={
  get:async()=>termsView.parse(await apiCall('GET','/commercial/terms/')),
  public:async()=>termsView.parse(await apiCall('GET','/commercial/terms/public/')),
  history:()=>rows('/commercial/terms/history/',termsVersion),
  change:async(changes:Record<string,unknown>,reason:string,effectiveFrom?:string)=>termsVersion.extend({error_code:z.string().optional()}).parse(
    await apiCall('POST','/commercial/terms/',{changes,reason:why(reason),...(effectiveFrom?{effective_from:effectiveFrom}:{})})),
}

// F-18 offers and contracts. A SACCO's officials accept with a one-time code (428 until given).
const money=z.string().nullable()
const offer=z.object({
  id:uid,number:z.string(),sacco_id:uid,sacco_name:z.string(),tier_code:z.string(),member_count:z.number().int(),
  monthly_fee:money,onboarding_fee:money,billing_cycle:z.enum(['MONTHLY','ANNUAL']),yearly_price:money,
  terms_version:z.number().int().nullable(),terms:z.record(z.string(),z.unknown()),note:z.string(),valid_until:z.string(),
  status:z.enum(['SENT','ACCEPTED','EXPIRED','WITHDRAWN']),status_label:z.string(),closed_reason:z.string(),
  has_board_resolution:z.boolean(),
  intelligence_modules:z.array(z.object({module:z.string(),label:z.string(),monthly_fee:z.string().nullable(),is_placeholder:z.boolean()})).default([]),
  acceptances:z.array(z.object({office:z.string(),office_label:z.string(),full_name:z.string(),code_confirmed:z.boolean(),accepted_at:z.string()})),
  still_needed:z.array(z.string()),accepted_at:z.string().nullable(),created_at:z.string(),
  offices:z.array(z.object({code:z.string(),label:z.string()})),
})
export type CommercialOffer=z.infer<typeof offer>
const contract=z.object({
  id:uid,sacco_id:uid,sacco_name:z.string(),status:z.enum(['ACTIVE','ENDING','ENDED']),status_label:z.string(),
  starts_on:z.string(),term_start:z.string(),term_end:z.string(),renewals:z.number().int(),
  billing_cycle:z.enum(['MONTHLY','ANNUAL']),next_billing_cycle:z.enum(['MONTHLY','ANNUAL']).nullable(),
  terms_version:z.number().int().nullable(),auto_renew:z.boolean(),non_renewal_notice_days:z.number().int(),
  exit_notice_days:z.number().int(),notice_kind:z.enum(['NON_RENEWAL','EXIT']).nullable(),notice_reason:z.string(),
  notice_given_at:z.string().nullable(),ends_on:z.string().nullable(),refund_due:money,
  refund_workings:z.record(z.string(),z.unknown()),refund_paid_reference:z.string(),
  data_export_until:z.string().nullable(),data_deletion_due:z.string().nullable(),data_deleted_at:z.string().nullable(),
})
export type SaccoContract=z.infer<typeof contract>
const reasoned=(reason:string)=>({reason:why(reason)})
export const contracts={
  offers:async(params:{sacco?:string;status?:string}={})=>z.array(offer).parse(await apiCall('GET','/commercial/offers/',undefined,{params})),
  makeOffer:async(sacco:string,billingCycle:'MONTHLY'|'ANNUAL',note='',intelligenceModules:string[]=[])=>offer.parse(await apiCall('POST','/commercial/offers/',{sacco_id:id(sacco),billing_cycle:billingCycle,note,intelligence_modules:intelligenceModules})),
  withdrawOffer:async(key:string,reason:string)=>offer.parse(await apiCall('POST','/commercial/offers/'+id(key)+'/withdraw/',reasoned(reason))),
  downloadResolution:async(key:string)=>{
    const response=await axiosInstance.get('/commercial/offers/'+id(key)+'/resolution/',{responseType:'blob'})
    const name=String(response.headers?.['content-disposition']??'').match(/filename="?([^";]+)"?/i)?.[1]??'board-resolution'
    return {blob:response.data as Blob,filename:name}
  },
  list:async(status?:string)=>z.array(contract).parse(await apiCall('GET','/commercial/contracts/',undefined,{params:status?{status}:{}})),
  setCycle:async(sacco:string,cycle:'MONTHLY'|'ANNUAL')=>contract.parse(await apiCall('POST','/commercial/contracts/'+id(sacco)+'/cycle/',{billing_cycle:cycle})),
  notice:async(sacco:string,kind:'NON_RENEWAL'|'EXIT',reason:string)=>contract.parse(await apiCall('POST','/commercial/contracts/'+id(sacco)+'/notice/',{kind,...reasoned(reason)})),
  cancelNotice:async(sacco:string,reason:string)=>contract.parse(await apiCall('POST','/commercial/contracts/'+id(sacco)+'/cancel-notice/',reasoned(reason))),
  refundPaid:async(sacco:string,reference:string)=>contract.parse(await apiCall('POST','/commercial/contracts/'+id(sacco)+'/refund-paid/',{reference:z.string().trim().min(3).parse(reference)})),
  dataDeleted:async(sacco:string,reason:string)=>contract.parse(await apiCall('POST','/commercial/contracts/'+id(sacco)+'/data-deleted/',reasoned(reason))),
  // The SACCO's own side (X-Sacco-ID is added by apiCall).
  mine:async()=>z.object({offer:offer.nullable(),contract:contract.nullable()}).parse(await apiCall('GET','/commercial/mine/')),
  accept:async(office:string,fullName:string,code?:string)=>offer.parse(await apiCall('POST','/commercial/mine/accept/',
    {office,full_name:z.string().trim().min(3,'Enter your full name.').parse(fullName),...(code?{code}:{})})),
  uploadResolution:async(file:File)=>{const form=new FormData();form.append('file',file);return offer.parse(await apiCall('POST','/commercial/mine/resolution/',form))},
  giveNotice:async(kind:'NON_RENEWAL'|'EXIT',reason:string,code?:string)=>contract.parse(await apiCall('POST','/commercial/mine/notice/',{kind,...reasoned(reason),...(code?{code}:{})})),
}

// Members leaving: admins finalize each exit once its notice period is over.
const exitRow=z.object({
  id:uid,status:z.string(),member_name:z.string(),member_number:z.string().nullable(),reason:z.string().nullable(),
  notice_given_at:z.string(),earliest_exit_date:z.string(),due:z.boolean(),
  loan_offset_amount:z.string().nullable(),net_refund_amount:z.string().nullable(),share_capital_amount:z.string().nullable(),
})
export type ExitRow=z.infer<typeof exitRow>
export const exits={
  list:(status?:string)=>rows('/services/exits/',exitRow,status?{status}:undefined),
  finalize:(key:string)=>apiCall<Record<string,unknown>>('POST','/services/exits/'+id(key)+'/finalize/',undefined,{idempotent:true}),
}

// F-19: past reports a SACCO keeps from before (and outside) SaccoSphere.
// Super admins keep the shared kinds and see counts only, never files.
const figureSpec=z.object({key:z.string(),label:z.string()})
const reportKind=z.object({
  id:uid,code:z.string(),name:z.string(),description:z.string(),recipient:z.string(),
  organisation_types:z.array(z.string()),sectors:z.array(z.string()),figures:z.array(figureSpec),
  active:z.boolean(),sort_order:z.number().int(),own:z.boolean(),updated_at:z.string(),sacco_name:z.string().optional(),
})
export type ReportKind=z.infer<typeof reportKind>
const archivedReport=z.object({
  id:uid,kind:z.object({id:uid,code:z.string(),name:z.string()}),title:z.string(),
  period_start:z.string(),period_end:z.string(),original_name:z.string(),size_bytes:z.number(),sha256:z.string(),
  figures:z.array(z.object({key:z.string(),label:z.string(),value:z.string()})),note:z.string(),replaces_id:uid.nullable(),
  uploaded_by:z.string().nullable(),uploaded_at:z.string(),status:z.enum(['ACTIVE','REMOVAL_PENDING','REMOVED']),
  status_label:z.string(),removal_reason:z.string(),removal_approval_id:uid.nullable(),removed_at:z.string().nullable(),
  has_file:z.boolean(),
})
export type ArchivedReport=z.infer<typeof archivedReport>
const archiveList=z.object({
  reports:z.array(archivedReport),years:z.array(z.number()),can_manage:z.boolean(),
  max_mb:z.number(),accepted_types:z.array(z.string()),warnings:z.array(z.string()),
})
const choice=z.object({code:z.string(),label:z.string()})
const archiveSummary=z.object({saccos:z.array(z.object({
  sacco_id:uid,sacco_name:z.string(),reports:z.number(),size_bytes:z.number(),
  latest_period_end:z.string().nullable(),by_kind:z.record(z.string(),z.number()),
}))})
export type KindInput={
  name?:string;code?:string;description?:string;recipient?:string;figures?:{key?:string;label:string}[];
  active?:boolean;sort_order?:number;organisation_types?:string[];sectors?:string[]
}
export type ReportUpload={
  file:File;kind_id:string;title:string;period_start:string;period_end:string;
  figures?:Record<string,string>;note?:string;replaces_id?:string
}
export type ReportEdit={title?:string;note?:string;period_start?:string;period_end?:string;kind_id?:string;figures?:Record<string,string>}
const day=z.string().regex(/^\d{4}-\d{2}-\d{2}$/,'Use a full date.')
export const reportArchive={
  kinds:async()=>z.object({kinds:z.array(reportKind),can_manage:z.boolean()}).parse(await apiCall('GET','/report-archive/kinds/')),
  addKind:async(body:KindInput)=>reportKind.parse(await apiCall('POST','/report-archive/kinds/',body)),
  changeKind:async(key:string,body:KindInput)=>reportKind.parse(await apiCall('PATCH','/report-archive/kinds/'+id(key)+'/',body)),
  list:async(params:{kind?:string;year?:string;status?:string}={})=>archiveList.parse(await apiCall('GET','/report-archive/reports/',undefined,{params})),
  upload:async(u:ReportUpload)=>{
    const form=new FormData()
    form.append('file',u.file)
    form.append('kind_id',id(u.kind_id))
    form.append('title',u.title.trim())
    form.append('period_start',day.parse(u.period_start))
    form.append('period_end',day.parse(u.period_end))
    const figures=Object.fromEntries(Object.entries(u.figures??{}).filter(([,v])=>v.trim()!==''))
    if(Object.keys(figures).length) form.append('figures',JSON.stringify(figures))
    if(u.note?.trim()) form.append('note',u.note.trim())
    if(u.replaces_id) form.append('replaces_id',id(u.replaces_id))
    return archivedReport.parse(await apiCall('POST','/report-archive/reports/',form))
  },
  change:async(key:string,body:ReportEdit)=>archivedReport.parse(await apiCall('PATCH','/report-archive/reports/'+id(key)+'/',body)),
  download:async(key:string)=>{
    const response=await axiosInstance.get('/report-archive/reports/'+id(key)+'/file/',{responseType:'blob'})
    const name=String(response.headers?.['content-disposition']??'').match(/filename="?([^";]+)"?/i)?.[1]??'report'
    return {blob:response.data as Blob,filename:name}
  },
  remove:async(key:string,reason:string,code?:string)=>archivedReport.extend({error_code:z.string().optional()}).parse(
    await apiCall('POST','/report-archive/reports/'+id(key)+'/remove/',{reason:why(reason),...(code?{code}:{})})),
  platform:{
    kinds:async()=>z.object({
      kinds:z.array(reportKind),sacco_kinds:z.array(reportKind),
      organisation_types:z.array(choice),sectors:z.array(choice),warnings:z.array(z.string()),
    }).parse(await apiCall('GET','/report-archive/platform/kinds/')),
    addKind:async(body:KindInput)=>reportKind.parse(await apiCall('POST','/report-archive/platform/kinds/',body)),
    changeKind:async(key:string,body:KindInput)=>reportKind.parse(await apiCall('PATCH','/report-archive/platform/kinds/'+id(key)+'/',body)),
    summary:async()=>archiveSummary.parse(await apiCall('GET','/report-archive/platform/summary/')),
  },
}

// F-20: dairy (milk collection, milk price, farm supplies on credit).
const litres=z.string()
const dairyPrice=z.object({
  id:uid,effective_from:z.string(),price_per_litre:z.string(),fee_per_litre:z.string(),
  grade_adjustments:z.record(z.string(),z.union([z.string(),z.number()])),reason:z.string(),
  status:z.enum(['PENDING_APPROVAL','APPLIED','REJECTED','FAILED']),status_label:z.string(),
  failure_reason:z.string().nullish(),requested_by:z.string().nullable(),
  approval_request_id:z.string().nullable(),applied_at:z.string().nullable(),
})
const dairySettings=z.object({
  set_up:z.boolean(),buyers:z.array(named),
  settings:z.object({
    buyer:named,sessions:z.array(z.string()),grades:z.array(z.string()),rejection_reasons:z.array(z.string()),
    supply_credit_limit_percent:z.string(),recovery_order:z.array(z.string()),late_entry_days:z.number(),
  }).nullable(),
  warnings:z.record(z.string(),z.string()),
  can:z.object({record:z.boolean(),price:z.boolean(),settings:z.boolean(),supplies:z.boolean()}).optional(),
})
const centre=z.object({id:uid,name:z.string(),location:z.string(),is_active:z.boolean()})
const milkRecord=z.object({
  id:uid,membership_id:uid,member_number:z.string(),farmer:z.string(),centre:named,date:z.string(),session:z.string(),
  accepted_litres:litres,rejected_litres:litres,rejection_reason:z.string(),grade:z.string(),
  butterfat_percent:z.string().nullable(),density:z.string().nullable(),
  unit_price:z.string(),value:z.string(),fee_amount:z.string(),paid:z.boolean(),
})
const supplyItem=z.object({
  id:uid,name:z.string(),unit:z.string(),sale_price:z.string(),stock_on_hand:z.string(),reorder_level:z.string(),
  is_active:z.boolean(),low:z.boolean(),
})
const supplyCredit=z.object({id:uid,item:z.string(),quantity:z.string(),amount:z.string(),outstanding:z.string(),status:z.string(),date:z.string()})
const movement=z.object({
  id:uid,kind:z.string(),kind_label:z.string(),quantity_change:z.string(),stock_after:z.string(),
  unit_price:z.string().nullable(),member_number:z.string().nullable(),note:z.string(),by:z.string().nullable(),at:z.string(),
})
const dairySummary=z.object({
  date:z.string(),
  today:z.object({accepted_litres:litres,rejected_litres:litres,farmers:z.number(),
    by_centre:z.record(z.string(),z.record(z.string(),z.object({accepted:z.string(),rejected:z.string()})))}),
  month:z.object({from:z.string(),accepted_litres:litres,rejected_litres:litres,rejected_percent:z.string(),
    milk_value:z.string(),fees:z.string(),farmers:z.number()}),
  price:dairyPrice.nullable(),pending_price:dairyPrice.nullable(),supplies_owed:z.string(),
  low_stock:z.array(z.object({id:uid,name:z.string(),unit:z.string(),stock_on_hand:z.string(),reorder_level:z.string()})),
})
export type DairySettings=z.infer<typeof dairySettings>
export type DairyPrice=z.infer<typeof dairyPrice>
export type MilkRecord=z.infer<typeof milkRecord>
export type SupplyItem=z.infer<typeof supplyItem>
export type DairySummary=z.infer<typeof dairySummary>
export type MilkRow={member_number:string;accepted_litres:string;rejected_litres?:string;rejection_reason?:string;grade?:string;butterfat_percent?:string;density?:string}
export type DairySettingsChange=Partial<{buyer_id:string;sessions:string[];grades:string[];rejection_reasons:string[];supply_credit_limit_percent:string;recovery_order:string[];late_entry_days:number}>
export type MilkRowError={row:number|null;member_number?:string|null;detail:string;error_code:string}
/** Row problems from a refused session sheet (error_code ROWS_INVALID). */
export const milkRowErrors=(error:unknown):MilkRowError[]=>{
  const found=(error as {details?:{errors?:unknown}})?.details?.errors
  return Array.isArray(found)?found as MilkRowError[]:[]
}
const dairyBase='/dairy/'
export const dairy={
  setup:async()=>dairySettings.parse(await apiCall('GET',dairyBase+'setup/')),
  start:async(body:{buyer_id?:string;buyer_name?:string})=>dairySettings.parse(await apiCall('POST',dairyBase+'setup/',body)),
  changeSettings:async(body:DairySettingsChange)=>dairySettings.parse(await apiCall('PATCH',dairyBase+'settings/',body)),
  centres:async()=>z.object({centres:z.array(centre)}).parse(await apiCall('GET',dairyBase+'centres/')).centres,
  addCentre:async(body:{name:string;location?:string})=>centre.parse(await apiCall('POST',dairyBase+'centres/',{...body,name:required(body.name)})),
  changeCentre:async(key:string,body:{name?:string;location?:string;is_active?:boolean})=>centre.parse(await apiCall('PATCH',dairyBase+'centres/'+id(key)+'/',body)),
  prices:async()=>z.object({current:dairyPrice.nullable(),history:z.array(dairyPrice),warning:z.string()}).parse(await apiCall('GET',dairyBase+'prices/')),
  changePrice:async(body:{price_per_litre:string;fee_per_litre?:string;grade_adjustments?:Record<string,string>;effective_from?:string;reason:string},code?:string)=>
    dairyPrice.extend({error_code:z.string().optional()}).parse(await apiCall('POST',dairyBase+'prices/',{...body,reason:why(body.reason),...(code?{code}:{})})),
  collections:async(params:{date?:string;from?:string;to?:string;centre?:string;session?:string;member?:string}={})=>
    z.object({collections:z.array(milkRecord)}).parse(await apiCall('GET',dairyBase+'collections/',undefined,{params})).collections,
  recordSession:async(body:{centre_id:string;date:string;session:string;rows:MilkRow[]})=>
    z.object({recorded:z.number(),collections:z.array(milkRecord)}).parse(await apiCall('POST',dairyBase+'collections/',{...body,centre_id:id(body.centre_id),date:day.parse(body.date)})),
  correct:async(key:string,body:Partial<MilkRow>&{reason:string})=>milkRecord.parse(await apiCall('PATCH',dairyBase+'collections/'+id(key)+'/',{...body,reason:why(body.reason)})),
  removeRecord:async(key:string,reason:string)=>{await apiCall('POST',dairyBase+'collections/'+id(key)+'/remove/',reasoned(reason))},
  supplies:async()=>z.object({items:z.array(supplyItem),warnings:z.record(z.string(),z.string())}).parse(await apiCall('GET',dairyBase+'supplies/')),
  addItem:async(body:{name:string;unit:string;sale_price:string;reorder_level?:string})=>supplyItem.parse(await apiCall('POST',dairyBase+'supplies/',body)),
  changeItem:async(key:string,body:Partial<{name:string;unit:string;sale_price:string;reorder_level:string;is_active:boolean}>)=>supplyItem.parse(await apiCall('PATCH',dairyBase+'supplies/'+id(key)+'/',body)),
  receive:async(key:string,quantity:string,note='')=>supplyItem.parse(await apiCall('POST',dairyBase+'supplies/'+id(key)+'/receive/',{quantity,note})),
  count:async(key:string,counted:string,reason:string)=>supplyItem.parse(await apiCall('POST',dairyBase+'supplies/'+id(key)+'/count/',{counted,reason:why(reason)})),
  sellOnCredit:async(key:string,member_number:string,quantity:string)=>supplyCredit.parse(await apiCall('POST',dairyBase+'supplies/'+id(key)+'/sell/',{kind:'CREDIT',member_number:required(member_number),quantity})),
  sellForCash:async(key:string,quantity:string,note='')=>supplyItem.parse(await apiCall('POST',dairyBase+'supplies/'+id(key)+'/sell/',{kind:'CASH',quantity,note})),
  movements:async(key:string)=>z.object({movements:z.array(movement)}).parse(await apiCall('GET',dairyBase+'supplies/'+id(key)+'/movements/')).movements,
  farmer:async(membership:string)=>z.object({
    membership_id:uid,member_number:z.string(),name:z.string(),milk_value_30_days:z.string(),supplies_owed:z.string(),
    credit_limit:z.string().nullable(),credit_room:z.string().nullable(),credits:z.array(supplyCredit),
  }).parse(await apiCall('GET',dairyBase+'farmers/'+id(membership)+'/')),
  summary:async(date?:string)=>dairySummary.parse(await apiCall('GET',dairyBase+'summary/',undefined,{params:date?{date}:{}})),
  mine:async(sacco:string,month?:string)=>z.object({
    month:z.string(),records:z.array(milkRecord),
    totals:z.object({accepted:z.string(),rejected:z.string(),value:z.string(),fees:z.string()}),
    price:dairyPrice.nullable(),supplies_owed:z.string(),credits:z.array(supplyCredit),
  }).parse(await apiCall('GET',dairyBase+'mine/',undefined,{saccoId:id(sacco),params:month?{month:period(month)}:{}})),
}

// F-21: coffee (cherry weighed through a season, paid per kg in rounds).
const coffeeSettings=z.object({
  set_up:z.boolean(),buyers:z.array(named),
  settings:z.object({buyer:named,grades:z.array(z.string()),min_farmer_share_percent:z.string().nullable(),late_entry_days:z.number()}).nullable(),
  warnings:z.record(z.string(),z.string()),
  can:z.object({record:z.boolean(),rate:z.boolean(),settings:z.boolean()}).optional(),
})
const coffeeSeason=z.object({
  id:uid,name:z.string(),starts_on:z.string(),status:z.enum(['OPEN','CLOSED']),status_label:z.string(),closed_on:z.string().nullable(),
  sale_proceeds:z.string().nullable(),costs:z.string().nullable(),paid_to_farmers:z.string(),farmer_share_percent:z.string().nullable(),
  kg:z.string(),farmers:z.number(),by_grade:z.record(z.string(),z.object({kg:z.string(),farmers:z.number()})),
})
const payRound=z.object({
  id:uid,season_id:uid,grade:z.string(),number:z.number(),rate_per_kg:z.string(),is_final:z.boolean(),total_kg:z.string(),
  total_value:z.string(),farmers:z.number(),reason:z.string(),status:z.enum(['PENDING_APPROVAL','APPLIED','REJECTED','FAILED']),
  status_label:z.string(),failure_reason:z.string(),requested_by:z.string().nullable(),approval_request_id:z.string().nullable(),applied_at:z.string().nullable(),
})
const roundPreview=z.object({
  season:z.string(),grade:z.string(),rate_per_kg:z.string(),farmers:z.number(),total_kg:z.string(),total_value:z.string(),
  paid_before:z.string(),paid_after:z.string(),rate_paid_before:z.string(),next_round:z.number(),is_final:z.boolean(),
  sale_proceeds:z.string().nullable(),farmer_share_after:z.string().nullable(),
  problems:z.array(z.object({error_code:z.string(),detail:z.string()})),
})
const weighing=z.object({
  id:uid,season:z.string(),factory:named,membership_id:uid,member_number:z.string(),farmer:z.string(),date:z.string(),
  grade:z.string(),kg:z.string(),note:z.string(),
})
const coffeeSummary=z.object({
  date:z.string(),today:z.object({kg:z.string(),farmers:z.number(),by_factory:z.array(z.object({factory:z.string(),kg:z.string(),farmers:z.number()}))}),
  season:coffeeSeason.nullable(),pending_round:payRound.nullable(),warnings:z.record(z.string(),z.string()),
})
export type CoffeeSettings=z.infer<typeof coffeeSettings>
export type CoffeeSeason=z.infer<typeof coffeeSeason>
export type PayRound=z.infer<typeof payRound>
export type RoundPreview=z.infer<typeof roundPreview>
export type Weighing=z.infer<typeof weighing>
export type WeighingRow={member_number:string;grade:string;kg:string;note?:string}
const coffeeBase='/coffee/'
type RoundAsk={grade:string;rate_per_kg:string;is_final?:boolean}
export const coffee={
  setup:async()=>coffeeSettings.parse(await apiCall('GET',coffeeBase+'setup/')),
  start:async(body:{buyer_id?:string;buyer_name?:string})=>coffeeSettings.parse(await apiCall('POST',coffeeBase+'setup/',body)),
  changeSettings:async(body:Partial<{buyer_id:string;grades:string[];min_farmer_share_percent:string|null;late_entry_days:number}>)=>
    coffeeSettings.parse(await apiCall('PATCH',coffeeBase+'settings/',body)),
  factories:async()=>z.object({factories:z.array(centre)}).parse(await apiCall('GET',coffeeBase+'factories/')).factories,
  addFactory:async(body:{name:string;location?:string})=>centre.parse(await apiCall('POST',coffeeBase+'factories/',{...body,name:required(body.name)})),
  changeFactory:async(key:string,body:{name?:string;location?:string;is_active?:boolean})=>centre.parse(await apiCall('PATCH',coffeeBase+'factories/'+id(key)+'/',body)),
  seasons:async()=>z.object({seasons:z.array(coffeeSeason)}).parse(await apiCall('GET',coffeeBase+'seasons/')).seasons,
  openSeason:async(name:string,starts_on:string)=>coffeeSeason.parse(await apiCall('POST',coffeeBase+'seasons/',{name:required(name),starts_on:day.parse(starts_on)})),
  closeSeason:async(key:string)=>coffeeSeason.parse(await apiCall('POST',coffeeBase+'seasons/'+id(key)+'/close/')),
  recordSales:async(key:string,body:{sale_proceeds:string;costs?:string;reason:string})=>
    coffeeSeason.parse(await apiCall('POST',coffeeBase+'seasons/'+id(key)+'/sales/',{...body,reason:why(body.reason)})),
  rounds:async(key:string)=>z.object({rounds:z.array(payRound),warning:z.string()}).parse(await apiCall('GET',coffeeBase+'seasons/'+id(key)+'/rounds/')),
  preview:async(key:string,body:RoundAsk)=>roundPreview.parse(await apiCall('POST',coffeeBase+'seasons/'+id(key)+'/rounds/preview/',body)),
  askRound:async(key:string,body:RoundAsk&{reason:string},code?:string)=>payRound.extend({error_code:z.string().optional()}).parse(
    await apiCall('POST',coffeeBase+'seasons/'+id(key)+'/rounds/',{...body,reason:why(body.reason),...(code?{code}:{})})),
  weighings:async(params:{season?:string;date?:string;factory?:string;member?:string}={})=>
    z.object({weighings:z.array(weighing)}).parse(await apiCall('GET',coffeeBase+'weighings/',undefined,{params})).weighings,
  weigh:async(body:{factory_id:string;date:string;rows:WeighingRow[]})=>
    z.object({recorded:z.number()}).parse(await apiCall('POST',coffeeBase+'weighings/',{...body,factory_id:id(body.factory_id),date:day.parse(body.date)})),
  correct:async(key:string,body:{kg?:string;grade?:string;note?:string;reason:string})=>weighing.parse(await apiCall('PATCH',coffeeBase+'weighings/'+id(key)+'/',{...body,reason:why(body.reason)})),
  removeWeighing:async(key:string,reason:string)=>{await apiCall('POST',coffeeBase+'weighings/'+id(key)+'/remove/',reasoned(reason))},
  summary:async(date?:string)=>coffeeSummary.parse(await apiCall('GET',coffeeBase+'summary/',undefined,{params:date?{date}:{}})),
  mine:async(sacco:string)=>z.object({seasons:z.array(z.object({
    id:uid,name:z.string(),status:z.string(),kg_by_grade:z.record(z.string(),z.string()),
    payments:z.array(z.object({grade:z.string(),round:z.number(),is_final:z.boolean(),rate_per_kg:z.string(),amount:z.string(),paid_on:z.string().nullable()})),
    weighings:z.array(z.object({date:z.string(),factory:z.string(),grade:z.string(),kg:z.string()})),
  }))}).parse(await apiCall('GET',coffeeBase+'mine/',undefined,{saccoId:id(sacco)})),
}

// F-26: the branch cash counter (tills, cash at the counter, branch vaults).
const money2=z.string().regex(/^-?\d+\.\d{2}$/)
const shortBranch=z.object({id:uid,code:z.string(),name:z.string()})
const counterRow=z.object({
  id:uid,kind:z.enum(['DEPOSIT','WITHDRAWAL']),kind_label:z.string(),amount:money2,fee:money2.default('0.00'),
  status:z.enum(['COMPLETED','PENDING_APPROVAL','REJECTED','CANCELLED']),status_label:z.string(),receipt_number:z.string(),
  member_number:z.string().nullable(),member_name:z.string().nullable(),account_type:z.string().nullable(),
  depositor_name:z.string(),narrative:z.string(),approval_request_id:uid.nullable(),branch:shortBranch,
  business_date:z.string(),created_at:z.string(),
})
const till=z.object({
  id:uid,branch:shortBranch,till_number:z.number(),teller:z.object({id:z.string(),name:z.string().nullable()}),
  opened_by:z.string().nullable(),business_date:z.string(),status:z.enum(['OPEN','CLOSED']),
  opening_float:money2,float_added:money2,float_returned:money2,cash_in:money2,cash_out:money2,expected_cash:money2,
  counted_cash:money2.nullable(),variance:money2.nullable(),variance_status:z.enum(['NONE','OPEN','RESOLVED']),
  variance_note:z.string(),pending_withdrawals:z.number(),opened_at:z.string(),closed_at:z.string().nullable(),
  transactions:z.array(counterRow).optional(),
  moves:z.array(z.object({kind:z.string(),kind_label:z.string(),amount:money2,by:z.string().nullable(),at:z.string()})).optional(),
})
const tellerWarnings=z.record(z.string(),z.string())
const counterAccount=z.object({
  membership_id:uid,member_number:z.string().nullable(),name:z.string().nullable(),status:z.string(),status_label:z.string(),
  home_branch:shortBranch.nullable(),
  accounts:z.array(z.object({saving_id:uid,type:z.string(),status:z.string(),balance:money2,available:money2,
    can_deposit:z.boolean(),can_withdraw:z.boolean()})),
})
const vaultMove=z.object({
  id:uid,branch:shortBranch,kind:z.enum(['BANK_TO_VAULT','VAULT_TO_BANK']),kind_label:z.string(),amount:money2,
  bank_reference:z.string(),note:z.string(),status:z.string(),status_label:z.string(),requested_by:z.string().nullable(),
  approval_request_id:uid.nullable(),created_at:z.string(),
})
export type CounterRow=z.infer<typeof counterRow>
export type Till=z.infer<typeof till>
export type CounterAccount=z.infer<typeof counterAccount>
export type VaultMoveRow=z.infer<typeof vaultMove>
const tellerBase='/teller/'
const cashAmount=(value:string)=>z.string().trim().regex(/^\d+(\.\d{1,2})?$/,'Enter an amount, for example 1500 or 1500.50').parse(value.replace(/,/g,''))
export const teller={
  myTill:async()=>z.object({till:till.nullable(),withdrawals_enabled:z.boolean(),warnings:tellerWarnings})
    .parse(await apiCall('GET',tellerBase+'my-till/')),
  findMember:async(q:string)=>z.array(counterAccount).parse(await apiCall('GET',tellerBase+'accounts/',undefined,{params:{q:required(q)}})),
  deposit:async(body:{saving_id:string;amount:string;idempotency_key:string;depositor_name?:string;depositor_id_number?:string;narrative?:string})=>
    counterRow.parse(await apiCall('POST',tellerBase+'deposits/',{...body,saving_id:id(body.saving_id),amount:cashAmount(body.amount)})),
  withdraw:async(body:{saving_id:string;amount:string;idempotency_key:string;id_checked:boolean;narrative?:string},code?:string)=>
    counterRow.parse(await apiCall('POST',tellerBase+'withdrawals/',{...body,saving_id:id(body.saving_id),amount:cashAmount(body.amount),
      ...(code?{verification_code:code}:{})})),
  tills:async(params:{date?:string;branch_id?:string}={})=>z.object({
    tills:z.array(till),branches:z.array(shortBranch.extend({vault_balance:money2})),
    can:z.object({supervise:z.boolean(),vault:z.boolean(),transact:z.boolean()}),warnings:tellerWarnings,
  }).parse(await apiCall('GET',tellerBase+'tills/',undefined,{params})),
  till:async(key:string)=>till.parse(await apiCall('GET',tellerBase+'tills/'+id(key)+'/')),
  openTill:async(body:{branch_id:string;teller_id:string;opening_float:string})=>
    till.parse(await apiCall('POST',tellerBase+'tills/',{branch_id:id(body.branch_id),teller_id:id(body.teller_id),opening_float:cashAmount(body.opening_float)})),
  moveCash:async(key:string,body:{kind:'TOP_UP'|'DROP';amount:string})=>
    till.parse(await apiCall('POST',tellerBase+'tills/'+id(key)+'/cash/',{...body,amount:cashAmount(body.amount)})),
  closeTill:async(key:string,counted_cash:string)=>
    till.parse(await apiCall('POST',tellerBase+'tills/'+id(key)+'/close/',{counted_cash:cashAmount(counted_cash)})),
  explain:async(key:string,note:string)=>till.parse(await apiCall('POST',tellerBase+'tills/'+id(key)+'/explain/',{note:required(note)})),
  tellers:async()=>z.array(z.object({id:uid,name:z.string().nullable(),has_open_till:z.boolean()})).parse(await apiCall('GET',tellerBase+'tellers/')),
  vaultMoves:async()=>z.array(vaultMove).parse(await apiCall('GET',tellerBase+'vault-moves/')),
  askVaultMove:async(body:{branch_id:string;kind:'BANK_TO_VAULT'|'VAULT_TO_BANK';amount:string;bank_reference:string;note?:string},code?:string)=>
    vaultMove.parse(await apiCall('POST',tellerBase+'vault-moves/',{...body,branch_id:id(body.branch_id),amount:cashAmount(body.amount),
      bank_reference:required(body.bank_reference),...(code?{verification_code:code}:{})})),
}

// F-27: salary processing - an employer's salary file paid into members' FOSA accounts.
const salaryCounts=z.object({ready:z.number(),problem:z.number(),set_aside:z.number(),posted:z.number()})
const salaryAmounts=z.object({ready:money2,problem:money2,set_aside:money2,posted:money2})
const salaryLine=z.object({
  id:uid,row_number:z.number(),payroll_number:z.string(),name_on_file:z.string(),amount:money2,
  status:z.enum(['READY','PROBLEM','SET_ASIDE','POSTED']),status_label:z.string(),problem:z.string(),
  member_number:z.string().nullable(),member_name:z.string().nullable(),
  swept:money2.optional(),
  sweep_items:z.array(z.object({kind:z.enum(['LOAN','BOSA','SHARE_CAPITAL']),kind_label:z.string(),wanted:money2,amount:money2,
    status:z.enum(['TAKEN','SKIPPED']),note:z.string()})).optional(),
})
const salaryRun=z.object({
  id:uid,employer:named,period:z.string(),bank_reference:z.string(),amount_received:money2,file_name:z.string(),
  status:z.enum(['DRAFT','PENDING_APPROVAL','POSTED','REJECTED','CANCELLED']),status_label:z.string(),
  file_total:money2,difference:money2,counts:salaryCounts,amounts:salaryAmounts,approval_request_id:uid.nullable(),
  created_by:z.string().nullable(),created_at:z.string(),posted_at:z.string().nullable(),
  lines:z.array(salaryLine).optional(),warnings:z.record(z.string(),z.string()).optional(),
  sweep:z.boolean().default(false),swept_total:money2.optional(),
})
// F-28: the salary sweep - what members owe is taken from each salary, leaving them their share.
const sweepPlanItem=z.object({kind:z.enum(['LOAN','BOSA','SHARE_CAPITAL']),label:z.string(),wanted:money2,amount:money2,note:z.string()})
const sweepPreview=z.object({
  sweep:z.boolean(),warning:z.string().optional(),keep_percent:money2.optional(),total_to_take:money2,
  lines:z.array(z.object({line_id:uid,payroll_number:z.string(),name_on_file:z.string(),amount:money2,room:money2,
    to_take:money2,keeps:money2,items:z.array(sweepPlanItem)})),
})
const sweepInstruction=z.object({
  id:uid,member_number:z.string(),member_name:z.string(),destination:z.enum(['BOSA','SHARE_CAPITAL']),destination_label:z.string(),
  amount:money2,consent_reference:z.string(),status:z.enum(['ACTIVE','ENDED']),created_at:z.string(),
  ended_at:z.string().nullable(),end_reason:z.string(),
})
export type SalaryRun=z.infer<typeof salaryRun>
export type SalaryLine=z.infer<typeof salaryLine>
export type SweepPreview=z.infer<typeof sweepPreview>
export type SweepInstruction=z.infer<typeof sweepInstruction>
// F-30: an overdraft facility approved once; each draw is a short loan paid into FOSA.
const overdraftStatuses=['PENDING_APPROVAL','ACTIVE','REJECTED','CANCELLED','ENDED'] as const
export type OverdraftStatus=typeof overdraftStatuses[number]
const overdraftFacility=z.object({
  id:uid,member_number:z.string(),member_name:z.string(),loan_type:named,limit:money2,owed:money2,available:money2,
  expires_on:z.string(),consent_reference:z.string(),status:z.enum(overdraftStatuses),status_label:z.string(),
  approval_request_id:uid.nullable(),created_at:z.string(),approved_at:z.string().nullable(),end_reason:z.string(),
  draws:z.array(z.object({id:uid,amount:money2,channel:z.enum(['STAFF','MEMBER']),created_at:z.string(),loan_id:uid,
    loan_status:z.string(),outstanding:money2})).optional(),
})
const overdraftDrawn=z.object({draw_id:uid,amount:money2,facility:overdraftFacility})
export type OverdraftFacility=z.infer<typeof overdraftFacility>
const myAdvance=z.object({
  enabled:z.boolean(),eligible:z.boolean(),reason:z.string(),reason_code:z.string().default(''),
  salaries_needed:z.number(),salaries_counted:z.number(),limit_percent:money2,average_salary:money2,
  limit:money2,already_owed:money2,available:money2,
  products:z.array(z.object({id:uid,name:z.string(),interest_rate:money2,max_term_months:z.number(),
    min_amount:money2,max_amount:money2.nullable(),pays_into_fosa:z.boolean(),requires_guarantors:z.boolean()})),
  open:z.array(z.object({loan_id:uid,product:z.string(),amount:money2,outstanding:money2,status:z.string(),
    status_label:z.string(),applied_on:z.string()})),
})
export type MyAdvance=z.infer<typeof myAdvance>
const salaryBase='/salary/runs/'
export const salary={
  runs:async()=>z.object({runs:z.array(salaryRun),employers:z.array(named),can_prepare:z.boolean(),warnings:z.record(z.string(),z.string()),
    can_manage_sweep:z.boolean().default(false),sweep_available:z.boolean().default(false),keep_percent:money2.optional(),
    overdrafts_available:z.boolean().default(false),can_manage_overdraft:z.boolean().default(false)})
    .parse(await apiCall('GET',salaryBase)),
  run:async(key:string)=>salaryRun.parse(await apiCall('GET',salaryBase+id(key)+'/')),
  upload:async(body:{employer_id:string;period:string;bank_reference:string;amount_received:string;file:File;sweep?:boolean})=>{
    const form=new FormData()
    form.append('employer_id',id(body.employer_id))
    form.append('period',period(body.period))
    form.append('bank_reference',required(body.bank_reference))
    form.append('amount_received',cashAmount(body.amount_received))
    form.append('file',body.file)
    form.append('sweep',body.sweep===false?'false':'true')
    return salaryRun.parse(await apiCall('POST',salaryBase,form))
  },
  match:async(run:string,line:string,member_number:string)=>
    salaryRun.parse(await apiCall('POST',salaryBase+id(run)+'/lines/'+id(line)+'/match/',{member_number:required(member_number)})),
  setAside:async(run:string,line:string,reason:string)=>
    salaryRun.parse(await apiCall('POST',salaryBase+id(run)+'/lines/'+id(line)+'/set-aside/',{reason:required(reason)})),
  submit:async(run:string,code?:string)=>salaryRun.parse(await apiCall('POST',salaryBase+id(run)+'/submit/',code?{verification_code:code}:{})),
  cancel:async(run:string)=>salaryRun.parse(await apiCall('POST',salaryBase+id(run)+'/cancel/')),
  sweepPreview:async(run:string)=>sweepPreview.parse(await apiCall('GET',salaryBase+id(run)+'/sweep-preview/')),
  instructions:async(status:'ACTIVE'|'ENDED'='ACTIVE')=>z.object({instructions:z.array(sweepInstruction)})
    .parse(await apiCall('GET','/salary/sweep/instructions/?status='+status)).instructions,
  setInstruction:async(body:{member_number:string;destination:'BOSA'|'SHARE_CAPITAL';amount:string;consent_reference:string})=>
    sweepInstruction.parse(await apiCall('POST','/salary/sweep/instructions/',{member_number:required(body.member_number),
      destination:body.destination,amount:cashAmount(body.amount),consent_reference:required(body.consent_reference)})),
  endInstruction:async(key:string,reason:string)=>
    sweepInstruction.parse(await apiCall('POST','/salary/sweep/instructions/'+id(key)+'/end/',{reason:required(reason)})),
  // F-30: overdrafts on FOSA accounts.
  overdrafts:async(status?:OverdraftStatus)=>z.object({facilities:z.array(overdraftFacility),warning:z.string()})
    .parse(await apiCall('GET','/salary/overdrafts/'+(status?'?status='+status:''))),
  overdraft:async(key:string)=>overdraftFacility.parse(await apiCall('GET','/salary/overdrafts/'+id(key)+'/')),
  askOverdraft:async(body:{member_number:string;loan_type_id:string;limit:string;expires_on:string;consent_reference:string},code?:string)=>
    overdraftFacility.parse(await apiCall('POST','/salary/overdrafts/',{member_number:required(body.member_number),
      loan_type_id:id(body.loan_type_id),limit:cashAmount(body.limit),expires_on:required(body.expires_on),
      consent_reference:required(body.consent_reference),...(code?{verification_code:code}:{})})),
  endOverdraft:async(key:string,reason:string)=>
    overdraftFacility.parse(await apiCall('POST','/salary/overdrafts/'+id(key)+'/end/',{reason:required(reason)})),
  /** One key per user action, reused on retry (generateIdempotencyKey). */
  drawOverdraft:async(key:string,amount:string,idempotencyKey:string)=>
    overdraftDrawn.parse(await apiCall('POST','/salary/overdrafts/'+id(key)+'/draw/',{amount:cashAmount(amount)},{idempotencyKey})),
  /** Member app: the member's own overdraft in one SACCO. */
  myOverdraft:async(sacco:string)=>z.object({enabled:z.boolean(),facility:overdraftFacility.nullable()})
    .parse(await apiCall('GET','/salary/overdraft/mine/',undefined,{saccoId:id(sacco)})),
  drawMyOverdraft:async(sacco:string,amount:string,idempotencyKey:string)=>
    overdraftDrawn.parse(await apiCall('POST','/salary/overdraft/mine/draw/',{amount:cashAmount(amount)},{saccoId:id(sacco),idempotencyKey})),
  /** F-29: the member's own salary advance limit, the products, and advances still open.
   *  The member applies through api.loans.apply with one of the products. */
  myAdvance:async(sacco:string)=>myAdvance.parse(await apiCall('GET','/salary/advance/mine/',undefined,{saccoId:id(sacco)})),
  /** F-33: the member's own standing deductions and what was taken from recent salaries. */
  mySweep:async(sacco:string)=>z.object({enabled:z.boolean(),keep_percent:money2,
    instructions:z.array(z.object({id:uid,destination:z.string(),destination_label:z.string(),amount:money2,since:z.string()})),
    recent:z.array(z.object({period:z.string(),kind:z.string(),kind_label:z.string(),wanted:money2,amount:money2,
      status:z.enum(['TAKEN','SKIPPED']),status_label:z.string(),note:z.string()}))})
    .parse(await apiCall('GET','/salary/sweep/mine/',undefined,{saccoId:id(sacco)})),
}

// F-33: the member's own fixed deposits and what happens when each term ends.
export const ON_MATURITY=['HOLD','ROLL_OVER','PAY_TO_FOSA'] as const
export type OnMaturity=typeof ON_MATURITY[number]
const myDeposit=z.object({id:uid,product:z.string(),rate:money2,balance:money2,subscribed_at:z.string(),locked_until:z.string(),
  on_maturity:z.enum(ON_MATURITY),on_maturity_label:z.string(),rollovers:z.number(),can_pay_to_fosa:z.boolean()})
export type MyDeposit=z.infer<typeof myDeposit>
export const myDeposits={
  list:async(sacco:string)=>z.object({deposits:z.array(myDeposit)})
    .parse(await apiCall('GET','/finance/my-deposits/',undefined,{saccoId:id(sacco)})),
  setMaturity:async(sacco:string,key:string,on_maturity:OnMaturity)=>
    myDeposit.parse(await apiCall('POST','/finance/my-deposits/'+id(key)+'/maturity/',{on_maturity:z.enum(ON_MATURITY).parse(on_maturity)},{saccoId:id(sacco)})),
}

// F-32: the SACCO's own fee tariffs.
export const FEE_CHARGES=['COUNTER_CASH_WITHDRAWAL','COUNTER_CASH_DEPOSIT'] as const
export type FeeCharge=typeof FEE_CHARGES[number]
const feeCharge=z.enum(FEE_CHARGES)
const feeBand=z.object({up_to:money2.nullable(),flat:money2,percent:money2,min:money2.nullable(),max:money2.nullable()})
export type FeeBand=z.infer<typeof feeBand>
export type FeeBandInput={up_to:string;flat:string;percent:string;min:string;max:string}
const feeTariff=z.object({
  id:uid,charge:feeCharge,charge_label:z.string(),bands:z.array(feeBand),description:z.string(),effective_from:z.string(),
  status:z.enum(['PENDING_APPROVAL','APPROVED','REJECTED','CANCELLED']),status_label:z.string(),board_reference:z.string(),
  note:z.string(),requested_by:z.string().nullable(),approved_by:z.string().nullable(),approved_at:z.string().nullable(),
  approval_request_id:uid.nullable(),
})
export type FeeTariff=z.infer<typeof feeTariff>
const feeChargeRow=z.object({charge:feeCharge,label:z.string(),explanation:z.string(),current:feeTariff.nullable(),
  upcoming:z.array(feeTariff),pending:feeTariff.nullable(),history:z.array(feeTariff)})
export type FeeChargeRow=z.infer<typeof feeChargeRow>
const optionalAmount=(value:string)=>value.trim()===''?null:cashAmount(value)
const bandBody=(band:FeeBandInput)=>({up_to:optionalAmount(band.up_to),flat:optionalAmount(band.flat)??'0',
  percent:optionalAmount(band.percent)??'0',min:optionalAmount(band.min),max:optionalAmount(band.max)})
export const fees={
  tariffs:async()=>z.object({charges:z.array(feeChargeRow),warning:z.string(),can_request:z.boolean()})
    .parse(await apiCall('GET','/fees/tariffs/')),
  /** An empty band list means "no fee". A second person approves. */
  askTariff:async(body:{charge:FeeCharge;bands:FeeBandInput[];effective_from:string;board_reference:string;note?:string},code?:string)=>
    feeTariff.parse(await apiCall('POST','/fees/tariffs/',{charge:feeCharge.parse(body.charge),bands:body.bands.map(bandBody),
      effective_from:required(body.effective_from),board_reference:required(body.board_reference),note:body.note??'',
      ...(code?{verification_code:code}:{})})),
  quote:async(charge:FeeCharge,amount:string)=>z.object({charge:feeCharge,amount:money2,fee:money2})
    .parse(await apiCall('GET','/fees/quote/',undefined,{params:{charge,amount:cashAmount(amount)}})),
  published:async(sacco:string)=>z.object({fees:z.array(z.object({charge:feeCharge,label:z.string(),explanation:z.string(),
    now:z.string(),coming:z.array(z.object({from:z.string(),description:z.string()}))}))})
    .parse(await apiCall('GET','/fees/published/',undefined,{saccoId:id(sacco)})),
}

// F-37: Intelligence add-on modules. Each is off until SaccoSphere switches it
// on for the SACCO; figures are worked out nightly and read here.
// F-41: INSIGHT, FORESIGHT and FULL are packs of modules, priced by member-count band.
export const INTELLIGENCE_MODULES=['PORTFOLIO','RISK','TREASURY','MEMBER','INSTITUTIONAL','NETWORK','ADMIN_AI','INSIGHT','FORESIGHT','FULL'] as const
export type IntelligenceModule=typeof INTELLIGENCE_MODULES[number]
export const INTELLIGENCE_PACKS=['INSIGHT','FORESIGHT','FULL'] as const
const intelModule=z.enum(INTELLIGENCE_MODULES)
const pctStr=z.string().regex(/^-?\d+\.\d{2}$/)
const priceBand=z.object({slot:z.number().int(),max_members:z.number().int().nullable(),monthly_fee:money2.nullable(),is_placeholder:z.boolean()})
const intelPrice=z.object({monthly_fee:money2.nullable(),is_placeholder:z.boolean(),effective_from:z.string().nullable(),
  by_member_count:z.boolean().default(false),bands:z.array(priceBand).default([])})
const firstInvoice=z.object({id:uid,number:z.string(),total_amount:money2,status:z.string(),due_date:z.string()})
const moduleRequest=z.object({
  id:uid,sacco:z.object({id:uid,name:z.string()}),module:intelModule,label:z.string(),action:z.enum(['ON','OFF']),
  action_label:z.string(),status:z.enum(['PENDING','PAYMENT','APPROVED','REJECTED','CANCELLED']),status_label:z.string(),
  price_shown:money2.nullable(),price_was_placeholder:z.boolean(),note:z.string(),requested_by:z.string().nullable(),
  requested_at:z.string(),decided_by:z.string().nullable(),decided_at:z.string().nullable(),decision_note:z.string(),
  agreed_monthly_fee:money2.nullable(),
  // F-41: the first invoice; the add-on starts once it is marked paid.
  invoice:firstInvoice.nullable().default(null),payment_reference_given:z.string().default(''),
  payment_reported_at:z.string().nullable().default(null),payment_notice:z.string().default(''),
})
export type ModuleRequest=z.infer<typeof moduleRequest>
const intelModuleRow=z.object({
  code:intelModule,slug:z.string(),label:z.string(),description:z.string(),enabled:z.boolean(),reason:z.string().nullable(),
  held:z.boolean(),price:intelPrice,sacco_only:z.boolean(),
  last_run:z.object({business_date:z.string(),finished_at:z.string().nullable()}).nullable(),warning:z.string().nullable(),
  open_request:moduleRequest.nullable().default(null),blocked:z.boolean().default(false),
  is_pack:z.boolean().default(false),modules:z.array(z.string()).default([]),offered:z.boolean().default(true),
  covered_by:z.string().nullable().default(null),payment_notice:z.string().default(''),
})
export type IntelligenceModuleRow=z.infer<typeof intelModuleRow>
const group=z.object({name:z.string(),loans:z.number(),balance:money2,par30_pct:pctStr,npl_pct:pctStr})
export const portfolioData=z.object({
  as_of:z.string(),totals:group,by_product:z.array(group),by_branch:z.array(group).optional(),
  vintages:z.array(z.object({month:z.string(),loans:z.number(),paid_out:money2,late_30_pct_after:z.record(z.string(),pctStr.nullable())})),
  roll_rates:z.object({from_date:z.string().nullable(),to_date:z.string().nullable(),note:z.string().optional(),
    matrix:z.array(z.object({from:z.string(),loans:z.number(),to:z.record(z.string(),pctStr)}))}),
  trend:z.array(z.object({month:z.string(),balance:money2.nullable(),npl_pct:pctStr.nullable()})),
})
export const riskData=z.object({as_of:z.string(),bands:z.array(z.object({band:z.enum(['HIGH','MEDIUM','LOW']),loans:z.number(),balance:money2})),
  method:z.enum(['RULES_ONLY','RULES_AND_MODEL']),model_version:z.number().nullable()})
const treasuryWeek=z.object({week_start:z.string(),week_end:z.string(),repayments:money2,deposits:money2,maturing:money2,
  withdrawals:money2,lending:money2,closing_cash:money2,liquidity_pct:pctStr.nullable()})
export const treasuryData=z.object({as_of:z.string(),opening_cash:money2,pending_payouts:money2,member_savings:money2,
  collection_rate_pct:pctStr.nullable(),history_days:z.number(),liquidity_minimum_pct:pctStr,
  scenarios:z.array(z.object({code:z.string(),label:z.string(),weeks:z.array(treasuryWeek),first_week_short:z.string().nullable(),
    first_week_below_minimum:z.string().nullable(),closing_cash:money2})),
  // F-42: the newest uploaded bank statement, shown beside opening cash.
  bank_statement:z.object({id:uid,bank_name:z.string(),account_last4:z.string(),closing_balance:money2,as_of:z.string(),
    ledger_balance:money2.nullable(),difference:money2.nullable()}).nullable().default(null)})
export const memberData=z.object({as_of:z.string(),members:z.number(),
  segments:z.array(z.object({segment:z.string(),label:z.string(),members:z.number(),share_pct:pctStr})),
  saving_bands:z.array(z.object({band:z.string(),members:z.number()})),borrowing_bands:z.array(z.object({band:z.string(),members:z.number()})),
  trend:z.array(z.object({month:z.string(),members:z.number().nullable(),joined:z.number()}))})
const measureValue=z.union([z.number(),z.string()]).nullable()
export const institutionalData=z.object({as_of:z.string(),measures:z.array(z.object({
  code:z.string(),label:z.string(),kind:z.enum(['count','money','pct']),value:measureValue,change_month:z.string().nullable(),
  change_year:z.string().nullable(),target:z.object({value:z.string(),direction:z.enum(['AT_LEAST','AT_MOST'])}).nullable(),
  target_status:z.enum(['MET','MISSED']).nullable(),history:z.array(z.object({month:z.string(),value:measureValue}))}))})
export type PortfolioData=z.infer<typeof portfolioData>
export type RiskData=z.infer<typeof riskData>
export type TreasuryData=z.infer<typeof treasuryData>
export type MemberData=z.infer<typeof memberData>
export type InstitutionalData=z.infer<typeof institutionalData>
const intelView=<T extends z.ZodTypeAny>(data:T)=>z.object({
  module:intelModule,label:z.string(),warning:z.string().nullable(),scope:z.enum(['SACCO','BRANCHES']),
  run:z.object({business_date:z.string(),finished_at:z.string().nullable(),calculation_version:z.number()}).nullable(),
  views:z.array(z.object({branch:z.object({id:uid,name:z.string()}).nullable(),data})),
})
const intelData={PORTFOLIO:portfolioData,RISK:riskData,TREASURY:treasuryData,MEMBER:memberData,INSTITUTIONAL:institutionalData} as const
type ComputedModule=keyof typeof intelData
type IntelViewBase=z.infer<ReturnType<typeof intelView<z.ZodUnknown>>>
export type IntelligenceView<M extends ComputedModule>=Omit<IntelViewBase,'views'>&{
  views:{branch:IntelViewBase['views'][number]['branch'];data:z.infer<(typeof intelData)[M]>}[]}
const riskReason=z.object({source:z.enum(['rules','model']),points:z.number().nullable(),reason:z.string()})
const riskScore=z.object({loan_id:uid,member_number:z.string().nullable(),member_name:z.string(),branch:z.string().nullable(),
  balance:money2,score:money2,band:z.enum(['HIGH','MEDIUM','LOW']),rules_score:money2,model_chance:z.string().nullable(),reasons:z.array(riskReason)})
export type RiskScore=z.infer<typeof riskScore>
const riskVersion=z.object({id:uid,number:z.number(),status:z.string(),status_label:z.string(),rule_weights:z.record(z.string(),z.number()),
  blend_model_share:z.string(),training:z.record(z.string(),z.unknown()),has_model:z.boolean(),reason:z.string(),
  requested_by:z.string().nullable(),approved_by:z.string().nullable(),approved_at:z.string().nullable(),created_at:z.string()})
export type RiskVersion=z.infer<typeof riskVersion>
const target=z.object({measure:z.string(),label:z.string(),kind:z.string(),target:z.string().nullable(),direction:z.enum(['AT_LEAST','AT_MOST']).nullable()})
export type InstitutionalTarget=z.infer<typeof target>
const consent=z.object({id:uid,board_reference:z.string(),scope:z.string(),given_by:z.string().nullable(),given_at:z.string(),
  withdrawn_at:z.string().nullable(),withdraw_reason:z.string()})
const superSaccoModules=z.object({sacco:z.object({id:uid,name:z.string()}),price_warning:z.string(),network_warning:z.string(),
  modules:z.array(z.object({code:intelModule,label:z.string(),held:z.boolean(),enabled:z.boolean(),reason:z.string().nullable(),
    since:z.string().nullable(),source:z.string().nullable(),terms_reference:z.string().nullable(),monthly_fee:money2.nullable(),
    monthly_fee_override:money2.nullable(),price_is_placeholder:z.boolean(),blocked:z.boolean()})),
  history:z.array(z.object({module:intelModule,started_at:z.string(),ended_at:z.string(),end_reason:z.string()}))})
export type SuperSaccoModules=z.infer<typeof superSaccoModules>
const addOnPreview=z.object({pack:intelModule,label:z.string(),modules:z.array(z.string()),as_of:z.string(),
  figures:z.record(z.string(),z.union([z.number(),z.string()]).nullable()),message:z.string()})
export type AddOnPreview=z.infer<typeof addOnPreview>
const addOnOffer=z.object({code:z.enum(['INTELLIGENCE','ADMIN_AI']),label:z.string(),is_open:z.boolean(),note:z.string(),
  changed_at:z.string().nullable()})
export type AddOnOffer=z.infer<typeof addOnOffer>
const intelPath=(module:IntelligenceModule)=>'/intelligence/'+intelModule.parse(module).toLowerCase()+'/'
export const intelligence={
  modules:async()=>z.object({modules:z.array(intelModuleRow),price_warning:z.string()}).parse(await apiCall('GET','/intelligence/modules/')),
  view:async<M extends ComputedModule>(module:M):Promise<IntelligenceView<M>>=>intelView(intelData[module]).parse(await apiCall('GET',intelPath(module))) as IntelligenceView<M>,
  refresh:async(module:ComputedModule)=>z.object({queued:z.boolean(),business_date:z.string()}).parse(await apiCall('POST',intelPath(module)+'runs/')),
  download:async(module:ComputedModule)=>{
    const response=await axiosInstance.post(intelPath(module)+'exports/',undefined,{responseType:'blob'})
    const name=String(response.headers?.['content-disposition']??'').match(/filename="?([^";]+)"?/i)?.[1]??module.toLowerCase()+'.csv'
    return {blob:response.data as Blob,filename:name}
  },
  riskScores:async(band?:'HIGH'|'MEDIUM'|'LOW',offset=0)=>z.object({run:z.object({business_date:z.string()}).nullable(),count:z.number(),
    offset:z.number().optional(),warning:z.string(),results:z.array(riskScore)})
    .parse(await apiCall('GET','/intelligence/risk/scores/',undefined,{params:{...(band?{band}:{}),offset}})),
  riskModel:async()=>z.object({warning:z.string(),in_force:riskVersion.nullable(),default_rule_weights:z.record(z.string(),z.number()),
    bands:z.array(z.object({band:z.string(),from:z.string()})),min_sample:z.number(),min_each_outcome:z.number(),
    versions:z.array(riskVersion),can_manage:z.boolean(),can_approve:z.boolean()}).parse(await apiCall('GET','/intelligence/risk/model/')),
  /** A second person approves before scores use the change. */
  proposeRisk:async(body:{action:'TRAIN'|'WEIGHTS';reason:string;rule_weights?:Record<string,number>;blend_model_share?:string})=>
    riskVersion.passthrough().parse(await apiCall('POST','/intelligence/risk/model/',{...body,reason:required(body.reason)})),
  targets:async()=>z.object({targets:z.array(target)}).parse(await apiCall('GET','/intelligence/institutional/targets/')),
  saveTargets:async(rows:{measure:string;target:string|null;direction:'AT_LEAST'|'AT_MOST'|null}[])=>
    z.object({targets:z.array(target)}).parse(await apiCall('PUT','/intelligence/institutional/targets/',{targets:rows})),
  networkConsent:async()=>z.object({warning:z.string(),legal_signed_off:z.boolean(),enabled:z.boolean(),reason:z.string().nullable(),
    current:consent.nullable(),history:z.array(consent)}).parse(await apiCall('GET','/intelligence/network/consent/')),
  giveConsent:async(boardReference:string,scope:string)=>consent.parse(await apiCall('POST','/intelligence/network/consent/',
    {board_reference:required(boardReference),scope:required(scope)})),
  withdrawConsent:async(reason:string)=>consent.parse(await apiCall('POST','/intelligence/network/consent/withdraw/',{reason:required(reason)})),
  /** The SACCO asks SaccoSphere to start or stop a module; nothing changes until a super admin approves. */
  requests:async()=>z.object({results:z.array(moduleRequest)}).parse(await apiCall('GET','/intelligence/requests/')),
  ask:async(body:{module:IntelligenceModule;action:'ON'|'OFF';accept_price?:boolean;note?:string})=>
    moduleRequest.parse(await apiCall('POST','/intelligence/requests/',body)),
  withdrawRequest:async(requestId:string)=>moduleRequest.parse(await apiCall('POST','/intelligence/requests/'+id(requestId)+'/withdraw/')),
  /** F-41: the SACCO says it paid the first invoice. Nothing starts until SaccoSphere confirms it. */
  paymentSent:async(requestId:string,reference:string)=>moduleRequest.parse(await apiCall('POST',
    '/intelligence/requests/'+id(requestId)+'/payment-sent/',{reference:required(reference)})),
  previews:async()=>z.object({results:z.array(addOnPreview)}).parse(await apiCall('GET','/intelligence/add-ons/previews/')),
  patterns:async()=>z.object({results:z.array(z.object({kind:z.string(),label:z.string(),month:z.string(),
    data:z.record(z.string(),z.unknown())})),min_group:z.number()}).parse(await apiCall('GET','/intelligence/history/patterns/')),
  patternHistory:async(kind:string)=>z.object({kind:z.string(),label:z.string(),history:z.array(z.object({month:z.string(),
    data:z.record(z.string(),z.unknown())}))}).parse(await apiCall('GET','/intelligence/history/patterns/',undefined,{params:{kind:required(kind)}})),
  riskProof:async()=>z.object({warning:z.string(),results:z.array(z.object({scored_on:z.string(),bands:z.array(z.object({
    band:z.enum(['HIGH','MEDIUM','LOW']),loans:z.number(),fell_behind:z.number().nullable(),fell_behind_pct:z.string().nullable(),
    waiting:z.number()}))}))}).parse(await apiCall('GET','/intelligence/risk/proof/')),
  // Super admin.
  offers:async()=>z.object({results:z.array(addOnOffer)}).parse(await apiCall('GET','/intelligence/super/offers/')),
  /** Opens or closes an add-on to SACCOs. SACCOs that hold it keep it. */
  setOffer:async(code:'INTELLIGENCE'|'ADMIN_AI',isOpen:boolean,note='')=>z.object({code:z.string(),is_open:z.boolean(),note:z.string()})
    .parse(await apiCall('POST','/intelligence/super/offers/',{code,is_open:isOpen,note})),
  superRequests:async(status?:'PENDING'|'PAYMENT'|'APPROVED'|'REJECTED'|'CANCELLED')=>z.object({results:z.array(moduleRequest),
    pending:z.number(),awaiting_payment:z.number().default(0)})
    .parse(await apiCall('GET','/intelligence/super/requests/',undefined,{params:status?{status}:{}})),
  decideRequest:async(requestId:string,body:{approve:boolean;note?:string;agreed_monthly_fee?:string})=>
    moduleRequest.parse(await apiCall('POST','/intelligence/super/requests/'+id(requestId)+'/decide/',{...body,
      agreed_monthly_fee:body.agreed_monthly_fee?.trim()?cashAmount(body.agreed_monthly_fee):null})),
  catalogue:async()=>z.object({price_warning:z.string(),network_warning:z.string(),network_legal_signed_off:z.boolean(),
    modules:z.array(z.object({code:intelModule,label:z.string(),description:z.string(),price:intelPrice,
      price_history:z.array(z.object({effective_from:z.string(),monthly_fee:money2.nullable(),is_placeholder:z.boolean(),note:z.string()})),
      saccos_holding:z.number(),open_requests:z.number().default(0),pending_price_change:priceChange.nullable().default(null)}))})
      .parse(await apiCall('GET','/intelligence/super/modules/')),
  /** Waits for a second super admin (Prices & services). */
  setPrice:async(body:{module:IntelligenceModule;monthly_fee:string;effective_from:string;is_placeholder:boolean;note?:string;reason:string})=>
    priceChange.parse(await apiCall('POST','/intelligence/super/prices/',{...body,reason:why(body.reason),
      monthly_fee:body.monthly_fee.trim()===''?null:cashAmount(body.monthly_fee)})),
  saccoModules:async(sacco:string)=>superSaccoModules.parse(await apiCall('GET','/intelligence/super/saccos/'+id(sacco)+'/modules/')),
  switchModule:async(sacco:string,body:{module:IntelligenceModule;action:'ON'|'OFF';terms_reference?:string;monthly_fee_override?:string;reason?:string})=>
    superSaccoModules.parse(await apiCall('POST','/intelligence/super/saccos/'+id(sacco)+'/modules/',{...body,
      monthly_fee_override:body.monthly_fee_override?.trim()?cashAmount(body.monthly_fee_override):null})),
}

// F-42: bank statements uploaded in place of a bank connection.
const statement=z.object({
  id:uid,bank_name:z.string(),account_last4:z.string(),
  gl_account:z.object({id:uid,code:z.string(),name:z.string()}).nullable(),
  period_start:z.string().nullable(),period_end:z.string().nullable(),
  opening_balance:money2.nullable(),closing_balance:money2.nullable(),money_in:money2,money_out:money2,
  line_count:z.number(),matched_count:z.number(),ledger_balance:money2.nullable(),difference:money2.nullable(),
  original_name:z.string(),status:z.enum(['READ','FAILED','REMOVED']),status_label:z.string(),
  uploaded_by:z.string().nullable(),uploaded_at:z.string(),
})
export type BankStatement=z.infer<typeof statement>
const gapLine=z.object({id:uid,date:z.string(),description:z.string(),reference:z.string().optional(),money_in:money2,money_out:money2})
export const bankStatements={
  list:async(all=false)=>z.object({statements:z.array(statement),
    accounts:z.array(z.object({id:uid,code:z.string(),name:z.string(),key:z.string().nullable()})),
    can_upload:z.boolean(),accepted:z.array(z.string()),max_mb:z.number(),match_days:z.number(),warnings:z.array(z.string())})
    .parse(await apiCall('GET','/bank-statements/statements/',undefined,{params:all?{status:'ALL'}:{}})),
  detail:async(key:string)=>statement.extend({bank_only:z.array(gapLine),bank_only_count:z.number(),
    books_only:z.array(gapLine),books_only_count:z.number(),warnings:z.array(z.string())})
    .parse(await apiCall('GET','/bank-statements/statements/'+id(key)+'/')),
  upload:async(u:{file:File;bank_name:string;account_number?:string;gl_account_id?:string})=>{
    const form=new FormData()
    form.append('file',u.file)
    form.append('bank_name',required(u.bank_name))
    if(u.account_number?.trim()) form.append('account_number',u.account_number.trim())
    if(u.gl_account_id) form.append('gl_account_id',id(u.gl_account_id))
    return statement.parse(await apiCall('POST','/bank-statements/statements/',form))
  },
  rematch:async(key:string)=>statement.parse(await apiCall('POST','/bank-statements/statements/'+id(key)+'/rematch/')),
  remove:async(key:string)=>statement.parse(await apiCall('POST','/bank-statements/statements/'+id(key)+'/remove/')),
  download:async(key:string)=>{
    const response=await axiosInstance.get('/bank-statements/statements/'+id(key)+'/file/',{responseType:'blob'})
    const name=String(response.headers?.['content-disposition']??'').match(/filename="?([^";]+)"?/i)?.[1]??'statement'
    return {blob:response.data as Blob,filename:name}
  },
}

// F-43: platform documents (terms, billing terms, privacy and the rest). Edited
// on the super admin; a second super admin approves each version.
export const LEGAL_KINDS=['PLATFORM_TERMS','BILLING_TERMS','DATA_PROCESSING','ACCEPTABLE_USE','SERVICE_LEVELS',
  'AI_ADDONS','MEMBER_TERMS','PRIVACY_NOTICE'] as const
const legalKind=z.string().min(1)
const legalVersion=z.object({id:uid,number:z.number().nullable(),summary:z.string(),effective_from:z.string(),
  legal_review_pending:z.boolean(),status:z.enum(['PENDING_APPROVAL','PUBLISHED','REJECTED','WITHDRAWN','EXPIRED','FAILED']),
  status_label:z.string(),published_at:z.string().nullable(),body:z.string().optional()})
export type LegalVersion=z.infer<typeof legalVersion>
const legalPending=legalVersion.extend({reason:z.string(),requested_by:z.string().nullable(),requested_by_id:uid.nullable(),
  approval_request_id:uid.nullable(),created_at:z.string()})
export type LegalPendingVersion=z.infer<typeof legalPending>
const legalBase={kind:legalKind,title:z.string(),audience:z.enum(['SACCO','MEMBER'])}
const legalSuperRow=z.object({...legalBase,in_force:legalVersion.nullable(),coming:legalVersion.nullable(),pending:legalPending.nullable()})
export type LegalSuperRow=z.infer<typeof legalSuperRow>
const legalSaccoVersion=legalVersion.extend({acknowledged:z.boolean()})
const legalSaccoRow=z.object({...legalBase,in_force:legalSaccoVersion.nullable(),coming:legalSaccoVersion.nullable()})
export type LegalSaccoRow=z.infer<typeof legalSaccoRow>
const legalPublicRow=z.object({...legalBase,in_force:legalVersion.nullable(),coming:legalVersion.nullable()})
export type LegalPublicRow=z.infer<typeof legalPublicRow>
const legalConcern=z.object({id:uid,version_number:z.number().nullable(),sacco:z.object({id:uid,name:z.string()}),
  raised_by:z.string().nullable(),ticket_id:uid.nullable(),ticket_reference:z.string().nullable(),
  ticket_status:z.string().nullable(),created_at:z.string()})
export type LegalConcern=z.infer<typeof legalConcern>
const kindPath=(kind:string)=>encodeURIComponent(required(kind))
export const legalDocs={
  // Super admin.
  superList:async()=>z.object({results:z.array(legalSuperRow)}).parse(await apiCall('GET','/legal/super/documents/')).results,
  superDetail:async(kind:string)=>legalSuperRow.extend({
    versions:z.array(legalPending.extend({acknowledged:z.number(),concerns:z.number()})),concerns:z.array(legalConcern)})
    .parse(await apiCall('GET','/legal/super/documents/'+kindPath(kind)+'/')),
  /** Waits for a second super admin (answers 202 APPROVAL_REQUIRED). */
  propose:async(kind:string,body:{body:string;summary:string;effective_from:string;legal_review_pending:boolean;reason?:string})=>
    legalPending.extend({detail:z.string(),error_code:z.string()}).parse(await apiCall('POST',
      '/legal/super/documents/'+kindPath(kind)+'/versions/',{...body,summary:required(body.summary),
        body:z.string().trim().min(20,'Write the whole text of the document.').parse(body.body)})),
  withdraw:async(versionId:string)=>legalPending.parse(await apiCall('POST','/legal/super/versions/'+id(versionId)+'/withdraw/')),
  // SACCO admin (X-Sacco-ID).
  list:async()=>z.object({results:z.array(legalSaccoRow)}).parse(await apiCall('GET','/legal/documents/')).results,
  detail:async(kind:string)=>legalSaccoRow.extend({history:z.array(legalVersion)})
    .parse(await apiCall('GET','/legal/documents/'+kindPath(kind)+'/')),
  acknowledge:async(versionId:string)=>z.object({version_id:uid,acknowledged:z.literal(true),acknowledged_at:z.string()})
    .parse(await apiCall('POST','/legal/versions/'+id(versionId)+'/acknowledge/')),
  /** Opens a SaccoSphere support ticket about the version. */
  raiseConcern:async(versionId:string,message:string)=>z.object({id:uid,ticket_id:uid,ticket_reference:z.string()})
    .parse(await apiCall('POST','/legal/versions/'+id(versionId)+'/concern/',
      {message:z.string().trim().min(10,'Say what concerns you, in a sentence or two.').max(4000).parse(message)})),
  // Members and the public (no sign-in needed).
  publicList:async()=>z.object({results:z.array(legalPublicRow)}).parse(await apiCall('GET','/legal/public/')).results,
  publicDetail:async(kind:string)=>legalPublicRow.parse(await apiCall('GET','/legal/public/'+kindPath(kind)+'/')),
}

// Which optional API areas this server has (backend health/apis.py). A server
// from before that list existed answers 404: none of those areas is there, so
// their screens stay hidden. Any other failure (offline, a timeout) keeps the
// current answer rather than hiding screens the server may well have.
let apisLoad: Promise<void> | null = null
export function loadAvailableApis(): Promise<void> {
  apisLoad ??= apiCall('GET', '/health/apis/')
    .then(data => setAvailableApis(z.object({ apis: z.array(z.string()) }).parse(data).apis))
    .catch((error: { status?: number }) => { if (error?.status === 404) setAvailableApis([]) })
    .finally(() => { apisLoad = null })
  return apisLoad
}
