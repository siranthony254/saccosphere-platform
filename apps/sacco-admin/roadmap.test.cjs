const test=require('node:test')
const assert=require('node:assert/strict')
const React=require('react')
const {renderToStaticMarkup}=require('react-dom/server')
const ts=require('typescript')
const fs=require('node:fs')
// The shared packages ship TypeScript source with extensionless imports, so load
// .ts and .tsx through the TypeScript compiler as CommonJS.
const compileTs=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{
  compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}
}).outputText,file)
require.extensions['.tsx']=compileTs
require.extensions['.ts']=compileTs

test('F12 an unsourced answer is never shown or linked',()=>{
  const {Answer}=require('./src/components/AdminAsk.tsx')
  const answer={text:'The figures are verified',sources:[]}
  const render=()=>renderToStaticMarkup(React.createElement(Answer,{answer}))
  assert.doesNotMatch(render(),/figures are verified/)
  answer.sources.push({title:'Loan report',reference:'Table 2'})
  assert.match(render(),/Table 2/)
  assert.match(render(),/figures are verified/)
})

test('F13 no live actions before entitlement, only supplied reports appear',()=>{
  const {Intelligence}=require('./src/components/Intelligence.tsx')
  const render=modules=>renderToStaticMarkup(React.createElement(Intelligence,{modules}))
  assert.match(render(),/Coming soon/)
  assert.doesNotMatch(render(),/<button/)
  assert.doesNotMatch(render([]),/Network Intelligence/)
  const view=render([{title:'Treasury',asOf:'2027-01-01',metrics:[{label:'Cash',display:'KES 1240.50'}]}])
  assert.match(view,/KES 1240.50/)
  assert.doesNotMatch(view,/Export/)
})

// Compile each screen with isolated query fixtures. No requests are made.
function screen(file, stubs) {
  const result={}
  const source=fs.readFileSync(__dirname+'/src/'+file+'.tsx','utf8')
  const js=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText
  const dir=require('node:path').dirname(__dirname+'/src/'+file)
  const load=key=>require(key.startsWith('.')?require('node:path').resolve(dir,key):key)
  const localRequire=key=>stubs[key]??(key==='@saccosphere/schemas'?{availableApis:{}}:load(key))
  new Function('exports','require',js)(result,localRequire)
  return result
}
test('F02 dashboard works without aggregate access and hides restricted figures',()=>{
  let permissions=['LOAN_APPROVAL_QUEUE_VIEW']
  const stub=()=>({})
  const {Dashboard}=screen('pages/Dashboard',{
    '../hooks/useCapabilities':{useFeature:()=>({enabled:true}),useTerms:()=>({members:'members'}),useCapabilities:()=>({adminPermissions:permissions,data:{admin_permissions:permissions}})},
    '../components/Leadership':{Leadership:()=>null},
    '../hooks/access':{canOpen:()=>true,canSeeCard:(p,k)=>p.includes('DASHBOARD_'+k+'_VIEW')},
    '../hooks/useSaccoAdminDashboard':{useSaccoAdminDashboard:()=>({data:{total_members:42,total_savings_kes:8888}}),useDisbursementsDashboard:stub,useContributionsDashboard:stub},
    '../hooks/useLiquidityNpl':{useLiquidityStatus:stub,useNPLDashboard:stub},'../hooks/useSacco':{useSacco:stub},
    '../hooks/useKyc':{useKycQueue:stub},
    '@saccosphere/ui':{InfoTip:()=>null,ProgressBar:()=>null,RingGauge:()=>null,Skeleton:()=>null,useCountUp:n=>n},
    '../store/useAuthStore':{useAuthStore:()=>({user:{first_name:'Amina'}})},
    'react-router-dom':{Link:({children})=>children},
    '../components/DashboardExtras':{AddOnPreviews:()=>null,Decisions:()=>null,SectorToday:()=>null},
    '@saccosphere/config':{currencyCode:()=>'KES'},
  })
  const render=()=>renderToStaticMarkup(React.createElement(Dashboard))
  assert.match(render(),/limited dashboard access/)
  assert.doesNotMatch(render(),/Total members|Total savings|Failed to load/)
  permissions=['DASHBOARD_MEMBERS_VIEW']
  assert.match(render(),/Total members/)
  assert.doesNotMatch(render(),/Total savings/)
})

test('F03 CSV and branch management are independent grants',()=>{
  let grant='BRANCH_IMPORT'
  const {Branches}=screen('pages/Branches',{
    '../components/BranchTransfer':{},
    '../hooks/useCapabilities':{usePermission:code=>code===grant},
    '@tanstack/react-query':{useQuery:()=>({data:[]}),useMutation:()=>({}),useQueryClient:()=>({})},
    '@saccosphere/api-client':{branches:{}},
  })
  const render=()=>renderToStaticMarkup(React.createElement(Branches))
  assert.match(render(),/Validate CSV/)
  assert.doesNotMatch(render(),/Add branch/)
  grant='BRANCH_MANAGE'
  assert.doesNotMatch(render(),/Validate CSV/)
  assert.match(render(),/Add branch/)
})

test('F02 history viewers see recorded payouts without pulling status or pending balances',()=>{
  const {DisbursementsList}=screen('pages/Disbursements/DisbursementsList',{
    './BankQueue':{},
    '../../hooks/useCapabilities':{useCapabilities:()=>({adminPermissions:[],hasAdminPermission:key=>key==='B2C_DISBURSEMENT_HISTORY_VIEW'})},
    '../../hooks/access':{canReviewLoan:()=>false},
    '../../hooks/useLoans':{useReviewLoan:()=>({}),useDisbursementHistory:()=>({data:{results:[{id:1,status:'RECORDED',conversation_id:'test',amount:3}]}})},
    '../../hooks/useSaccoAdminDashboard':{useDisbursementsDashboard:()=>({})},
    '../../components/auth/StepUpModal':{},'@saccosphere/ui':{InfoTip:()=>null},
  })
  const view=renderToStaticMarkup(React.createElement(DisbursementsList))
  assert.match(view,/RECORDED/)
  assert.doesNotMatch(view,/Pending disbursement|Review payout/)
})

test('F02 member list does not fetch details or offer export to list-only staff',()=>{
  let details=false
  const {MembersList}=screen('pages/Members/MembersList',{
    '../../hooks/useCapabilities':{useTerms:()=>({member:'Member'}),useFeature:()=>({enabled:true}),useMultipleBranches:()=>false,useCapabilities:()=>({hasAdminPermission:key=>details && key==='MEMBER_DETAIL_VIEW'})},
    '../../hooks/useMembers':{useMembers:()=>({data:{results:[]}}),uiToBackendStatus:{}},
    '@tanstack/react-query':{useQuery:opts=>{assert.equal(opts.enabled,false);return {}}},
    '@saccosphere/api-client':{},'@saccosphere/ui':{InfoTip:()=>null,Icon:()=>null},
    'react-router-dom':{useNavigate:()=>()=>{}},
  })
  const render=()=>renderToStaticMarkup(React.createElement(MembersList))
  assert.doesNotMatch(render(),/Export all matches|Load financial details|Add member/)
  details=true
  assert.match(render(),/Export all matches/)
})

test('F02 member controls respect savings grants and selected SACCO',()=>{
  let grant=''
  const member={first_name:'One',last_name:'Member',membership_status:'active',user_id:'user',
    savings_breakdown:[{id:1,total_contributions:1,total_withdrawals:0,amount:1}],active_loans:[],recent_transactions:[]}
  const {MemberDetail}=screen('pages/Members/MemberDetail',{
    '../../hooks/useCapabilities':{useFeature:()=>({enabled:true}),useCapabilities:()=>({hasAdminPermission:key=>key===grant})},
    '../../hooks/useMembers':{useMemberDetail:()=>({data:member}),useOpenSavingsAccount:()=>({})},
    '../../hooks/useRoles':{useUserRoles:id=>{assert.equal(id,'');return {}}},
    '../../hooks/useSavingsTypes':{useSavingsTypesList:id=>{assert.equal(id,grant==='SAVINGS_ACCOUNT_OPEN'?'selected':undefined);return {}}},
    '../../hooks/useLoans':{useLoanRestructures:()=>({}),useRequestLoanRestructure:()=>({})},
    '../../components/BranchTransfer':{MoveMember:()=>null},'../../components/auth/StepUpModal':{StepUpModal:()=>null},
    '@tanstack/react-query':{useQueryClient:()=>({}),useMutation:()=>({})},
    '@saccosphere/api-client':{getSaccoId:()=>'selected'},'@saccosphere/ui':{Icon:()=>null},
    'react-router-dom':{useNavigate:()=>()=>{},useParams:()=>({id:'member'})},
  })
  const render=()=>renderToStaticMarkup(React.createElement(MemberDetail))
  assert.doesNotMatch(render(),/Open a savings account|Reversal|Change Status/)
  grant='SAVINGS_ACCOUNT_OPEN'
  assert.match(render(),/Open a savings account/)
})
