// Run with node --test packages/api-client/infrastructure.test.cjs
const { test, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const ts = require('typescript')
const fs = require('node:fs')
const axios = require('axios')

// Compile local workspace sources in memory. Never make a live request.
require.extensions['.ts'] = (mod, file) => {
  const { outputText } = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  })
  mod._compile(outputText, file)
}
let handle
axios.defaults.adapter = async config => {
  const [status, data] = await handle(config)
  const response = { status, data, config, headers: { 'x-correlation-id': 'trace' } }
  if (status >= 400) throw new axios.AxiosError('Failed', 'ERR_BAD_RESPONSE', config, null, response)
  return response
}
const client = require('./src/index.ts')
const { api, apiCall } = client
const id = '00000000-0000-4000-8000-000000000001'
beforeEach(() => {
  client.clearTokens()
  handle = () => { throw new Error('Unexpected request') }
})

test('array endpoints preserve filters and read all Django pages', async () => {
  handle = ({params, url}) => {
    if (url.includes('refunds')) assert.equal(params.status, 'APPROVED')
    const page = params.page
    const row = {id:id.slice(0,-1)+page,created_at:'2026-12-01'}
    if (url.includes('refunds')) Object.assign(row,{status:'APPROVED',payout_method:'BANK',amount:'13.75'})
    if (url.includes('deceased-claims')) Object.assign(row,{
      membership:id,status:'DOCUMENTS_PENDING',reported_at:'2026-12-01',documents:[],nominee_shares:[],
    })
    if (url.includes('payslip-inputs')) Object.assign(row,{
      membership:id,source:'OFFICER_ENTERED',gross_pay:100,basic_salary:99,paye:1,nssf:0,
      shif:0,housing_levy:0,existing_loan_deductions:0,fosa_sweeps:0,other_deductions:0,
    })
    if (url.includes('assistant')) Object.assign(row,{last_active_at:'2026-12-01',role:'USER',content:'Hello'})
    return [200, {success:true, data:{count:2,total_pages:2,current_page:page,
      next:page === 1 ? '?page=2' : null, results:[row]}}]
  }
  for (const rows of await Promise.all([
    api.migrationToolkit.getBatches(), api.insiderLending.getPayslipInputs(),
    api.saccoAdmin.getRefundQueue('APPROVED'), api.saccoAdmin.getDeceasedClaims(),
    api.assistant.getConversations(id), api.assistant.getMessages(id, id),
    api.saccoAdmin.getKycQueue(), api.aml.getAlerts(), api.governance.getMeetings(),
  ])) assert.deepEqual(rows.map(row => row.id), [id,id.slice(0,-1)+'2'])
})

test('flat arrays work, missing pages fail visibly', async () => {
  const conversation = {id,created_at:'2026-12-01',last_active_at:'2026-12-01'}
  handle = () => [200,[conversation]]
  assert.deepEqual(await api.assistant.getConversations(id), [conversation])
  handle = () => [200,{count:2,results:[{id}]}]
  await assert.rejects(api.assistant.getConversations(id))
})

for (const valid of [true, false]) test('concurrent 401s settle after one refresh, valid=' + valid, { timeout: 3000 }, async () => {
  client.setAccessToken('old')
  client.setRefreshToken('initial')
  let refreshes = 0, attempts = 0
  handle = async config => {
    if (config.url.includes('token/refresh')) {
      assert.equal(config.headers.Authorization, undefined)
      refreshes++
      await new Promise(resolve => setTimeout(resolve, 10))
      return valid ? [200,{data:{access:'new',refresh:'rotated'}}] : [401,{detail:'Expired'}]
    }
    attempts++
    return config.headers.Authorization === 'Bearer new' ? [200,'ok'] : [401,{}]
  }
  const results = await Promise.allSettled([apiCall('GET','/a'), apiCall('GET','/b')])
  assert.equal(refreshes, 1)
  assert.equal(attempts, valid ? 4 : 2)
  assert.equal(client.getRefreshToken(), valid ? 'rotated' : null)
  assert.ok(results.every(r => valid ? r.value === 'ok' : r.reason.status === 401))
})

test('logout while refreshing cannot restore the old session', async () => {
  handle = () => { client.clearTokens(); return [200,{access:'stale'}] }
  await assert.rejects(api.auth.refresh('original'))
  assert.equal(client.getAccessToken(),null)
})

test('Django, DRF, plain text and nested errors keep status, message and support ID', async () => {
  for (const [body, message] of [
    [{error:'Blocked',error_code:'HOLD'},'Blocked'],
    [{message:'Validation error',errors:{member:{name:['Required']}}},'member.name: Required'],
    [{amount:['Invalid']},'amount: Invalid'],
    [{error:{code:'INVALID',message:'Bad input'}},'Bad input'],
    ['Try later','Try later'],
  ]) {
    handle = () => [400,body]
    await assert.rejects(apiCall('POST','/test'), {message,status:400,correlationId:'trace'})
  }
  handle = () => [200,{success:false, error_code:'DECLINED',detail:'Rejected'}]
  await assert.rejects(apiCall('POST','/test'),{code:'DECLINED'})
  handle = () => [204,null]
  assert.equal(await apiCall('DELETE','/test'),null)
})

test('explicit SACCO selection is verified before use and cleared at logout', async () => {
  handle = config => {
    assert.equal(config.headers['X-Sacco-ID'],id)
    return [200,{active_sacco:{id,name:'A'},admin_permissions:['LOAN_APPROVE']}]
  }
  assert.equal((await api.saccoAdmin.verifyContext(id)).sacco_id,id)
  assert.equal(client.getSaccoId(),null)
  client.setSaccoId(id)
  await apiCall('PATCH','/management/action/',{})
  client.clearTokens()
  handle = config => {
    assert.equal(config.headers['X-Sacco-ID'],undefined)
    return [200,{active_sacco:{id,name:'A'},admin_permissions:['LOAN_APPROVE']}]
  }
  await api.saccoAdmin.verifyContext()
  handle = () => [200,{active_sacco:{id,name:'A'},admin_permissions:['LOAN_APPROVE']}]
  await assert.rejects(api.saccoAdmin.verifyContext(id.slice(0,-1)+'2'),/could not be verified/)
})

test('membership status is consistent across the member and admin views', async () => {
  const statuses = ['APPROVED','PENDING','UNDER_REVIEW','LEFT','REJECTED','SUSPENDED','EXITING','DECEASED','FUTURE']
  const rows = statuses.map(status => ({id, user:{email:'member@example.org',full_name:'Member'}, sacco:{id,name:'A'},status}))
  handle = ({url}) => [200,url.includes('members') ? rows : {}]
  const expected = ['active','applied','under_review','left','rejected','suspended','exiting','deceased','unknown']
  assert.deepEqual((await api.member.getMemberships()).map(m => m.status),expected)
  assert.deepEqual((await api.saccoAdmin.getMembers()).results.map(m => m.membership_status),expected)
})

test('unknown loan and transaction outcomes never imply success', async () => {
  handle = () => [200,{id,status:'UNDER_REVIEW',amount:100,term_months:6,interest_rate:1,outstanding_balance:'100.00'}]
  assert.equal((await api.loans.get(id)).status,'under_review')
  handle = () => [200,{id,status:'FUTURE',amount:100,term_months:6,interest_rate:1,outstanding_balance:'100.00'}]
  assert.equal((await api.loans.get(id)).status,'unknown')
  for (const [type, status, expected] of [['transfer','UNKNOWN','unknown'],['c2b_deposit','PENDING_APPROVAL','pending_approval'],['withdrawal',null,'unknown']]) {
    handle = () => [200,{id,status,transaction_type:type,amount:'12.00',created_at:'2026-01-01T00:00:00Z'}]
    const row = await api.member.getTransaction(id)
    assert.equal(row.status,expected)
    assert.equal(row.txn_type,type === 'c2b_deposit' ? 'contribution' : type)
  }
})

test('validate decimals, missing fields, returned identity and Django dates before rendering', async () => {
  const loan = {id, amount:'100.10', outstanding_balance:'70.25',term_months:6,interest_rate:'8.5',
    created_at:'2026-01-01T12:00:00+03:00',disbursement_date:'2026-01-02',status:'ACTIVE'}
  handle = () => [200,loan]
  assert.equal((await api.loans.get(id)).balance_remaining,70.25)
  handle = () => [200,{...loan,amount:''}]
  await assert.rejects(api.loans.get(id),{code:'INVALID_RESPONSE'})
  handle = () => [200,{}]
  await assert.rejects(api.saccoAdmin.getDashboard(),{code:'INVALID_RESPONSE'})
  handle = () => [200,[{id,amount:null}]]
  await assert.rejects(api.savings.list(),{code:'INVALID_RESPONSE'})
  handle = () => [200,{...loan,id:id.slice(0,-1)+'2'}]
  await assert.rejects(api.member.getTransaction(id),/mismatch/)
  handle = () => [403,{detail:'Denied'}]
  await assert.rejects(api.loans.get(id),{status:403})
})

test('portfolio includes share capital once and sums balances instead of counting loans', async () => {
  const portfolio = {total_saccos:2, total_savings:'300.00',total_share_capital:50,total_active_loans:3,
    saccos:[{sacco_id:id,savings_total:100,outstanding_loan_balance:'100.15'},
      {sacco_id:id.slice(0,-1)+'2',savings_total:200,outstanding_loan_balance:'99.85'}],
    recent_transactions:[]}
  handle = ({url}) => [200,url.includes('portfolio') ? portfolio : []]
  const dashboard = await api.member.getDashboard()
  assert.equal(dashboard.total_balance,300)
  assert.equal(dashboard.active_loans_balance,200)
  portfolio.total_savings = '350'
  await assert.rejects(api.member.getDashboard(),{code:'INVALID_RESPONSE'})
})

test('missing portfolio and loan eligibility are unavailable while real zeroes survive', async () => {
  const membership = {id,sacco:{id,name:'A'},status:'APPROVED'}
  handle = ({url}) => url.includes('memberships') ? [200,[membership]] : [503,{}]
  const [row] = await api.member.getMemberships()
  assert.equal(row.bosa_balance,null)
  assert.equal(row.loan_limit,null)
  handle = ({url}) => [200,url.includes('memberships') ? [membership] :
    {saccos:[{sacco_id:id,bosa_total:'0.00'}],max_amount:0}]
  const [zero] = await api.member.getMemberships()
  assert.equal(zero.bosa_balance,0)
  assert.equal(zero.loan_limit,0)
})

test('SACCO and platform dashboards require real totals and matching tenant IDs', async () => {
  handle = () => [200,{}]
  for (const load of [api.saccoAdmin.getLiquidityStatus,api.saccoAdmin.getNPLDashboard,
    api.saccoAdmin.getDisbursementsDashboard,api.saccoAdmin.getContributionsDashboard,api.superAdmin.getDashboard])
    await assert.rejects(load(),{code:'INVALID_RESPONSE'})
  const current = {available_reserves:'0.00',pending_disbursements:0,utilisation_pct:0,at_risk:false}
  handle = () => [200,{sacco_id:id,current}]
  assert.equal((await api.saccoAdmin.getLiquidityStatus()).available_reserves,0)
  client.setSaccoId(id.slice(0,-1)+'2')
  await assert.rejects(api.saccoAdmin.getLiquidityStatus(),/does not match/)
})

test('only transient read failures get one query retry', () => {
  for (const status of [500,502,503,504]) {
    assert.equal(client.retryRead(0,{status}),true)
    assert.equal(client.retryRead(1,{status}),false)
  }
  for (const status of [400,401,403,404,409,422,428,429,501])
    assert.equal(client.retryRead(0,{status}),false)
  assert.equal(client.retryRead(0,{code:'NETWORK_ERROR'}),true)
  assert.equal(client.retryRead(0,{code:'INVALID_RESPONSE'}),false)
  assert.equal(client.retryRead(0,{code:'ERR_CANCELED'}),false)
  assert.equal(client.retryRead(0,{config:{method:'post'},response:{status:503}}),false)
})

test('an authentication replay preserves the key and cannot recurse', async () => {
  client.setAccessToken('old')
  client.setRefreshToken('initial')
  const keys = []
  let refreshes = 0
  handle = config => {
    if (config.url.includes('token/refresh')) {
      refreshes++
      return [200,{access:'fresh'}]
    }
    keys.push(config.headers['Idempotency-Key'])
    return [401,{}]
  }
  await assert.rejects(apiCall('POST','/example/',{}, {idempotencyKey:'once'}),{status:401})
  assert.equal(refreshes,1)
  assert.deepEqual(keys,['once','once'])
})

test('application filters use Django membership statuses across pages', async () => {
  const statuses = []
  handle = ({params}) => {
    statuses.push(params.status)
    return [200,[]]
  }
  await api.saccoAdmin.getApplications({status:'ACTIVE'})
  await api.saccoAdmin.getApplications()
  assert.deepEqual(statuses,['APPROVED',undefined])
})

test('ledger entry pagination retains SACCO and category', async () => {
  handle = ({params}) => {
    assert.equal(params.sacco_id,id)
    assert.equal(params.category,'DIVIDEND_PAYOUT')
    return [200,{count:2,total_pages:2,current_page:params.page,next:params.page===1,results:[params.page]}]
  }
  assert.deepEqual(await api.member.getEntries({sacco_id:id,category:'DIVIDEND_PAYOUT'}),[1,2])
})

test('ledger balance uses current_balance and checks the SACCO', async () => {
  handle = () => [200,{sacco_id:id,current_balance:'715.20',as_of_date:null}]
  assert.equal((await api.member.getBalance(id)).total_balance,715.20)
  await assert.rejects(api.member.getBalance(id.slice(0,-1)+'2'),/mismatch/)
  handle = () => [200,{sacco_id:id}]
  await assert.rejects(api.member.getBalance(id),{code:'INVALID_RESPONSE'})
})

test('KYC requires matching scope and a confirmed decision', async () => {
  client.setSaccoId(id)
  handle = () => [200,[{id,status:'PENDING_MANUAL'}]]
  await assert.rejects(api.saccoAdmin.getKycQueue(),/cannot be verified/)
  handle = () => [200,[{id,sacco_id:id,status:'PENDING_MANUAL'}]]
  assert.equal((await api.saccoAdmin.getKycQueue()).length,1)
  const decision = {status:'APPROVED',manual_verification_reason:'Documents verified'}
  handle = config => {
    assert.deepEqual(JSON.parse(config.data),decision)
    return [200,{id,status:'APPROVED'}]
  }
  await api.saccoAdmin.reviewKyc(id,decision)
  handle = () => [200,{id,status:'PENDING'}]
  await assert.rejects(api.saccoAdmin.reviewKyc(id,decision),/could not be confirmed/)
  handle = () => [400,{manual_verification_reason:'Reason required'}]
  await assert.rejects(api.saccoAdmin.reviewKyc(id,decision),{message:'manual_verification_reason: Reason required'})
})

test('roles and approval queues reject repeated pages or counts that change mid-fetch', async () => {
  for (const repeat of [true, false]) {
    handle = ({params}) => [200, {count:!repeat && params.page===2 ? 3 : 2,
      next:params.page===1,current_page:repeat ? 1 : params.page,total_pages:2,
      results:params.page===1 ? [{id}] : [{id}, {id}].slice(0,repeat ? 1 : 2)}]
    await assert.rejects(api.saccoAdmin.getRoles(id),/Records changed/)
    await assert.rejects(api.approvals.getPending(),/Records changed/)
  }
})

test('dividends use the services routes for AGM, batch, KRA and both simulations', async () => {
  const base = '/services/dividends/declarations/' + id + '/'
  const calls = []
  const payload = { savings_type:id, period_start:'2025-01-01', period_end:'2025-12-31', declared_rate:10, calculation_method:'AVERAGE_MONTH_END' }
  handle = c => {
    calls.push([c.method,c.url,c.responseType,c.data && JSON.parse(c.data)])
    return [200,{...payload, savings_type_id:id, method:payload.calculation_method, eligible_member_count:2,
      gross_payout:'120',withholding_tax:'6',withholding_tax_configured:true,net_payout:'114',pro_forma_ratios:[]}]
  }
  const admin = api.saccoAdmin
  await admin.recordDividendAgmApproval(id,' AGM-1 ')
  await admin.getDividendBatchStatus(id)
  await admin.exportDividendKraWithholdingCsv(id)
  assert.equal((await admin.simulateDividend(payload)).net_payout,114)
  await admin.exportDividendSimulationPdf(payload)
  assert.deepEqual(calls,[
    ['post',base+'agm-approval/',undefined,{agm_resolution_reference:'AGM-1'}],
    ['get',base+'batch-status/',undefined,undefined],['get',base+'kra-export/','blob',undefined],
    ['post','/services/dividends/simulate/',undefined,payload],['post','/services/dividends/simulate/pdf/','blob',payload],
  ])
  handle = () => [200,{}]
  await assert.rejects(admin.simulateDividend(payload))
})

test('AML decisions require a trimmed reason and a matching result', async () => {
  for (const [submit,status] of [[api.aml.dismissAlert,'DISMISSED_FALSE_POSITIVE'],[api.aml.clearSanctionsResult,'CLEARED']]) {
    assert.throws(() => submit(id,'  '))
    handle = c => {
      assert.deepEqual(JSON.parse(c.data),{reason:'Checked evidence'})
      return [200,{id,status}]
    }
    await submit(id,' Checked evidence ')
    handle = () => [200,{id,status:'OPEN'}]
    await assert.rejects(submit(id,'Checked evidence'))
  }
  handle = () => [200,{id,status:'CONFIRMED_MATCH'}]
  await api.aml.confirmSanctionsResult(id)
})

test('complaint registration sends the membership FK, channel and supported category', async () => {
  for (const membership of [null,id]) {
    const data = {membership,description:'Delayed refund',category:'DELAY_REFUND',channel:'WALK_IN'}
    handle = c => {
      assert.deepEqual(JSON.parse(c.data),data)
      return [201,{...data,id}]
    }
    await api.complaints.create({...data,complainant_name:'ignored'})
    assert.throws(() => api.complaints.create({...data,category:'REFUND'}))
    assert.throws(() => api.complaints.create({...data,channel:''}))
  }
})

test('registration requires a membership and preserves exact asset cost', async () => {
  const data = { membership_id:id, identifier:'KDA 123A', asset_class:'VEHICLE', acquisition_value:'1200.45' }
  handle = c => {
    assert.equal(c.url,'/lending/assets/')
    assert.deepEqual(JSON.parse(c.data),data)
    return [201,{id,membership:id}]
  }
  await api.lending.createAsset(data)
  assert.throws(() => api.lending.createAsset({...data,membership_id:undefined}))
  assert.throws(() => api.lending.createAsset({...data,acquisition_value:'1.234'}))
  handle = () => [201,{id,membership:'other'}]
  await assert.rejects(api.lending.createAsset(data))
})

test('valuation uses Django method, date and amount fields', async () => {
  const data = {value:'1020.50',valued_on:'2026-01-31',method:'DESKTOP',valuer_name:'Office'}
  handle = c => {
    assert.equal(c.url,'/lending/assets/'+id+'/valuations/')
    assert.deepEqual(JSON.parse(c.data),data)
    return [201,{...data,asset:id}]
  }
  await api.lending.addValuation(id,data)
  for (const invalid of [{method:''},{valued_on:'2026-02-31'},{value:'0'}])
    assert.throws(() => api.lending.addValuation(id,{...data,...invalid}))
})

test('billing grants and removals POST booleans and verify the returned SACCO and state', async () => {
  for (const admin of [api.superAdmin,api.saccoAdmin]) {
    assert.throws(() => admin.updateBillingExemption(id,{exempt:true,reason:' '}))
    for (const exempt of [true,false]) {
      handle = c => {
        assert.equal(c.method,'post')
        assert.equal(c.url,'/billing/saccos/'+id+'/exemption/')
        assert.deepEqual(JSON.parse(c.data),{exempt,reason:exempt?'Onboarding':''})
        return [200,{sacco_id:id,billing_exempt:exempt,billing_exempt_reason:exempt?'Onboarding':''}]
      }
      await admin.updateBillingExemption(id,{exempt,reason:' Onboarding '})
    }
    handle = () => [200,{sacco_id:id,billing_exempt:true,billing_exempt_reason:'Wrong'}]
    await assert.rejects(admin.updateBillingExemption(id,{exempt:false}))
  }
})

test('job health handles keyed jobs on healthy 200 and degraded 503 without hiding real failures', async () => {
  for (const status of ['ok','missing','stale','errored']) {
    const ok = status === 'ok'
    handle = () => [ok?200:503,{status:ok?'ok':'degraded',jobs:{
      ledger:{status,last_run_at:status==='missing'?null:'2026-01-01T12:00:00+03:00',age_seconds:status==='missing'?null:90,max_age_seconds:100}}}]
    const result = await api.superAdmin.getJobHealth()
    assert.equal(result.jobs[0].name,'ledger')
    assert.equal(result.jobs[0].status,status)
    assert.equal(result.status,ok?'ok':'degraded')
  }
  handle = () => [200,{status:'ok',jobs:{}}]
  assert.equal((await api.superAdmin.getJobHealth()).status,'unknown')
  handle = () => [503,'Unavailable']
  await assert.rejects(api.superAdmin.getJobHealth(),{status:503})
})

test('bank payouts require a reference and a matching paid refund', async () => {
  const entry = {id, payout_method:'BANK',status:'APPROVED'}
  handle = () => [200,[entry]]
  await assert.rejects(api.saccoAdmin.getRefundQueue())
  const pay = ref => api.saccoAdmin.markRefundBankPayout(id, ref)
  await assert.rejects(pay('  '), /reference/)
  handle = () => [200,entry]
  await assert.rejects(pay('ABC'))
  handle = c => {
    assert.ok(c.url.endsWith('/refunds/'+id+'/bank-payout/'))
    assert.deepEqual(JSON.parse(c.data), {bank_reference:'ABC'})
    return [200,{...entry,status:'PAID',payout_reference:'ABC'}]
  }
  assert.equal((await pay(' ABC ')).status,'PAID')
})

test('claims use membership IDs and require real verification flags', async () => {
  const claim = {id,membership:id,status:'DOCUMENTS_PENDING',reported_at:'2026-12-01',documents:[],nominee_shares:[]}
  handle = c => {
    assert.deepEqual(JSON.parse(c.data), {membership_id:id})
    return [201,claim]
  }
  assert.deepEqual(await api.saccoAdmin.createDeceasedClaim(id),claim)
  handle = () => [200,[{...claim,documents:[{id,document_type:'DEATH_CERTIFICATE',file_name:'f',is_verified:'false'}]}]]
  await assert.rejects(api.saccoAdmin.getDeceasedClaims())
})

test('insider report reads all loan pages and checks related member and payslip fields', async () => {
  const insider = api.insiderLending
  assert.throws(() => insider.createDeclaration({membership:id,category:'RELATIVE'}), /related member/)
  assert.throws(() => insider.createPayslipInput({membership:id,basic_salary:'1',gross_pay:'9.999'}), /amounts/)
  handle = ({params:{page}}) => [200,{count:2,current_page:page,total_pages:2,next:page===1?'?page=2':null,results:[{loan_id:String(page)}]}]
  assert.deepEqual((await insider.getLoanReport()).map(x => x.loan_id), ['1','2'])
  handle = () => [200,[{id}]]
  await assert.rejects(insider.getPayslipInputs())
})

test('migration distinguishes pending approvals from applied actions for this batch', async () => {
  const m = api.migrationToolkit
  for (const [action,status] of [[m.commitBatch,'COMMITTED'],[m.rollbackBatch,'ROLLED_BACK']]) {
    handle = () => [202,{status:'PENDING',approval_request_id:id}]
    assert.equal((await action(id)).status,'PENDING')
    handle = () => [200,{status,batch_id:id}]
    assert.equal((await action(id)).status,status)
    handle = () => [200,{status,batch_id:'other'}]
    await assert.rejects(action(id))
    handle = () => [200,{status:'COMMIT_FAILED'}]
    await assert.rejects(action(id))
  }
})

test('migration reconciliation preserves member numbers and exact decimal totals', async () => {
  const {parseTotals} = require('../../apps/super-admin/src/pages/MigrationToolkit/reconciliation.ts')
  for (const invalid of ['', 'member_number,amount', 'a,0\na,1', 'a,1,000', 'a,5.555', 'a,NaN','a,1000000000000']) {
    assert.throws(() => parseTotals(invalid))
  }
  const totals = parseTotals('member_number,amount\r\n001,999999999999.99\n002,0.00')
  handle = c => {
    assert.deepEqual(JSON.parse(c.data), {product:'LOANS',totals:{'001':'999999999999.99','002':'0.00'}})
    return [200,{reconciliation_report:{LOANS:{}}}]
  }
  await api.migrationToolkit.reconcile(id,{product:'LOANS',totals})
})

test('public directory preserves filters, handles Django pages and distinguishes outages from empty results', async t => {
  const {searchSaccos} = require('../../apps/website/lib/api.ts')
  const original = global.fetch
  t.after(() => { global.fetch = original })
  global.fetch = async url => {
    const q = new URL(url).searchParams
    assert.equal(q.get('search'),'A & B')
    assert.equal(q.get('sector'),'FINANCE')
    assert.equal(q.get('page_size'),'9')
    assert.equal(q.get('page'),'2')
    return Response.json({success:true,data:{current_page:2,total_pages:3,results:[
      {id,name:'A & B',member_count:40,is_verified:false,membership_open:true}
    ]}})
  }
  const page = await searchSaccos({search:'A & B',sector:'FINANCE',page:2})
  assert.equal(page.results[0].name,'A & B')
  assert.equal(page.hasNext,true)
  global.fetch = async () => Response.json({data:{total_pages:0,results:[]}})
  assert.deepEqual(await searchSaccos(), {results:[],hasNext:false})
  global.fetch = async () => Response.json({}, {status:503})
  await assert.rejects(searchSaccos())
})

test('assistant distinguishes a new chat from a reply and rejects mismatched history', async () => {
  const assistant = api.assistant
  const response = {conversation_id:id,created_at:'2026-12-01',reply:'Hello'}
  for (const selected of [undefined,id]) {
    handle = c => {
      assert.deepEqual(JSON.parse(c.data), selected ? {message:'Hi',conversation_id:id} : {message:'Hi'})
      return [200,response]
    }
    assert.deepEqual(await assistant.sendMessage(id, ' Hi ',selected),response)
  }
  handle = () => [200,{...response,conversation_id:id.slice(0,-1)+'2'}]
  await assert.rejects(assistant.sendMessage(id, 'Hi',id))
  handle = () => [200,[{id,role:'SYSTEM',content:'wrong',created_at:'2026-12-01'}]]
  await assert.rejects(assistant.getMessages(id, id))
  await assert.rejects(assistant.sendMessage(id, 'x'.repeat(2001)))
})

test('elections use schedule fields, self nomination, single checklist decisions and preserved voting windows', async () => {
  const g = api.governance
  const inputs = {election_type:'DELEGATE',seats_available:2,zone:id,voting_closes_at:new Date(Date.now()+86400000).toISOString()}
  handle = c => {
    const body=JSON.parse(c.data)
    if(c.url.endsWith('/nominate/')) {assert.deepEqual(body,{});return [201,{id}]}
    if(c.url.endsWith('/vetting-responses/')) {
      assert.deepEqual(body,{checklist_item_id:3,passed:false})
      return [200,{candidate:id,checklist_item:3,passed:false}]
    }
    if(c.url.endsWith('/open-voting/')) {assert.deepEqual(body,{voting_closes_at:inputs.voting_closes_at});return [200,{id}]}
    assert.deepEqual(body,inputs)
    return [201,{id,status:'DRAFT'}]
  }
  await g.createElection({...inputs,title:'Ignored'})
  await assert.rejects(g.createElection({...inputs,zone:undefined}),/zone/)
  await assert.rejects(g.createElection({...inputs,voting_opens_at:new Date(Date.now()+172800000).toISOString()}),/order/)
  await g.nominateCandidate(id)
  await g.submitVettingResponse(id,{checklist_item_id:3,passed:false})
  await g.openVoting(id,{voting_closes_at:inputs.voting_closes_at})
})

test('meeting agenda and motions include the parent and minutes use POST', async () => {
  const g=api.governance
  const requests=[]
  handle=c=>{requests.push([c.method,c.url,JSON.parse(c.data)]);return [200,{id}]}
  await g.addAgendaItem(id,{order:1,title:'Review'})
  await g.createMotion(id,{title:'Budget',motion_type:'GENERIC'})
  await g.updateMinutes(id,' Minutes ')
  const base='/governance/meetings/'+id+'/'
  assert.deepEqual(requests,[
    ['post',base+'agenda-items/',{order:1,title:'Review',meeting:id}],
    ['post',base+'motions/',{title:'Budget',motion_type:'GENERIC',meeting:id}],
    ['post',base+'minutes/',{content:'Minutes'}],
  ])
})

test('member ballots reject duplicates and recall petitions only send supported fields',async()=>{
  const g=api.governance
  const bodies=[]
  handle=c=>{bodies.push(JSON.parse(c.data));return [201,{id}]}
  await assert.rejects(g.castVote(id,{option_codes:[id,id]}))
  await assert.rejects(g.castVote(id,{option_codes:['RECALL','RETAIN']}))
  await g.castVote(id,{option_codes:[id]})
  await g.castVote(id,{option_codes:['RETAIN']})
  await g.createRecallMotion(id)
  assert.deepEqual(bodies,[{option_codes:[id]},{option_codes:['RETAIN']},{}])
})

test('agriculture settlement selects the payout run, verifies the event and protects bank references',async()=>{
  const a=api.agriculture
  const period=id.slice(0,-1)+'2'
  handle=c=>{
    assert.deepEqual(JSON.parse(c.data),{period})
    return [200,{buyer:id,payout_run:period,id,status:'SETTLED'}]
  }
  await a.settleBuyerArrears(id,period,id)
  await assert.rejects(a.settleBuyerArrears(id,period,period))
  await assert.rejects(a.disburseToAgroDealer(id,{agro_dealer:id,rail:'BANK'}),/reference/)
  handle=c=>{assert.equal(c.data.get('buyer'),id);assert.equal(c.data.get('file').name,'data.csv');return [201,{created:1,skipped:0,errors:[]}]}
  await a.importDeliveriesCsv(new File(['csv'],'data.csv'),id)
})

test('transport operator licence is singular, route IDs numeric, rider and crew files multipart',async()=>{
 const t=api.transport
 handle=()=>[404,{detail:'No operator licence recorded for this SACCO.'}]
 assert.equal(await t.getOperatorLicence(),null)
 handle=()=>[200,{licence_number:'L'}]
 assert.equal((await t.getOperatorLicence()).licence_number,'L')
 handle=c=>{assert.deepEqual(JSON.parse(c.data),{route:1,name:'End'});return [201,{id:1}]}
 await t.createTerminus({route:1,name:'End'})
 const form=new FormData()
 form.append('membership',id)
 handle=c=>{assert.equal(c.data.get('membership'),id);return [201,{}]}
 await t.registerBodaRider(form)
 handle=c=>{assert.equal(c.data.get('expires_on'),'2027-02-03');assert.equal(c.data.get('document_type'),'CONTRACT');return [201,{}]}
 await t.addCrewDocument(id,'CONTRACT',new File(['abc'],'contract.pdf'),'2027-02-03')
})

test('bursary application preserves exact income and Django dependant field names',async()=>{
 const app={membership:id,dependant_name:'Kim',dependant_relationship:'Child',household_income_monthly:'0.00',dependents_in_school:1,requested_amount:'12.25'}
 handle=c=>{assert.deepEqual(JSON.parse(c.data),app);return [201,{id,membership:id,status:'SUBMITTED'}]}
 await api.education.submitBursaryApplication(app)
 assert.throws(()=>api.education.submitBursaryApplication({...app,requested_amount:'0'}))
})

test('emergency release handles step-up, pending approval and executed release',async()=>{
 const request=api.healthcare.requestApprovalEmergencyBosaRelease
 handle=()=>[428,{detail:'Verify'}]
 await assert.rejects(request(id),err=>err.status===428)
 handle=c=>{assert.deepEqual(JSON.parse(c.data),{verification_code:'123456'});return [202,{status:'PENDING',approval_request_id:id}]}
 assert.equal((await request(id,'123456')).status,'PENDING')
 handle=()=>[200,{status:'RELEASED',release_id:id,withdrawal_reference:'R'}]
 assert.equal((await request(id)).withdrawal_reference,'R')
 handle=()=>[200,{}]
 await assert.rejects(request(id))
})

test('remote employer verification links evidence and review outcomes to the selected verification',async()=>{
 const t=api.technology
 handle=c=>{assert.equal(c.data.get('kind'),'PAY_EVIDENCE');return [201,{id,verification:id,kind:'PAY_EVIDENCE'}]}
 await t.uploadRemoteEmployerVerificationDocument(id,'PAY_EVIDENCE',new File(['doc'],'pay.pdf'))
 handle=()=>[200,{id,status:'REJECTED'}]
 await assert.rejects(t.approveRemoteEmployerVerification(id))
 await t.rejectRemoteEmployerVerification(id,'Missing records')
})

test('finance validates subscription transitions and exact group amounts',async()=>{
 const f=api.finance
 handle=()=>[200,{subscription:{id,status:'WITHDRAWAL_PENDING'},payout:{}}]
 await f.withdrawInvestmentSubscription(id)
 await assert.rejects(f.confirmWithdrawInvestmentSubscription(id))
 handle=()=>[200,{id,status:'CLOSED'}]
 await f.confirmWithdrawInvestmentSubscription(id)
 handle=c=>{assert.deepEqual(JSON.parse(c.data),{amount:'9007199254740993.25'});return [202,{approval_request_id:id,status:'PENDING'}]}
 await f.withdrawGroupSubaccount(id,'9007199254740993.25')
 assert.throws(()=>f.depositGroupSubaccount(id,'0'))
})

test('retail repayments use the advance ID and check the returned balance',async()=>{
 const r=api.retail, invoice=id.slice(0,-1)+'2'
 handle=c=>{
   assert.ok(c.url.endsWith('/invoice-advances/'+id+'/repayment/'))
   assert.deepEqual(JSON.parse(c.data),{amount:'99.25',reference:'Paid'})
   return [200,{id,invoice,status:'ACTIVE',outstanding_balance:'23.50'}]
 }
 assert.equal((await r.repayInvoiceAdvance(id,{amount:'99.25',reference:'Paid'})).outstanding_balance,23.5)
 handle=()=>[200,{id:invoice,invoice,status:'REPAID',outstanding_balance:0}]
 await assert.rejects(r.repayInvoiceAdvance(id,{amount:'10'}))
 assert.throws(()=>r.repayInvoiceAdvance(id,{amount:'-10'}))
})

test('external guarantor onboarding and review respect Django SMS and approval states', async()=>{
 const g=api.saccoAdmin, photo=new File(['img'],'front.png')
 const request={full_name:'Test Person',phone_number:'0712345678',id_number:'00123456',employment_status:'EMPLOYED',monthly_income:'1000',guarantee_amount:'110.50',id_front:photo}
 handle=c=>{
   assert.equal(c.data.get('id_front').name,'front.png')
   assert.equal(c.data.get('id_number'),'00123456')
   return [201,{id,loan:id,status:'PENDING_SMS'}]
 }
 await api.loans.submitExternalGuarantor(id,request)
 await assert.rejects(api.loans.submitExternalGuarantor(id,{...request,guarantee_amount:99}))
 handle=()=>[200,['ACCEPTED','UNDER_ADMIN_REVIEW','EXPIRED'].map((status,i)=>({...request,id:id.slice(0,-1)+i,loan:id,status,created_at:'2026-12-17'}))]
 const rows=(await g.getExternalGuarantors()).results
 assert.deepEqual(rows.map(r=>r.can_approve),[true,false,false])
 assert.equal(rows[2].can_reject,false)
 handle=c=>{assert.equal(c.method,'patch');assert.deepEqual(JSON.parse(c.data),{action:'APPROVE',admin_notes:'OK'});return [200,{id,status:'APPROVED_BY_ADMIN'}]}
 await g.reviewExternalGuarantor(id,{action:'approve',notes:' OK '})
 handle=()=>[200,{id,status:'ACCEPTED'}]
 await assert.rejects(g.reviewExternalGuarantor(id,{action:'reject'}))
})

test('operational reports preserve Django scope, dates, detailed rows and reject incomplete exports',async()=>{
 client.setSaccoId(id)
 const report={success:true,sacco_id:id,type:'contributions',from_date:'2026-01-01',to_date:'2026-02-01',
  data:{transaction_count:1,total_amount:'123.45',by_month:[{month:'2026-01-01',total_amount:'123.45',transaction_count:1}]}}
 handle=()=>[200,report]
 const download=()=>api.saccoAdmin.downloadReport({type:'contributions'})
 const file=await download()
 assert.ok(file.filename.includes('2026-01-01_2026-02-01'))
 assert.match(await file.blob.text(),/2026-01-01,1,123.45/)
 await assert.rejects(api.saccoAdmin.getReports({type:'contributions',from_date:'2026-01-02'}))
 handle=()=>[200,{...report,sacco_id:id.slice(0,-1)+'2'}]
 await assert.rejects(download())
 handle=()=>[200,{...report,data:{...report.data,by_month:[]}}]
 await assert.rejects(download())
})

test('loan data tapes verify completeness and refuse empty or non-file responses',async()=>{
 client.setSaccoId(id)
 const report={template:'sample',template_status:'SAMPLE',template_version:'1',rows:2,complete_rows:1,percent_complete:'50.0',
  columns:[{header:'Grade',required:true,filled:1,missing:1}],incomplete_rows:[{loan_id:id,missing_required:['Grade']}]}
 handle=()=>[200,report]
 assert.equal((await api.lending.getDataTapeCompleteness('sample')).percent_complete,50)
 await assert.rejects(api.lending.getDataTapeCompleteness('other'))
 await assert.rejects(api.lending.exportDataTape('sample'))
 handle=c=>[200,new Blob([c.params.file_format],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})]
 assert.equal(await (await api.lending.exportDataTape('sample','xlsx')).text(),'xlsx')
})

test('audit summary exports every filtered page, quotes cells and detects repeated rows',async()=>{
 const filters={action:'UPDATE',user:'member'}
 let duplicate=false
 handle=({params})=>{
   assert.equal(params.user,filters.user)
   assert.equal(params.action,filters.action)
   const page=params.page
   return [200,{success:true,data:{current_page:page,total_pages:2,count:2,next:page===1?'?page=2':null,
     results:[{id:duplicate?1:page,created_at:'2026-12-17',action:'UPDATE',user_email:'=member,'+page,old_values:{test:'private detail'}}]}}]
 }
 const csv=await (await api.saccoAdmin.exportAuditLogs(filters)).text()
 assert.match(csv,/'=member,2/)
 assert.doesNotMatch(csv,/private detail/)
 duplicate=true
 await assert.rejects(api.saccoAdmin.exportAuditLogs(filters))
})

test('asset documents submit both dates and verify the asset and document type',async()=>{
 const upload=()=>api.lending.addDocument(id,'LOGBOOK',new File(['file'],'book.pdf'),'2027-01-01','2026-01-01')
 handle=c=>{
   assert.equal(c.data.get('issued_on'),'2026-01-01')
   assert.equal(c.data.get('expires_on'),'2027-01-01')
   assert.equal(c.data.get('file').name,'book.pdf')
   return [201,{id,asset:id,document_type:'LOGBOOK'}]
 }
 await upload()
 handle=()=>[201,{id,asset:id,document_type:'OTHER'}]
 await assert.rejects(upload())
})

test('income review posts corrected months, obligations and required rejection notes',async()=>{
  const review={months:[{month:'2026-11-01',net_income:'2999.45'}],verified_obligations:'40.00',notes:'Adjusted'}
  handle=c=>{assert.deepEqual(JSON.parse(c.data),review);return [200,{id,status:'APPROVED'}]}
  await api.lending.approveIncomeVerification(id,review)
  await assert.rejects(api.lending.rejectIncomeVerification(id,'   '))
  handle=c=>{assert.deepEqual(JSON.parse(c.data),{notes:'Missing evidence'});return [200,{id,status:'REJECTED',review_notes:'Missing evidence'}]}
  await api.lending.rejectIncomeVerification(id,' Missing evidence ')
})

test('income corrections reject negative monthly amounts before posting', async()=>{
  await assert.rejects(api.lending.approveIncomeVerification(id,{months:[{month:'2026-11-01',net_income:'-1'}]}),/non-negative/)
})

test('member income history, submission and dated evidence use the selected SACCO',async()=>{
  const sacco='7db65bf3-b9e9-4920-a501-adb316af4dbb'
  const path='/lending/me/income-verifications/'
  const body={months:[{month:'2026-10-01',net_income:'300.00'}],declared_monthly_obligations:'20.00'}
  const row={id,membership:id,status:'PENDING',...body,evidence:[]}
  const doc={kind:'INVOICES',period_start:'2026-10-01',period_end:'2026-10-31'}
  handle=c=>{
    assert.equal(c.headers.get('X-Sacco-ID'),sacco)
    if(c.method==='get'){assert.equal(c.url,path);return [200,[row]]}
    if(c.url===path){assert.deepEqual(JSON.parse(c.data),body);return [201,row]}
    assert.equal(c.url,path+id+'/evidence/')
    for(const [k,v] of Object.entries(doc))assert.equal(c.data.get(k),v)
    assert.ok(c.data.get('file') instanceof Blob)
    return [201,{id,...doc,file:'/media/file.jpg'}]
  }
  await api.lending.getMyIncomeVerifications(sacco,id)
  await assert.rejects(api.lending.getMyIncomeVerifications(sacco,sacco),/invalid data/)
  await api.lending.submitIncomeVerification(sacco,id,body)
  await assert.rejects(api.lending.submitIncomeVerification(sacco,id,{...body,months:[...body.months,...body.months]}),/only once/)
  const file=new Blob(['a'])
  await api.lending.addIncomeVerificationEvidence(sacco,id,{...doc,file})
  await assert.rejects(api.lending.addIncomeVerificationEvidence(sacco,id,{...doc,file,period_end:'2026-09-30'}),/precedes/)
})

test('voting cannot be opened outside its scheduled window',async()=>{
  let calls=0
  handle=()=>{calls++;return [200,{id}]}
  await assert.rejects(api.governance.openVoting(id,{voting_opens_at:new Date(Date.now()+60000).toISOString()}),/not started/)
  await assert.rejects(api.governance.openVoting(id,{voting_closes_at:new Date(Date.now()-60000).toISOString()}),/expired/)
  assert.equal(calls,0)
})

test('public catalogue fetches effective tiers anonymously and preserves null, zero and estimates',async t=>{
  const {getPricingCatalog}=require('../../apps/website/lib/api.ts')
  const tier={code:'NATIONAL',name:'National',min_members:10000,max_members:null,onboarding_fee:'0.00',monthly_fee:null}
  const service={code:'AI',name:'AI',activation_fee:null,monthly_base_fee:0,per_use_rate:'0.50',unit_label:'per prompt',rate_is_planning_estimate:true}
  let response={subscription_tiers:[tier],connect_services:[service]}
  const fetch=t.mock.method(global,'fetch',async()=>({ok:true,json:async()=>response}))
  assert.deepEqual(await getPricingCatalog(),response)
  const [url,options]=fetch.mock.calls[0].arguments
  assert.ok(url.endsWith('/api/v1/billing/pricing/public/'))
  assert.equal(options.cache,'no-store')
  assert.equal(options.headers,undefined)
  response={...response,subscription_tiers:[{...tier,monthly_fee:''}]}
  assert.equal(await getPricingCatalog(),null)
  fetch.mock.mockImplementation(async()=>{throw Error('offline')})
  assert.equal(await getPricingCatalog(),null)
})

test('quotes keep private versions, unknown rates and tenant identity across stale checks',async()=>{
 const other='00000000-0000-4000-8000-000000000002'
 const quote={id,sacco_id:other,tier_code:'ENTERPRISE',member_count_used:3200,tier_version_id:id,subscription_override_version_id:null,quoted_at:'2026-12-15T08:00:00+03:00',expires_at:null,subscription_fee:null,onboarding_fee:'0.00',connect_rate_quotes:{AI:{rate:null,service_version_id:null,activation_version_id:id},IDENTITY:{rate:'2.55',service_version_id:id,activation_version_id:id}}}
 handle=c=>{assert.equal(c.url,'/billing/pricing/fee-preview/'+other+'/');assert.equal(c.headers.get('X-Sacco-ID'),other);return [200,quote]}
 const preview=await api.pricing.createQuote(other)
 assert.equal(preview.subscription_fee,null)
 assert.equal(preview.onboarding_fee,0)
 assert.equal(preview.connect_rate_quotes.IDENTITY.rate,2.55)
 const result={quote,stale:true,reasons:['EXPIRED','CONNECT_RATE_CHANGED:IDENTITY']}
 handle=c=>{assert.equal(c.url,'/billing/pricing/quotes/'+id+'/');return [200,result]}
 assert.deepEqual((await api.pricing.checkQuote(other,id)).reasons,result.reasons)
 await assert.rejects(api.pricing.checkQuote(id,id),/invalid data/)
 handle=()=>[200,result]
 await assert.rejects(api.pricing.checkQuote(other,other),/invalid data/)
 handle=()=>[200,quote]
 await assert.rejects(api.pricing.createQuote(id),/invalid data/)
})
test('missing group headcounts use every financial page and allow unassigned numbers',async()=>{
 handle=c=>{
  assert.equal(c.url,'/billing/group-entities/missing-member-count/')
  const page=c.params.page
  return [200,{success:true,data:{count:2,current_page:page,total_pages:2,next:page===1?'?page=2':null,results:[{id:id.slice(0,-1)+page,sacco_name:'Central',user_email:'group@example.com',member_number:null,status:'APPROVED',application_date:'2026-12-01T00:00:00Z'}]}}]
 }
 assert.equal((await api.superAdmin.missingMemberCounts()).length,2)
})

const billingInvoice = {id,sacco_id:id,sacco_name:'Alpha',invoice_number:'SS-2026-12-001',invoice_type:'RECURRING',billing_month:'2026-12-01',
  total_amount:'0.30',line_items_count:2,status:'draft',sent_at:null,paid_at:null,due_date:'2027-01-08',days_overdue:0,pdf_url:''}
const feeRow = (transaction_type,fee)=>({transaction_type,gross_amount:fee,net_amount:fee,platform_fee:fee,fee_model:'usage',rate_applied:'2 SMS @ KES 0.10',created_at:'2026-12-01T00:00:00Z',transaction_ref:null})
const feeSummary=fee=>({count:1,total_fee:fee,total_gross_amount:fee})
test('F17 VAT on an invoice is not mistaken for a missing charge',async()=>{
 const one={...billingInvoice,invoice_type:'ONBOARDING',line_items_count:1,line_items:[feeRow('onboarding_fee','100.00')],by_type:{onboarding_fee:feeSummary('100.00')}}
 handle=()=>[200,{...one,subtotal_amount:'100.00',vat_rate:'16.00',vat_amount:'16.00',total_amount:'116.00',prices_include_vat:false,terms_version:2}]
 assert.equal((await api.saccoAdmin.getInvoice(id)).vat_amount,16)
 handle=()=>[200,{...one,subtotal_amount:'86.21',vat_rate:'16.00',vat_amount:'13.79',total_amount:'100.00',prices_include_vat:true}]
 assert.equal((await api.saccoAdmin.getInvoice(id)).prices_include_vat,true)
 handle=()=>[200,{...one,vat_amount:'16.00',total_amount:'120.00'}]
 await assert.rejects(api.saccoAdmin.getInvoice(id),/totals/)
})
test('onboarding invoices stay separate from monthly subscriptions and Connect charges',async()=>{
 const monthly={...billingInvoice,line_items:[feeRow('subscription_fee','0.10'),feeRow('connect_sms_usage','0.20')],
 by_type:{subscription_fee:feeSummary(0.1),connect_sms_usage:feeSummary('0.20')}}
 const one={...billingInvoice,invoice_number:'SS-ONB-2026-12-001',invoice_type:'ONBOARDING',line_items_count:1,line_items:[feeRow('onboarding_fee','0.30')],by_type:{onboarding_fee:feeSummary('0.30')}}
 handle=()=>[200,monthly]
 const detail=await api.saccoAdmin.getInvoice(id)
 assert.equal(detail.line_items[1].transaction_ref,null)
 assert.equal(detail.line_items[1].rate_applied,'2 SMS @ KES 0.10')
 handle=()=>[200,one]
 assert.equal((await api.saccoAdmin.getInvoice(id)).invoice_type,'ONBOARDING')
 handle=()=>[200,{...monthly,total_amount:'1.00'}]
 await assert.rejects(api.saccoAdmin.getInvoice(id),/totals/)
 handle=()=>[200,{...monthly,line_items:monthly.line_items.slice(1)}]
 await assert.rejects(api.saccoAdmin.getInvoice(id),/lines/)
 handle=()=>[200,{...one,invoice_type:'RECURRING'}]
 await assert.rejects(api.saccoAdmin.getInvoice(id),/line type/)
 handle=()=>[200,{...one,id:id.slice(0,-1)+'2'}]
 await assert.rejects(api.saccoAdmin.getInvoice(id),/invalid data/)
 handle=()=>[200,[one]]
 assert.equal((await api.saccoAdmin.getInvoices()).results[0].invoice_type,'ONBOARDING')
 handle=()=>[200,{billing_month:'2026-12-01',transactions_count:2,projected_invoice_total:'0.30',by_type:monthly.by_type,note:'Preview'}]
 assert.equal((await api.saccoAdmin.getCurrentMonthBilling()).projected_invoice_total,0.3)
})
test('Connect activation and one-off invoices load and hold only their own line type',async()=>{
 const oneOff=(invoice_type,type,extra={})=>({...billingInvoice,invoice_type,line_items_count:1,
  line_items:[{...feeRow(type,'0.30'),...extra}],by_type:{[type]:feeSummary('0.30'),subscription_fee:{count:0,total_fee:'0.00',total_gross_amount:'0.00'}}})
 const activation=oneOff('CONNECT_ACTIVATION','connect_activation_fee')
 const charge=oneOff('MANUAL_CHARGE','manual_charge',{description:'On-site training'})
 handle=()=>[200,activation]
 // Older responses carry no description.
 assert.equal((await api.saccoAdmin.getInvoice(id)).line_items[0].description,'')
 handle=()=>[200,charge]
 assert.equal((await api.saccoAdmin.getInvoice(id)).line_items[0].description,'On-site training')
 handle=()=>[200,[activation,charge]]
 assert.deepEqual((await api.saccoAdmin.getInvoices()).results.map(i=>i.invoice_type),['CONNECT_ACTIVATION','MANUAL_CHARGE'])
 for(const invoice_type of ['RECURRING','ONBOARDING','CONNECT_ACTIVATION']){
  handle=()=>[200,{...charge,invoice_type}]
  await assert.rejects(api.saccoAdmin.getInvoice(id),/line type/)
 }
 const monthly=['connect_ussd_usage','connect_monthly_fee']
 handle=()=>[200,{...billingInvoice,total_amount:'0.60',line_items:monthly.map(t=>feeRow(t,'0.30')),by_type:Object.fromEntries(monthly.map(t=>[t,feeSummary('0.30')]))}]
 assert.equal((await api.saccoAdmin.getInvoice(id)).line_items.length,2)
})
test('one-off charges are validated first and posted exactly once',async()=>{
 let calls=0
 handle=c=>{calls++;assert.equal(c.method,'post');assert.equal(c.url,'/billing/saccos/'+id+'/manual-charge/');assert.ok(c.headers['Idempotency-Key'])
  assert.deepEqual(JSON.parse(c.data),{description:'Training',amount:'1500.50'})
  return [201,{invoice_id:id,invoice_number:'SS-MCH-2026-12-001',line_item_id:id,amount:'1500.50',description:'Training',status:'draft'}]}
 assert.equal((await api.superAdmin.addManualCharge(id,{description:' Training ',amount:'1500.50'})).invoice_number,'SS-MCH-2026-12-001')
 for(const amount of ['0','-1','1.005','1e3','100000000','']) assert.throws(()=>api.superAdmin.addManualCharge(id,{description:'Training',amount}))
 assert.throws(()=>api.superAdmin.addManualCharge(id,{description:'  ',amount:'1'}))
 assert.equal(calls,1)
 handle=()=>{calls++;return [503,{}]}
 await assert.rejects(api.superAdmin.addManualCharge(id,{description:'Training',amount:'1'}),e=>e.status===503)
 assert.equal(calls,2)
})
test('SACCOs missing pricing are read across every page',async()=>{
 handle=c=>{assert.equal(c.url,'/billing/saccos/missing-pricing/');const page=c.params.page
  return [200,{success:true,data:{count:2,current_page:page,total_pages:2,next:page===1?'?page=2':null,results:[{sacco_id:id.slice(0,-1)+page,sacco_name:'Central',tier_code:'enterprise',tier_name:'Enterprise',missing_subscription_fee:true,missing_onboarding_fee:false}]}}]}
 assert.equal((await api.superAdmin.getSaccosMissingPricing()).length,2)
})
test('a suspended SACCO notifies the host app and keeps the backend explanation',async()=>{
 let notices=0
 client.onBillingSuspended(()=>notices++)
 handle=()=>[402,{success:false,message:'Please pay your invoice.',errors:{detail:'Please pay your invoice.'},error_code:'BILLING_SUSPENDED',status_code:402}]
 await assert.rejects(apiCall('POST','/anything/',{}),e=>e.code==='BILLING_SUSPENDED'&&e.status===402&&e.message==='Please pay your invoice.')
 client.onBillingSuspended(null)
 assert.equal(notices,1)
})
test('a PDF that has not been rendered yet gives a clear message',async()=>{
 handle=()=>[404,new Blob(['{}'])]
 await assert.rejects(api.saccoAdmin.downloadInvoice(id),/not ready yet/)
})
test('payment confirmation checks the invoice and PDF downloads use the binary route',async()=>{
 const payment={amount:0.3,payment_ref:'bank-1',payment_method:'bank'}
 handle=c=>{assert.equal(c.url,'/billing/invoices/'+id+'/mark-paid/');assert.deepEqual(JSON.parse(c.data),payment);return [200,{detail:'Paid',invoice_id:id,payment_id:id,status:'paid',sacco_is_billing_suspended:true}]}
 assert.equal((await api.superAdmin.markInvoicePaid(id,payment)).sacco_is_billing_suspended,true)
 handle=()=>[200,{detail:'Paid',invoice_id:id.slice(0,-1)+'2',payment_id:id,status:'paid',sacco_is_billing_suspended:true}]
 await assert.rejects(api.superAdmin.markInvoicePaid(id,payment))
 handle=c=>{assert.equal(c.params,undefined);return [200,new Blob(['%PDF-1.4'])]}
 assert.equal((await api.saccoAdmin.downloadInvoice(id)).filename,'invoice_'+id+'.pdf')
 handle=()=>[200,new Blob(['error'])]
 await assert.rejects(api.saccoAdmin.downloadInvoice(id),/PDF unavailable/)
})

test('payment setup approval must confirm the selected submission and SACCO before reporting success',async()=>{
 const sacco=id.slice(0,-1)+'2'
 handle=c=>{
  assert.equal(c.url,'/accounts/payment-config/submissions/'+id+'/approve/')
  assert.equal(c.method,'post')
  return [200,{id,sacco,status:'APPROVED'}]
 }
 assert.equal((await api.superAdmin.approvePaymentConfigSubmission(id,sacco)).status,'APPROVED')
 await assert.rejects(api.superAdmin.approvePaymentConfigSubmission(id,id),/invalid data/)
 handle=()=>[200,{id,sacco,status:'VERIFIED'}]
 await assert.rejects(api.superAdmin.approvePaymentConfigSubmission(id,sacco),/invalid data/)
})

test('revenue uses posted invoices by billing month without inventing missing zeros',async()=>{
 const summary={total_revenue_all_time:'2040.80',revenue_this_month:'40.80',revenue_last_month:'2000.00',
  outstanding_invoices_count:0,outstanding_invoices_total:'0',overdue_invoices_count:0,suspended_saccos_count:0,
  by_sacco:[{sacco_name:'Union',total_invoiced:'2040.80',total_paid:'2040.80',outstanding:'0'}],
  by_month:[{month:'2026-12-01',total_invoiced:'40.80',total_paid:'40.80'}]}
 handle=c=>{assert.equal(c.url,'/billing/revenue/summary/');return [200,summary]}
 const revenue=await api.superAdmin.getRevenueSummary()
 assert.equal(revenue.by_month[0].total_paid,40.8)
 assert.equal(revenue.outstanding_invoices_total,0)
 delete summary.revenue_this_month
 await assert.rejects(api.superAdmin.getRevenueSummary(),/invalid data/)
})

test('assistant sends the selected SACCO on every page, message and reply', async () => {
  const other = id.slice(0,-1)+'2'
  client.setSaccoId(other)
  const calls = []
  handle = ({headers, url, params}) => {
    assert.equal(headers.get('X-Sacco-ID'), id)
    calls.push(url)
    if (url.endsWith('/chat/')) return [200, {conversation_id: other, reply:'OK', created_at:'2027-01-01'}]
    if (url.endsWith('/messages/')) return [200, []]
    return [200, {results:[{id:params.page === 1 ? id : other, created_at:'today',last_active_at:'today'}],
      count:2, current_page:params.page, total_pages:2, next: params.page === 1 ? '/?page=2' : null}]
  }
  await api.assistant.getConversations(id)
  await api.assistant.getMessages(id, other)
  await api.assistant.sendMessage(id, 'Hello', other)
  assert.equal(calls.length, 4)
})

test('migration keeps the dry run fingerprint and surfaces a changed batch without retrying', async () => {
  let commits = 0
  const batch_fingerprint = 'a'.repeat(64)
  handle = ({url}) => {
    if (url.endsWith('/dry-run/')) return [200, {success:true, data:{status:'VALIDATED', validation_report:{}, batch_fingerprint}}]
    assert.ok(url.endsWith('/commit/'))
    commits++
    return [409, {success:false, error_code:'BATCH_CHANGED', message:'Files changed', errors:{}, status_code:409}]
  }
  assert.equal((await api.migrationToolkit.runDryRun(id)).batch_fingerprint, batch_fingerprint)
  await assert.rejects(api.migrationToolkit.commitBatch(id), {code:'BATCH_CHANGED', status:409})
  assert.equal(commits, 1)
})

test('F-00 revenue preserves reported balances, credits and line types alongside legacy months', async () => {
  const month = {
    month:'2027-01', billed:'185000.00', collected:'160000.00', owed:'25000.00', credits:'0.00',
    by_type:{SUBSCRIPTION:'150000.00', CONNECT_MONTHLY:'20000.00', USAGE:'15000.00'},
    saas_fees:'150000.00', transaction_fees:'0.00', total_mrr:'150000.00',
  }
  handle = () => [200, {success:true, data:[month]}]
  const [row] = await api.superAdmin.getRevenueChart()
  assert.deepEqual(row, {...month,saas_fees:150000,transaction_fees:0,total_mrr:150000})
  handle = () => [200, [{month:'2026-12',saas_fees:'0',transaction_fees:'2.00',total_mrr:'2.00'}]]
  assert.equal((await api.superAdmin.getRevenueChart())[0].owed, undefined)
  for (const invalid of [{...month, credits:undefined}, {...month, owed:'bad'}, {...month, by_type:{SMS:12}}]) {
    handle = () => [200, [invalid]]
    await assert.rejects(api.superAdmin.getRevenueChart())
  }
})

test('F01 capabilities respect disabled features and retain pre-switchboard behaviour', async () => {
  const { featureState } = require('@saccosphere/schemas')
  const payload = {organisation:{type:'SACCO',type_label:'SACCO'},terms:{organisation:'SACCO',organisations:'SACCOs',member:'member',members:'members'},
    features:{SAVINGS:{enabled:true,reason:null},SASRA_RETURNS:{enabled:false,reason:'LICENCE'}},features_version:14}
  handle = ({headers}) => {assert.equal(headers.get('X-Sacco-ID'),id);return [200,{success:true,data:payload}]}
  const data = await api.auth.getCapabilities(id)
  assert.deepEqual(data,payload)
  assert.equal(featureState(data,'SASRA_RETURNS').reason,'LICENCE')
  assert.equal(featureState(data,'UNKNOWN').enabled,false)
  assert.equal(featureState({},'SAVINGS').enabled,true)
  assert.equal(featureState(undefined,'SAVINGS').enabled,false)
  handle = () => [200,{features:{SAVINGS:{enabled:'false'}}}]
  await assert.rejects(api.auth.getCapabilities(id))
})

test('F01 organisation change previews blockers and queues a separate decision', async () => {
  const to_type = 'COOPERATIVE'
  handle = ({url,data,params}) => {
    if (url.endsWith('/superadmin/saccos/')) {assert.equal(params.organisation_type,to_type);return [200,[]]}
    if (url.endsWith('/preview/')) {
      assert.deepEqual(JSON.parse(data),{to_type})
      return [200,{allowed:false,blockers:[{code:'SAVINGS_BALANCES',count:120}],features_lost:['SAVINGS'],features_gained:[]}]
    }
    assert.equal(url,'/sectors/saccos/'+id+'/organisation-type/')
    assert.deepEqual(JSON.parse(data),{to_type,reason:'Reclassification'})
    return [202,{success:true,error_code:'APPROVAL_REQUIRED',data:{approval_request_id:id}}]
  }
  await api.superAdmin.getSaccos(to_type)
  assert.equal((await client.organisations.preview(id,to_type)).blockers[0].count,120)
  await assert.rejects(client.organisations.request(id,to_type,' '))
  assert.equal((await client.organisations.request(id,to_type,'Reclassification')).approval_request_id,id)
})

test('F01 menus and deep links share feature checks and explain server denials', async () => {
  const {pageEnabled} = require('../../apps/sacco-admin/src/hooks/access.ts')
  for (const path of ['/governance','/GOVERNANCE/','/reports/sasra','/loans/123']) {
    assert.equal(pageEnabled({features:{}},path),false)
    assert.equal(pageEnabled({},path),true)
  }
  assert.ok(pageEnabled({features:{GOVERNANCE:{enabled:true,reason:null}}},'/governance'))
  handle = () => [403,{error_code:'FEATURE_DISABLED',errors:{feature:'SAVINGS'}}]
  await assert.rejects(api.auth.getCapabilities(id),{code:'FEATURE_DISABLED',message:'Not part of your plan · SAVINGS'})
})

test('F02 permissions guard deep links and missing cards, templates use exact payload',async()=>{
  const {canOpen,canSeeCard}=require('../../apps/sacco-admin/src/hooks/access.ts')
  assert.equal(canOpen('/',[]),false)
  assert.equal(canOpen('/members/123',['MEMBER_LIST_VIEW']),false)
  assert.equal(canOpen('/members/123',['MEMBER_DETAIL_VIEW']),true)
  assert.equal(canSeeCard([], 'SAVINGS'),false)
  assert.equal(canSeeCard(['DASHBOARD_LOANS_VIEW'],'LOANS'),true)
  handle=({url,data})=>{
    if(url.endsWith('/stats/'))return [200,{sacco_id:id,total_members:5}]
    if(url.endsWith('/role-templates/'))return [200,[{code:'LOANS_OFFICER',name:'Loans officer',description:'Review applications',permissions:[],usual_scope:'BRANCHES'}]]
    assert.deepEqual(JSON.parse(data),{from_template:'LOANS_OFFICER',name:'Loans officer'})
    return [202,{approval_request_id:id}]
  }
  assert.equal((await api.saccoAdmin.getDashboard()).total_savings_kes,undefined)
  const [template]=await api.adminRoles.templates()
  assert.equal(template.description,'Review applications')
  assert.equal((await api.adminRoles.fromTemplate(template.code,template.name)).approval_request_id,id)
})

test('F03 branches page completely, use public slug and retain branch conflict counts',async()=>{
  const item={id,name:'Kisumu branch',code:'KSM',county:'Kisumu',region:null,address:'...',phone:'+2547',is_head_office:false,status:'OPEN',opened_on:null,closed_on:null,member_count:412}
  handle=({url,method,data})=>{
    if(url.endsWith('/close/'))return [409,{error_code:'BRANCH_NOT_EMPTY',counts:{members:412,open_loans:9}}]
    if(url.includes('/public/')){assert.equal(url,'/branches/public/kisumu/');return [200,[item]]}
    if(method==='post'){assert.deepEqual(JSON.parse(data),{code:item.code,name:item.name,region_id:id,opened_on:null,county:item.county,address:item.address,phone:item.phone});return [201,item]}
    if(method==='patch'){assert.deepEqual(JSON.parse(data),{region_id:null});return [200,item]}
    return [200,{results:[item],next:null}]
  }
  assert.equal((await client.branches.list())[0].member_count,412)
  assert.equal((await client.branches.publicList('kisumu'))[0].county,'Kisumu')
  await client.branches.create({...item,region_id:id})
  await client.branches.edit(id,{region_id:null})
  await assert.rejects(client.branches.close(id),{code:'BRANCH_NOT_EMPTY',details:{error_code:'BRANCH_NOT_EMPTY',counts:{members:412,open_loans:9}}})
})

test('F04 narrows requests, drops branch on SACCO change and scopes assignments',async()=>{
  client.setSaccoId(id)
  client.setBranchId(id)
  handle=({headers,url,data})=>{
    if(url.includes('capabilities')) assert.equal(headers.get('X-Branch-ID'),undefined)
    else assert.equal(headers.get('X-Branch-ID'),id)
    if(data)assert.deepEqual(JSON.parse(data),{target_user_id:id,role_id:id,scope:{kind:'BRANCHES',branch_ids:[id],region_ids:[]}})
    return [200,{}]
  }
  await api.auth.getCapabilities()
  await client.assignScope(id,id,'BRANCHES',[id])
  assert.throws(()=>client.assignScope(id,id,'REGIONS',[]))
  client.setSaccoId(id.slice(0,-1)+'2')
  assert.equal(client.getBranchId(),null)
})

test('F05 snapshot health validates states and missing first date',async()=>{
  handle=({url})=>{assert.equal(url,'/intelligence/super/snapshot-status/');return [200,['OK','LATE','FAILED'].map(status=>({
    sacco_id:id,sacco_name:'Pilot',last_business_date:status==='FAILED'?null:'2027-01-14',days_kept:30,status
  }))]}
  assert.equal((await client.snapshotStatus())[2].last_business_date,null)
  handle=()=>[200,[{status:'UNKNOWN'}]]
  await assert.rejects(client.snapshotStatus())
})

test('F06 limits require decimal strings and increases stay pending',async()=>{
  handle=({method,data,params,url})=>{
    if(method==='patch'){
      assert.deepEqual(JSON.parse(data),{monthly_limit:'8000.00'})
      return [202,{data:{approval_request_id:id},success:true,error_code:'APPROVAL_REQUIRED'}]
    }
    if(url.endsWith('usage/')){assert.equal(params.month,'2027-01');return [200,{by_task:[{task:'MORNING_BRIEF',calls:22,cost:'310.00'}],total:'1240.50'}]}
    return [200,{monthly_limit:'5000.00',spent_this_month:'1240.50',warn_at_percent:80,status:'OK',currency:'KES'}]
  }
  assert.equal((await client.gateway.settings()).status,'OK')
  assert.equal((await client.gateway.usage('2027-01')).total,'1240.50')
  assert.equal((await client.gateway.limit('8000.00')).approval_request_id,id)
  await assert.rejects(client.gateway.limit('8000'))
})

test('F07 member and admin transfer bodies differ, approval does not imply settlement',async()=>{
  handle=({url,method,headers,data})=>{
    if(url.includes('/members/me/')){
      assert.equal(headers.get('X-Sacco-ID'),id)
      if(method==='get')return [200,{success:true,data:null}]
      assert.deepEqual(JSON.parse(data),{sacco_id:id,to_branch_id:id,reason:'Move'})
    }else assert.deepEqual(JSON.parse(data),{membership_id:id,to_branch_id:id,reason:'Move'})
    return [202,{approval_request_id:id}]
  }
  assert.equal(await client.transfers.mine(id),null)
  await client.transfers.ask(id,id,'Move')
  assert.equal((await client.transfers.submit(id,id,'Move')).approval_request_id,id)
})

test('F08 agent proposal review, pause and second-approval contracts',async()=>{
  const agents=client.agents
  const row={id,agent:{id,name:'Arrears follow-up'},action:'SEND_APPROVED_MESSAGE',subject:{type:'LOAN',id,label:'Loan L-00231'},branch:{id,name:'Kisumu branch'},content:'Habari',reason:'Second missed payment',status:'WAITING',created_at:'2027-02-03T05:10:00Z',expires_at:'2027-02-04T05:10:00Z'}
  handle=({url,params,data,method})=>{
    if(url==='/agents/proposals/'){assert.equal(params.status,'WAITING');return [200,{results:[row],next_cursor:'another'}]}
    if(url.endsWith('/approve/'))assert.deepEqual(JSON.parse(data),{edited_content:'Edited'})
    if(url.endsWith('/reject/'))assert.deepEqual(JSON.parse(data),{reason:'Incorrect'})
    if(method==='patch')return [202,{data:{approval_request_id:id}}]
    return [200,{status:'PAUSED'}]
  }
  assert.equal((await agents.proposals('WAITING')).next_cursor,'another')
  await agents.approve(id,'Edited')
  await agents.reject(id,'Incorrect')
  assert.throws(()=>agents.feedback(id,6,''))
  assert.throws(()=>agents.update(id,{autonomy:{SEND:5}}))
  assert.equal((await agents.update(id,{autonomy:{SEND:4}})).approval_request_id,id)
  assert.equal((await agents.pause(id,true)).status,'PAUSED')
})

test('F09 comparison uses Nairobi month, brief handles unavailable and historical responses',async()=>{
  const brief={business_date:'2027-01-14',scope_label:'West',summary:'Ready',top_items:[],figures:{},generated_at:'2027-01-14T05:10:00Z'}
  handle=({url,params})=>{
    if(url.endsWith('/today/'))return [404,{error_code:'NOT_FOUND'}]
    if(url.endsWith('/briefs/')){assert.equal(params.from,brief.business_date);return [200,[brief]]}
    assert.equal(params.month,'2027-01')
    return [200,[{branch:{id,name:'West'},members:4,members_change:-1,savings:'10.50',loans_out:'1.00',arrears_30_pct:'0.00',npl_pct:'0.00',new_loans_count:0,new_loans_value:'0.00',collected:'1.00',due:'0.00',waiting_decisions:1,open_help_requests:1,flagged:true}]]
  }
  assert.equal(await client.leadership.today(),null)
  assert.deepEqual((await client.leadership.history(brief.business_date,brief.business_date))[0],brief)
  assert.ok((await client.leadership.compare('2027-01'))[0].flagged)
})

test('F10 queue matches the backend payout rows and rejects duplicates or old shapes',async()=>{
  const row={loan:{id,amount:'4500.00',term_months:3,status:'APPROVED',disbursement_status:'PENDING'},
    member:{id,member_number:'M-1',name:'Test member'},product:{id,name:'School'},branch_id:null,bank_payout:null}
  handle=({url,method})=>{assert.equal(url,'/lending/payouts/');assert.equal(method,'get');return [200,{results:[row],next:null}]}
  assert.equal((await client.bankQueue())[0].loan.amount,'4500.00')
  const old={loan_id:id,member_name:'Test member',loan_type_name:'School',amount:'4500.00',status:'APPROVED',disbursement_date:null,term_months:3}
  for(const data of [[row,row],[old],{count:1}]){
    handle=()=>[200,data]
    await assert.rejects(client.bankQueue())
  }
})

test('F10 bank payout posts the reference and date to the loan and keeps a second-person answer',async()=>{
  handle=({url,method,headers})=>{
    assert.equal(url,'/lending/payouts/'+id+'/bank/');assert.equal(method,'post')
    assert.ok(headers['Idempotency-Key'])
    return [202,{approval_request_id:id,error_code:'APPROVAL_REQUIRED',payout_id:id}]
  }
  assert.equal((await client.recordBankPayout(id,{bank_reference:'FT123',paid_on:'2027-01-02'})).error_code,'APPROVAL_REQUIRED')
  await assert.rejects(client.recordBankPayout(id,{bank_reference:' ',paid_on:'2027-01-02'}))
  await assert.rejects(client.recordBankPayout(id,{bank_reference:'FT1',paid_on:'02/01/2027'}))
})

test('F15 rule book sends clean changes and refuses a missing reason or a non-number',async()=>{
  const change={id,rule_code:'COMPLAINT_SLA_DAYS',label:'Complaint deadline',scope:'SACCO',sacco_id:id,sacco_name:'Pilot',
    action:'SET',old_value:'30',new_value:'14',effective_from:'2027-01-02',reason:'Faster',status:'APPLIED',failure_reason:null,
    requested_by:'Admin',approval_request_id:null,created_at:'2027-01-01T08:00:00Z',applied_at:'2027-01-01T08:00:00Z'}
  handle=({url,method,data})=>{
    assert.equal(url,'/rulebook/rules/COMPLAINT_SLA_DAYS/change/');assert.equal(method,'post')
    assert.deepEqual(JSON.parse(data),{action:'SET',value:'14',effective_from:'2027-01-02',reason:'Faster'})
    return [200,change]
  }
  assert.equal((await client.rulebook.change('COMPLAINT_SLA_DAYS',{action:'SET',value:'14',effective_from:'2027-01-02',reason:'Faster'})).status,'APPLIED')
  await assert.rejects(client.rulebook.change('COMPLAINT_SLA_DAYS',{action:'SET',value:'14',reason:' '}))
  await assert.rejects(client.rulebook.change('COMPLAINT_SLA_DAYS',{action:'SET',value:'two weeks',reason:'x'}))
  await assert.rejects(client.rulebook.country.change('../x',{action:'SET',value:'1',reason:'x'}))
  handle=({data})=>{assert.deepEqual(JSON.parse(data),{action:'USE_COUNTRY_VALUE',reason:'Back'});return [200,{...change,action:'USE_COUNTRY_VALUE',new_value:null}]}
  await client.rulebook.change('COMPLAINT_SLA_DAYS',{action:'USE_COUNTRY_VALUE',value:'99',reason:'Back'})
})

test('F22 country rule book: each call names its country, and a draft starts from another country',async()=>{
  const summary={code:'UG',name:'Uganda',status:'DRAFT',status_label:'Draft',saccos:0,
    missing_legal_values:[{code:'LENDER_NPL_DAYS_LONG',label:'NPL days'}],can_copy_into:true}
  handle=c=>{
    assert.equal(c.url,'/rulebook/country/rules/');assert.equal(c.params.country,'UG')
    return [200,{as_of:'2027-01-02',country:summary,groups:[]}]
  }
  assert.equal((await client.rulebook.country.rules('ug')).country.missing_legal_values.length,1)
  handle=({url,data})=>{
    assert.equal(url,'/rulebook/country/rules/COMPLAINT_SLA_DAYS/change/')
    assert.deepEqual(JSON.parse(data),{action:'SET',value:'7',reason:'Local law',country:'UG'})
    return [200,{id,rule_code:'COMPLAINT_SLA_DAYS',label:'Complaint deadline',scope:'COUNTRY',sacco_id:null,sacco_name:null,
      country:'UG',country_name:'Uganda',action:'SET',old_value:'14',new_value:'7',effective_from:'2027-01-02',reason:'Local law',
      status:'APPLIED',failure_reason:null,requested_by:'Super',approval_request_id:null,created_at:'2027-01-02T08:00:00Z',applied_at:null}]
  }
  assert.equal((await client.rulebook.country.change('COMPLAINT_SLA_DAYS',{action:'SET',value:'7',reason:'Local law'},'UG')).country,'UG')
  handle=({url,data})=>{
    assert.equal(url,'/rulebook/country/rules/copy/')
    assert.deepEqual(JSON.parse(data),{from:'KE',to:'UG',reason:'Start'})
    return [200,{copied:11,country:{...summary,missing_legal_values:[]}}]
  }
  assert.equal((await client.rulebook.country.copy('ke','ug','Start')).copied,11)
  await assert.rejects(client.rulebook.country.copy('KE','UG',' '))
  await assert.rejects(client.rulebook.country.rules('Uganda'))
})

test('F14 lender terms and unavailable savings do not disable lending',async()=>{
  const {featureState}=require('@saccosphere/schemas')
  handle=()=>[200,{organisation:{type:'MICROFINANCE',type_label:'Microfinance'},terms:{organisation:'lender',organisations:'lenders',member:'borrower',members:'borrowers'},features:{SAVINGS:{enabled:false,reason:'ORGANISATION_TYPE'},LOANS:{enabled:true,reason:null}}}]
  const caps=await api.auth.getCapabilities(id)
  assert.equal(caps.terms.member,'borrower')
  assert.equal(featureState(caps,'SAVINGS').enabled,false)
  assert.equal(featureState(caps,'LOANS').enabled,true)
})

test('F01 accepts the working backend’s structured denials and licence verification',async()=>{
  handle=({url,data})=>{
    if(url.includes('capabilities'))return [403,{error_code:'FEATURE_DISABLED',errors:{feature:{code:'DIVIDENDS',label:'Dividends',reason:'LICENCE'}}}]
    assert.deepEqual(JSON.parse(data),{to_type:'MICROFINANCE',to_licence:'CREDIT_PROVIDER',verification_code:'123456',reason:'Change'})
    return [202,{approval_request_id:id}]
  }
  await assert.rejects(api.auth.getCapabilities(),{message:'Not part of your plan · Dividends'})
  await client.organisations.request(id,'MICROFINANCE','Change','CREDIT_PROVIDER','123456')
})

test('F01 platform and local switches use distinct PUT payloads',async()=>{
  handle=({method,url,data})=>{
    assert.equal(method,'put')
    if(url.includes('/switches/')){
      assert.deepEqual(JSON.parse(data),{state:'PILOT',pilot_sacco_ids:[id],note:'Pilot'})
      return [200,{code:'DIVIDENDS',label:'Dividends',updated_at:null,...JSON.parse(data)}]
    }
    assert.equal(url,'/accounts/features/saccos/'+id+'/DIVIDENDS/')
    assert.deepEqual(JSON.parse(data),{enabled:false,reason:'Pause'})
    return [200,{code:'DIVIDENDS',enabled:false,reason:'Pause'}]
  }
  await client.switchboard.update({code:'DIVIDENDS',state:'PILOT',pilot_sacco_ids:[id],note:'Pilot'})
  await client.switchboard.setting({id,code:'DIVIDENDS',enabled:false,reason:'Pause'})
})

test('F01 capabilities when a SACCO still needs to be selected',async()=>{
  handle=()=>[200,{active_sacco:null,requires_active_sacco:true,organisation:null,terms:{organisation:'SACCO',organisations:'SACCOs',member:'member',members:'members'},features:{},features_version:null}]
  const result=await api.auth.getCapabilities()
  assert.equal(result.features_version,null)
  assert.equal(result.requires_active_sacco,true)
})

test('delegated admins verify scope without dashboard permission or a legacy role',async()=>{
  handle=({url,params})=>{
    if(url==='/accounts/me/saccos/'){
      assert.equal(params.admin,'true')
      return [200,{saccos:[{id,name:'A',is_admin:true},{id,name:'B',is_admin:false}]}]
    }
    assert.equal(url,'/accounts/me/capabilities/')
    return [200,{active_sacco:{id,name:'A'},admin_permissions:['LOAN_REVIEW_START']}]
  }
  assert.equal((await api.saccoAdmin.adminSaccos()).length,1)
  assert.equal((await api.saccoAdmin.verifyContext(id)).sacco_id,id)
  handle=()=>[200,{active_sacco:{id,name:'A'},admin_permissions:[]}]
  await assert.rejects(api.saccoAdmin.verifyContext(id),/could not be verified/)
})

test('F02 menu grants do not depend on access to the role catalogue',()=>{
  const {canOpen}=require('../../apps/sacco-admin/src/hooks/access.ts')
  const paths={members:'MEMBER_LIST_VIEW',billing:'PLATFORM_INVOICE_VIEW',ledger:'GL_TRIAL_BALANCE_VIEW',
    settings:'SACCO_SETTINGS_VIEW',loans:'LOAN_APPROVAL_QUEUE_VIEW','member-requests':'SUPPORT_REQUEST_VIEW',
    'contact-saccosphere':'SUPPORT_TICKET_VIEW','reports/sasra':'SASRA_LEGACY_RETURN_GENERATE',treasury:'TREASURY_INVESTMENT_LIST'}
  for(const [path,code] of Object.entries(paths)){
    assert.ok(canOpen('/'+path+'/',[code]),path)
    assert.equal(canOpen('/'+path,['BRANCH_IMPORT']),false)
  }
  assert.equal(canOpen('/members/add',['MEMBER_DETAIL_VIEW']),false)
  assert.equal(canOpen('/unmapped',['ADMIN_ACCESS_MANAGE']),false)
})

test('F03 import checks dry run before accepting a CSV response',async()=>{
  const file=new File(['name,code\nNorth,N'],'test.csv')
  handle=({url,params,data})=>{
    assert.equal(url,'/branches/import/')
    assert.equal(data.get('file').name,'test.csv')
    assert.equal(params.dry_run,true)
    return [200,{rows:1,created:0,errors:[],dry_run:true}]
  }
  assert.equal((await client.branches.upload(file,true)).rows,1)
  handle=()=>[200,{rows:1,created:0,errors:[],dry_run:false}]
  await assert.rejects(client.branches.upload(file,true))
})

test('F02 loan decisions require both review access and the specific grant',()=>{
  const {canReviewLoan}=require('../../apps/sacco-admin/src/hooks/access.ts')
  const base=['LOAN_REVIEW_START']
  assert.ok(canReviewLoan(base,'under_review'))
  for(const [action,code] of Object.entries({approve:'LOAN_APPROVE',reject:'LOAN_REJECT',disburse:'LOAN_DISBURSEMENT_TRIGGER'})){
    assert.equal(canReviewLoan([code],action),false)
    assert.equal(canReviewLoan(base,action),false)
    assert.ok(canReviewLoan([...base,code],action))
  }
})

test('F04 scoped assignments reject removed branches, missing grants and implicit whole-SACCO access',()=>{
  const {canAssignScope}=require('../../apps/sacco-admin/src/hooks/access.ts')
  const scope={branches:[{id}],regions:[],can_view_all:false}
  assert.equal(canAssignScope(scope,false,'BRANCHES',[id]),false)
  assert.equal(canAssignScope(scope,true,'BRANCHES',['gone']),false)
  assert.equal(canAssignScope(scope,true,'REGIONS',[id]),false)
  assert.equal(canAssignScope(scope,true,'SACCO',[]),false)
  assert.ok(canAssignScope(scope,true,'BRANCHES',[id]))
  assert.ok(canAssignScope({...scope,can_view_all:true},true,'SACCO',[]))
})

test('published API routes still need their own permission',()=>{
  const {canOpen}=require('../../apps/sacco-admin/src/hooks/access.ts')
  assert.equal(canOpen('/agents',['AGENT_VIEW']),true)
  assert.equal(canOpen('/agents',['BRANCH_VIEW']),false)
  assert.equal(canOpen('/ai-settings',[]),false)
  assert.equal(canOpen('/settings/rules',['RULEBOOK_VIEW']),true)
  assert.equal(canOpen('/settings/rules',['SACCO_SETTINGS_VIEW']),false)
})

test('F03 joining sends only the selected branch UUID and omits unsure choices',async t=>{
  t.mock.method(api.saccos,'get',async()=>({id,slug:'pilot',name:'Pilot'}))
  const sent=[]
  handle=({method,url,data})=>{
    assert.equal(url,'/members/memberships/')
    assert.equal(method,'post')
    sent.push(JSON.parse(data))
    return [201,{id,application_id:id}]
  }
  const join=branch_id=>api.applications.submit({sacco_slug:'pilot',form_data:{},branch_id})
  await join(id)
  await join(undefined)
  await assert.rejects(join('invalid'))
  assert.equal(sent.length,2)
  assert.equal(sent[0].branch_id,id)
  assert.equal(sent[0].sacco,id)
  assert.ok(!('branch_id' in sent[1]))
})

test('Batch 4 screens require the selected legacy role and preserve delegated grants',async()=>{
  const {screenAccess,canOpen,canSeeCard}=require('../../apps/sacco-admin/src/hooks/access.ts')
  handle=()=>[200,{saccos:[{id,name:'A',is_admin:true,roles:['SACCO_ADMIN']}]}]
  const admins=await api.saccoAdmin.adminSaccos()
  const caps={active_sacco:{id},requires_active_sacco:false,admin_permissions:['LOAN_APPROVAL_QUEUE_VIEW']}
  const screens=screenAccess(caps,id,admins)
  for(const path of ['/members','/members/1','/member-requests','/contact-saccosphere','/billing','/settings','/reports']) assert.ok(canOpen(path,screens),path)
  assert.ok(canSeeCard(screens,'MEMBERS'))
  assert.equal(canOpen('/roles',screens),false)
  assert.equal(screens.includes('LOAN_APPROVE'),false)
  assert.deepEqual(screenAccess(caps,'other',admins),[])
  assert.deepEqual(screenAccess({...caps,admin_permissions:[]},id,admins),[])
  assert.deepEqual(screenAccess({...caps,requires_active_sacco:true},id,admins),[])
  assert.deepEqual(screenAccess({...caps,features:{}},id,admins),caps.admin_permissions)
  assert.deepEqual(screenAccess(caps,id,[{id,is_admin:true,roles:['MEMBER']}]),['LOAN_APPROVAL_QUEUE_VIEW'])
})

test('one-off charges preserve the same key on an explicit retry without leaking it into the invoice',async()=>{
  const key=client.generateIdempotencyKey()
  const data={description:'Setup',amount:'200'}
  let calls=0
  handle=c=>{
    assert.equal(c.headers['Idempotency-Key'],key)
    assert.deepEqual(JSON.parse(c.data),data)
    return ++calls===1 ? [409,{code:'IDEMPOTENCY_KEY_IN_PROGRESS'}] : [201,{invoice_id:id,invoice_number:'INV1'}]
  }
  await assert.rejects(api.superAdmin.addManualCharge(id,data,key))
  assert.equal(calls,1)
  await api.superAdmin.addManualCharge(id,data,key)
})

test('CRB refresh requires an explicit reason and ordinary checks can reuse cached results',async()=>{
  let calls=0
  handle=c=>{
    assert.equal(c.url,'/services/loans/'+id+'/crb-check/')
    if(calls++===0) assert.equal(c.params?.force_refresh,undefined)
    else {
      assert.equal(c.params.force_refresh,'true')
      assert.deepEqual(JSON.parse(c.data),{reason:'Updated record'})
    }
    return [200,{cached:calls===1}]
  }
  assert.throws(()=>api.saccoAdmin.runCRBCheck(id,{force_refresh:true,reason:' '}))
  await api.saccoAdmin.runCRBCheck(id)
  await api.saccoAdmin.runCRBCheck(id,{force_refresh:true,reason:' Updated record '})
  assert.equal(calls,2)
})

test('refund resubmission is scoped, supports step-up and checks the new approval',async()=>{
  const row={id,amount:'25.00',payout_method:'BANK',status:'PENDING_APPROVAL',approval_status:'EXPIRED',needs_resubmission:true}
  client.setSaccoId(id)
  handle=()=>[200,[row]]
  assert.equal((await api.saccoAdmin.getRefundQueue())[0].needs_resubmission,true)
  handle=c=>{
    assert.equal(c.headers.get('X-Sacco-ID'),id)
    assert.equal(c.url,'/services/refunds/'+id+'/resubmit/')
    if(!JSON.parse(c.data).verification_code) return [428,{detail:'Code required'}]
    assert.deepEqual(JSON.parse(c.data),{verification_code:'123456'})
    return [200,{...row,approval_status:'PENDING',needs_resubmission:false}]
  }
  await assert.rejects(api.saccoAdmin.resubmitRefund(id),{status:428})
  await api.saccoAdmin.resubmitRefund(id,' 123456 ')
  handle=()=>[409,{detail:'Already waiting'}]
  await assert.rejects(api.saccoAdmin.resubmitRefund(id),{status:409})
  handle=()=>[200,row]
  await assert.rejects(api.saccoAdmin.resubmitRefund(id))
  client.setSaccoId(null)
  assert.throws(()=>api.saccoAdmin.resubmitRefund(id))
})

test('transaction filters use Nairobi dates, SACCO slug and backend payment types on every page',async()=>{
  let calls=0
  handle=c=>{
    assert.equal(c.url,'/payments/transactions/')
    assert.deepEqual(c.params,{page_size:c.params.page_size,page:++calls,sacco:'alpha',type:'deposit,c2b_deposit,repayment',from:'2026-12-01',to:'2026-12-24'})
    return [200,{count:2,current_page:calls,total_pages:2,next:calls===1?'?page=2':null,results:[{id:id.slice(0,-1)+calls,sacco:id,sacco_name:'A',sacco_slug:'alpha',transaction_type:'deposit',status:'COMPLETED',amount:'20.00',created_at:'2026-12-24T20:40:00Z'}]}]
  }
  const res=await api.member.getTransactions({sacco:'alpha',type:'contribution,loan_repayment',from:'2026-12-01',to:'2026-12-24'})
  assert.equal(res.count,2)
  assert.equal(res.results[1].sacco_slug,'alpha')
})

test('member dividends preserve pending values, financial year and payout destination',async()=>{
 const row={id,sacco_id:id,sacco_name:'A',financial_year:'2025/26',period_end:'2026-06-30',savings_type:'Core',gross_amount:'10.00',withholding_tax_amount:null,arrears_offset_amount:null,net_amount:null,status:'PENDING',destination_label:null}
 handle=c=>{
   assert.equal(c.url,'/services/dividends/me/')
   assert.equal(c.params.sacco,id)
   return [200,[row,{...row,id:id.slice(0,-1)+'2',status:'PAID',net_amount:'9.00',destination_label:'Savings'}]]
 }
 const result=await api.member.getDividendPayouts([id])
 assert.equal(result[0].net_amount,null)
 assert.equal(result[0].financial_year,'2025/26')
 assert.equal(result[1].net_amount,9)
 handle=()=>[200,[{...row,sacco_id:id.slice(0,-1)+'2'}]]
 await assert.rejects(api.member.getDividendPayouts([id]))
})

test('joining reads exact slug and nullable public configuration without guessing amounts',async()=>{
 const slug='alpha'
 const config={sacco_id:id,slug,joining:{is_open:true,minimum_age:null,registration_fee:'0.00',minimum_monthly_contribution:null,minimum_share_capital:'450.00',required_documents:[]},payments:{paybill:null,accepted_methods:[],contribution_day:null},loans:{disbursement_methods:[]}}
 handle=c=>{
   if(c.url==='/accounts/saccos/by-slug/alpha/') return [200,{id,slug,name:'Alpha',sector:'Finance',county:'Nairobi',sasra_reg_no:'1'}]
   if(c.url==='/accounts/saccos/'+id+'/public-config/') return [200,config]
   if(c.url==='/services/loan-types/') assert.equal(c.params.sacco,id)
   return [200,[]]
 }
 const data=await api.saccos.getConfig(slug)
 assert.equal(data.membership.registration_fee_kes,0)
 assert.equal(data.membership.min_share_capital_kes,450)
 assert.equal(data.membership.min_monthly_contribution_kes,null)
 assert.equal(data.payments.mpesa_paybill,null)
 config.slug='other'
 await assert.rejects(api.saccos.getConfig(slug))
})

test('member requests distinguish guarantee IDs from restructure and guarantor IDs',async()=>{
 const terms={amount:'3300.00',interest_rate:'12.00',term_months:12}
 const row={id,loan_id:id,sacco_id:id,borrower_name:'A',sacco_name:'S',guarantee_amount:'100.00'}
 const pending={total:2,guarantee_requests:[{...row,...terms,loan_amount:terms.amount,is_substitution:false,expires_at:null}],
   reconsent_requests:[{...row,restructure_id:id,guarantor_id:id.slice(0,-1)+'2',restructure_type:'TERM',before:terms,after:{...terms,term_months:18}}]}
 handle=c=>{assert.equal(c.url,'/services/guarantors/me/pending/');return [200,pending]}
 const result=await api.loans.getPendingConsents()
 assert.equal(result.reconsent_requests[0].after.term_months,18)
 assert.notEqual(result.reconsent_requests[0].guarantor_id,id)
 assert.equal(result.guarantee_requests[0].loan_amount,3300)
 pending.total=3
 await assert.rejects(api.loans.getPendingConsents())
})

test('manual journals require balanced lines, tenant scope, step-up and pending approval',async()=>{
 client.setSaccoId(id)
 const other=id.slice(0,-1)+'2',key=client.generateIdempotencyKey()
 const body={business_date:'2026-12-01',description:'Correction',reference:'A',lines:[{gl_account:id,debit:'3.50'},{gl_account:other,credit:'3.50'}]}
 assert.throws(()=>api.saccoAdmin.submitJournal({...body,lines:[body.lines[0],{gl_account:other,credit:'3.49'}]},key))
 assert.throws(()=>api.saccoAdmin.submitJournal({...body,lines:[body.lines[0],{gl_account:id,credit:'3.50'}]},key))
 handle=c=>{
   assert.equal(c.headers.get('X-Sacco-ID'),id)
   if(c.url.endsWith('/accounts/')) return [200,[{id,name:'Cash',code:'01',accepts_manual_journal:false,manual_journal_blocked_reason:'Control'}]]
   assert.equal(c.url,'/ledger/gl/manual-journals/')
   const journal={...body,id,lines:body.lines.map(l=>({debit:'0',credit:'0',...l,gl_account_name:'Cash',gl_account_code:'01'})),status:'PENDING_APPROVAL',total_amount:'3.50'}
   if(c.method==='get')return [200,[journal]]
   assert.equal(c.headers.get('Idempotency-Key'),key)
   if(!JSON.parse(c.data).verification_code)return [428,{}]
   return [202,journal]
 }
 assert.equal((await api.saccoAdmin.glAccounts())[0].accepts_manual_journal,false)
 await assert.rejects(api.saccoAdmin.submitJournal(body,key),{status:428})
 await api.saccoAdmin.submitJournal({...body,verification_code:'123456'},key)
 assert.equal((await api.saccoAdmin.journals())[0].status,'PENDING_APPROVAL')
})

test('admin history scopes employer imports and open score requests',async()=>{
 client.setSaccoId(id)
 handle=c=>{
  assert.equal(c.headers.get('X-Sacco-ID'),id)
  if(c.url==='/checkoff/remittances/'){
   assert.equal(c.params.employer,id)
   return [200,[{id,employer:id,period:'2026-01',file_name:'pay.csv',total_rows:5,error_count:1,status:'COMPLETED'}]]
  }
  assert.equal(c.url,'/creditbureau/explanation-requests/')
  assert.equal(c.params.status,'SUBMITTED,UNDER_REVIEW')
  return [200,[{id,status:'UNDER_REVIEW',band:'B',member_name:'A',member_number:'003'}]]
 }
 assert.equal((await api.saccoAdmin.listRemittances(id))[0].error_count,1)
 assert.equal((await api.creditbureau.openExplanations())[0].member_number,'003')
})

test('guarantor coverage uses the combined server total and closed links expose only status',async()=>{
 handle=c=>{
  if(c.url==='/services/loans/'+id+'/guarantors/')return [200,{loan_id:id,guarantors:[],cover:{is_complete:true,reason:null,guarantors_required:1,guarantors_approved:1,amount_guaranteed:'50.00',loan_amount:'50.00'}}]
  assert.equal(c.url,'/guarantors/external/respond/token/')
  return [200,{can_respond:false,status:'EXPIRED',borrower_name:'Hidden'}]
 }
 assert.equal((await api.loans.guarantorCover(id)).cover.amount_guaranteed,50)
 assert.deepEqual(await api.loans.externalRequest('token'),{can_respond:false,status:'EXPIRED'})
 handle=()=>[200,{can_respond:true,status:'SMS_SENT'}]
 await assert.rejects(api.loans.externalRequest('token'))
})

test('member meeting list preserves the server check-in decision and agenda',async()=>{
 handle=c=>{
  assert.equal(c.url,'/governance/my-meetings/')
  assert.equal(c.params.when,'past')
  assert.equal(c.params.sacco,'alpha')
  return [200,[{id,sacco:id,sacco_name:'Alpha',title:'Meeting',meeting_type:'AGM',scheduled_at:'2026-12-01T09:00:00Z',venue_or_mode:'Hall',checked_in:true,can_check_in:false,status:'CLOSED',agenda:[{order:1,title:'Audit',description:''}]}]]
 }
 const [row]=await api.governance.myMeetings('past','alpha')
 assert.equal(row.can_check_in,false)
 assert.equal(row.agenda[0].title,'Audit')
})

test('invoice attribution rejects records belonging to another SACCO',async()=>{
 handle=()=>[200,[billingInvoice]]
 assert.equal((await api.saccoAdmin.getInvoices({sacco_id:id})).results[0].sacco_name,'Alpha')
 await assert.rejects(api.saccoAdmin.getInvoices({sacco_id:id.slice(0,-1)+'2'}),/mismatch/)
})

test('SACCO settings preserve the guarantor choice, optional joining terms and approval response',async()=>{
 const {settingsForm}=require('../../apps/sacco-admin/src/hooks/settingsForm.ts')
 const form={minimum_age:'',minimum_share_capital:'123.50',contribution_day:'31',guarantor_type_allowed:'BOTH',sms_daily_limit:'30',min_loan_amount:'5',max_loan_amount:'100',loan_multiplier:'3',registration_fee:'0',monthly_contribution_amount:'0'}
 const data=settingsForm.parse(form)
 assert.equal(data.minimum_age,null)
 assert.equal(data.minimum_share_capital,'123.50')
 assert.equal(data.contribution_day,31)
 for(const bad of [{loan_multiplier:'2.5'},{minimum_age:'101'},{contribution_day:'32'},{minimum_share_capital:'-1'},{max_loan_amount:'1'},{guarantor_type_allowed:'INVALID'}]) assert.equal(settingsForm.safeParse({...form,...bad}).success,false)
 handle=c=>{
   assert.equal(c.url,'/management/settings/')
   assert.equal(c.method,'patch')
   assert.deepEqual(JSON.parse(c.data),data)
   return [202,{success:true,data:{approval_request_id:id}}]
 }
 assert.equal((await api.saccoAdmin.updateSettings(data)).approval_request_id,id)
})

test('F16 country changes send a reason and keep the second-person answer',async()=>{
  const change={id,country:'KE',country_name:'Kenya',kind:'SETTINGS',sacco_id:null,sacco_name:null,changes:{timezone:['Africa/Nairobi','Africa/Kampala']},
    reason:'x',status:'PENDING_APPROVAL',failure_reason:null,requested_by:'A',approval_request_id:id,created_at:'2027-01-01T00:00:00Z',applied_at:null}
  handle=({url,method,data})=>{
    assert.equal(url,'/countries/KE/');assert.equal(method,'patch')
    assert.deepEqual(JSON.parse(data),{timezone:'Africa/Kampala',reason:'Move'})
    return [202,{...change,error_code:'APPROVAL_REQUIRED'}]
  }
  assert.equal((await client.countries.update('ke',{timezone:'Africa/Kampala'},'Move')).error_code,'APPROVAL_REQUIRED')
  await assert.rejects(client.countries.update('KE',{timezone:'Africa/Kampala'},' '))
  await assert.rejects(client.countries.get('KEN'))
})

test('F17 commercial terms send the changes, a reason and the date',async()=>{
  const version={id,number:null,status:'PENDING_APPROVAL',status_label:'Waiting',effective_from:'2027-02-01',
    changes:[{key:'tax.vat_registered',label:'VAT',old:false,new:true}],based_on:null,reason:'Registered with KRA',failure_reason:'',
    requested_by:'A',approval_request_id:id,approved_at:null,created_at:'2027-01-01T00:00:00Z'}
  handle=({url,method,data})=>{
    assert.equal(url,'/commercial/terms/');assert.equal(method,'post')
    assert.deepEqual(JSON.parse(data),{changes:{'tax.vat_registered':true},reason:'Registered with KRA',effective_from:'2027-02-01'})
    return [202,{...version,error_code:'APPROVAL_REQUIRED'}]
  }
  assert.equal((await client.commercialTerms.change({'tax.vat_registered':true},'Registered with KRA','2027-02-01')).error_code,'APPROVAL_REQUIRED')
  await assert.rejects(client.commercialTerms.change({'tax.vat_registered':true},' '))
  const view={version:{number:null,effective_from:null,starting_values:true},terms:{'tax.vat_registered':false},scheduled:[],
    sections:[{key:'tax',label:'Tax'}],fields:[{key:'tax.vat_registered',section:'tax',label:'VAT',kind:'bool',sensitive:true,effect:'live',
    warning:'eTIMS',min:null,max:null,choices:null,help:''}],notices:['n']}
  handle=({url})=>{assert.equal(url,'/commercial/terms/public/');return [200,view]}
  assert.equal((await client.commercialTerms.public()).fields[0].effect,'live')
})

test('F18 officials accept an offer with a code and notice carries a reason',async()=>{
  const offer={id,number:'SS-OFR-2027-0001',sacco_id:id,sacco_name:'Umoja',tier_code:'MICRO',member_count:10,monthly_fee:'25000.00',
    onboarding_fee:'30000.00',billing_cycle:'ANNUAL',yearly_price:'250000.00',terms_version:1,terms:{},note:'',valid_until:'2027-02-01',
    status:'SENT',status_label:'Waiting',closed_reason:'',has_board_resolution:false,acceptances:[],still_needed:['2 more officials must accept'],
    accepted_at:null,created_at:'2027-01-01T00:00:00Z',offices:[{code:'CHAIR',label:'Chair'}]}
  handle=({url,method,data})=>{
    assert.equal(url,'/commercial/mine/accept/');assert.equal(method,'post')
    assert.deepEqual(JSON.parse(data),{office:'CHAIR',full_name:'Jane Chair',code:'123456'})
    return [200,offer]
  }
  assert.equal((await client.contracts.accept('CHAIR','Jane Chair','123456')).number,'SS-OFR-2027-0001')
  await assert.rejects(client.contracts.accept('CHAIR',' J '))
  await assert.rejects(client.contracts.giveNotice('EXIT',' '))
  handle=({url,data})=>{
    assert.equal(url,'/billing/invoices/'+id+'/mark-paid/')
    assert.deepEqual(JSON.parse(data),{amount:950,payment_ref:'QX1',payment_method:'bank',withholding_amount:50,withholding_certificate:'KRA-1'})
    return [200,{invoice_id:id,payment_id:id,status:'paid',detail:'ok',sacco_is_billing_suspended:false}]
  }
  assert.equal((await api.superAdmin.markInvoicePaid(id,{amount:950,payment_ref:'QX1',payment_method:'bank',withholding_amount:50,withholding_certificate:'KRA-1'})).status,'paid')
  await assert.rejects(async()=>api.superAdmin.markInvoicePaid(id,{amount:950,payment_ref:'QX1',payment_method:'bank',withholding_amount:50}))
})

test('pilot screens read prospects and only record sending',async()=>{
  const row={id,name:'Umoja',licence_type:'DT',county:'Nairobi',sector:'',contact_email:'',stage:'NOT_SENT',sent_at:null,
    first_visited_at:null,last_visited_at:null,visit_count:0,demo_opened_at:null,replied_at:null,meeting_requested_at:null,
    meeting_at:null,joined_at:null,declined_at:null,do_not_contact:false}
  handle=({url,params})=>{assert.equal(url,'/leads/admin/pilot/prospects/');assert.equal(params.stage,'SENT');assert.equal(params.county,undefined);return [200,{results:[row],next:null}]}
  assert.equal((await client.pilot.list({stage:'SENT',county:''}))[0].name,'Umoja')
  handle=({url})=>{assert.equal(url,'/leads/admin/pilot/prospects/'+id+'/sent/');return [200,{...row,bad:true}]}
  await assert.rejects(client.pilot.markSent(id))
})

test('members leaving list and finalize use the exit routes',async()=>{
  const row={id,status:'NOTICE_PERIOD',member_name:'A B',member_number:'M1',reason:null,notice_given_at:'2026-11-01T00:00:00Z',
    earliest_exit_date:'2026-12-01T00:00:00Z',due:true,loan_offset_amount:null,net_refund_amount:null,share_capital_amount:null}
  handle=({url})=>{assert.equal(url,'/services/exits/');return [200,{results:[row],next:null}]}
  assert.ok((await client.exits.list())[0].due)
  handle=({url,method})=>{assert.equal(url,'/services/exits/'+id+'/finalize/');assert.equal(method,'post');return [200,{id}]}
  await client.exits.finalize(id)
})

test('F19 past reports: upload sends a form, removal carries a reason and code, figures are parsed',async()=>{
  const report={id,kind:{id,code:'AUDITED_ACCOUNTS',name:'Audited financial statements'},title:'Audited accounts 2025',
    period_start:'2025-01-01',period_end:'2025-12-31',original_name:'a.pdf',size_bytes:1200,sha256:'a'.repeat(64),
    figures:[{key:'members',label:'Members',value:'812.00'}],note:'',replaces_id:null,uploaded_by:'Jane',uploaded_at:'2026-12-25T10:00:00Z',
    status:'ACTIVE',status_label:'Kept',removal_reason:'',removal_approval_id:null,removed_at:null,has_file:true}
  handle=({url,method,data})=>{
    assert.equal(url,'/report-archive/reports/');assert.equal(method,'post')
    assert.equal(data.get('kind_id'),id);assert.equal(data.get('period_end'),'2025-12-31')
    assert.deepEqual(JSON.parse(data.get('figures')),{members:'812'})
    assert.equal(data.get('note'),null)
    return [201,report]
  }
  const file=new Blob(['%PDF-1.4'],{type:'application/pdf'})
  const kept=await client.reportArchive.upload({file,kind_id:id,title:' Audited accounts 2025 ',period_start:'2025-01-01',period_end:'2025-12-31',figures:{members:'812',total_assets:' '}})
  assert.equal(kept.figures[0].value,'812.00')
  await assert.rejects(client.reportArchive.upload({file,kind_id:id,title:'x',period_start:'2025',period_end:'2025-12-31'}))
  handle=({url,data})=>{
    assert.equal(url,'/report-archive/reports/'+id+'/remove/')
    assert.deepEqual(JSON.parse(data),{reason:'Draft',code:'123456'})
    return [202,{...report,status:'REMOVAL_PENDING',error_code:'APPROVAL_REQUIRED'}]
  }
  assert.equal((await client.reportArchive.remove(id,'Draft','123456')).status,'REMOVAL_PENDING')
  await assert.rejects(client.reportArchive.remove(id,'  '))
  handle=({url})=>{assert.equal(url,'/report-archive/platform/summary/');return [200,{saccos:[{sacco_id:id,sacco_name:'Umoja',reports:2,size_bytes:5,latest_period_end:'2025-12-31',by_kind:{Other:2}}]}]}
  assert.equal((await client.reportArchive.platform.summary()).saccos[0].reports,2)
})

test('F20 dairy: a session sheet is sent whole, row errors are readable, price changes carry a reason and code',async()=>{
  handle=({url,data})=>{
    assert.equal(url,'/dairy/collections/')
    const sent=JSON.parse(data);assert.equal(sent.session,'MORNING');assert.equal(sent.rows.length,2)
    return [400,{detail:'Some rows need fixing; nothing was saved.',error_code:'ROWS_INVALID',
      errors:[{row:1,member_number:'NOPE',detail:'No approved member with that number.',error_code:'UNKNOWN_MEMBER'}]}]
  }
  const failed=await client.dairy.recordSession({centre_id:id,date:'2026-12-25',session:'MORNING',
    rows:[{member_number:'M1',accepted_litres:'10'},{member_number:'NOPE',accepted_litres:'3'}]}).catch(e=>e)
  assert.equal(failed.code,'ROWS_INVALID')
  assert.equal(client.milkRowErrors(failed)[0].error_code,'UNKNOWN_MEMBER')
  await assert.rejects(client.dairy.recordSession({centre_id:id,date:'25/12/2026',session:'MORNING',rows:[]}))
  const price={id,effective_from:'2026-12-25',price_per_litre:'50.00',fee_per_litre:'4.00',grade_adjustments:{},reason:'Board',
    status:'PENDING_APPROVAL',status_label:'Waiting for approval',failure_reason:'',requested_by:'Jane',approval_request_id:id,applied_at:null}
  handle=({url,data})=>{
    assert.equal(url,'/dairy/prices/')
    assert.deepEqual(JSON.parse(data),{price_per_litre:'50',fee_per_litre:'4',reason:'Board',code:'123456'})
    return [202,{...price,error_code:'APPROVAL_REQUIRED'}]
  }
  assert.equal((await client.dairy.changePrice({price_per_litre:'50',fee_per_litre:'4',reason:'Board'},'123456')).status,'PENDING_APPROVAL')
  await assert.rejects(client.dairy.changePrice({price_per_litre:'50',reason:' '}))
})

test('F21 coffee: weighings, round preview and a round sent for approval',async()=>{
  handle=({url,data})=>{
    assert.equal(url,'/coffee/weighings/')
    assert.equal(JSON.parse(data).rows[0].kg,'20')
    return [201,{recorded:1}]
  }
  assert.equal((await client.coffee.weigh({factory_id:id,date:'2026-12-25',rows:[{member_number:'M1',grade:'CHERRY',kg:'20'}]})).recorded,1)
  handle=({url})=>{
    assert.equal(url,'/coffee/seasons/'+id+'/rounds/preview/')
    return [200,{season:'2026/27',grade:'CHERRY',rate_per_kg:'40.00',farmers:2,total_kg:'170.50',total_value:'6820.00',paid_before:'0',
      paid_after:'6820.00',rate_paid_before:'0',next_round:1,is_final:false,sale_proceeds:null,farmer_share_after:null,
      problems:[{error_code:'SEASON_OPEN',detail:'Close the season first.'}]}]
  }
  assert.equal((await client.coffee.preview(id,{grade:'CHERRY',rate_per_kg:'40'})).problems[0].error_code,'SEASON_OPEN')
  handle=({url,data})=>{
    assert.equal(url,'/coffee/seasons/'+id+'/rounds/')
    assert.deepEqual(JSON.parse(data),{grade:'CHERRY',rate_per_kg:'40',is_final:true,reason:'Board'})
    return [202,{id,season_id:id,grade:'CHERRY',number:1,rate_per_kg:'40.00',is_final:true,total_kg:'170.50',total_value:'6820.00',
      farmers:2,reason:'Board',status:'PENDING_APPROVAL',status_label:'Waiting for approval',failure_reason:'',requested_by:'Jane',
      approval_request_id:id,applied_at:null,error_code:'APPROVAL_REQUIRED'}]
  }
  assert.equal((await client.coffee.askRound(id,{grade:'CHERRY',rate_per_kg:'40',is_final:true,reason:'Board'})).number,1)
})

test('F20/F21 member: my milk and my coffee are read for the chosen SACCO',async()=>{
  const sacco='7db65bf3-b9e9-4920-a501-adb316af4dbb'
  handle=c=>{
    assert.equal(c.headers.get('X-Sacco-ID'),sacco)
    assert.equal(c.url,'/dairy/mine/');assert.equal(c.params.month,'2026-11')
    return [200,{month:'2026-11',records:[],totals:{accepted:'0',rejected:'0',value:'0',fees:'0'},price:null,supplies_owed:'0.00',credits:[]}]
  }
  assert.equal((await client.dairy.mine(sacco,'2026-11')).month,'2026-11')
  await assert.rejects(client.dairy.mine(sacco,'11/2026'))
  handle=c=>{
    assert.equal(c.headers.get('X-Sacco-ID'),sacco);assert.equal(c.url,'/coffee/mine/')
    return [200,{seasons:[{id,name:'2026/27',status:'OPEN',kg_by_grade:{CHERRY:'120.00'},
      payments:[{grade:'CHERRY',round:1,is_final:false,rate_per_kg:'40.00',amount:'4800.00',paid_on:'2026-12-20'}],weighings:[]}]}]
  }
  assert.equal((await client.coffee.mine(sacco)).seasons[0].payments[0].amount,'4800.00')
})

test('F22 money is shown in the active SACCO currency; SaccoSphere charges stay in KES',()=>{
  const money=require('../config/src/currency.ts')
  const {formatKES}=require('../config/src/shared.ts')
  money.setActiveCurrency(null)
  assert.equal(money.currencyCode(),'KES')
  assert.match(formatKES(1234.5),/^KES 1,234\.50$/)
  let calls=0
  const stop=money.onCurrencyChange(()=>{calls++})
  money.setActiveCurrency({currency_code:'UGX',currency_minor_units:0})
  money.setActiveCurrency({currency_code:'UGX',currency_minor_units:0})
  assert.equal(calls,1)
  assert.match(money.formatMoney(1234.5),/^UGX 1,23[45]$/)
  assert.equal(money.formatMoney(null),'—')
  assert.match(money.formatKesCharge(10),/^KES 10\.00$/)
  money.setActiveCurrency({currency_code:'bad',currency_minor_units:9})
  assert.equal(money.currencyCode(),'KES')
  assert.equal(money.activeCurrency().minorUnits,2)
  stop()
  money.setActiveCurrency(null)
})

test('screens follow the API areas the server lists, an older server hides them, offline keeps them', async () => {
  const { availableApis } = require('../schemas/src/index.ts')
  handle = () => [503, { success: false, message: 'Down' }]
  await client.loadAvailableApis()
  assert.equal(availableApis.fees, true)
  handle = ({ url }) => { assert.match(url, /\/health\/apis\/$/); return [200, { apis: ['fees', 'teller'] }] }
  await client.loadAvailableApis()
  assert.deepEqual([availableApis.fees, availableApis.teller, availableApis.salary], [true, true, false])
  handle = () => [404, { detail: 'Not found.' }]
  await client.loadAvailableApis()
  assert.equal(availableApis.fees, false)
})
