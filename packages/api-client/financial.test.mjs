// node --experimental-strip-types --test packages/api-client/financial.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import * as f from './src/financial.ts'

// Cases
test('never treat summaries, unapproved, already paid or duplicate records as payable', () => {
  const row = { loan_id: '12345678-1234-1234-1234-123456789012', status: 'APPROVED', disbursement_date: null,
    member_name: 'Test', loan_type_name: 'School', amount: '500.50', term_months: 3 }
  const list = (...results) => f.approvedLoans({ count: results.length, results })
  assert.equal(f.approvedLoans({ count: 2, total_amount: 1000 }), null)
  assert.equal(list({ ...row, status: 'UNDER_REVIEW' }), null)
  assert.equal(list({ ...row, disbursement_date: '2026-01-01' }), null)
  assert.equal(list(row, row), null)
  assert.equal(list(row)[0].amount_requested, 500.5)
  assert.deepEqual(list(), [])
})
test('approval queue honours filters and excludes payouts', () => {
  const rows = ['PENDING_APPROVAL','UNDER_REVIEW','APPROVED','DISBURSED'].map(status => ({status}))
  assert.deepEqual(f.approvalRows(rows), rows.slice(0,2))
  assert.deepEqual(f.approvalRows(rows, 'UNDER_REVIEW'), [rows[1]])
  assert.deepEqual(f.approvalRows(rows, 'APPROVED'), [])
})

test('withdrawal targets registered phone only and accepts verification on first request', () => {
  const data = { sacco_id:'s', saving_id:'a', amount:300, phone_number:'ignored' }
  assert.deepEqual(f.withdrawalBody(data), { sacco_id:'s', saving_id:'a', amount:300 })
  assert.equal(f.withdrawalBody({...data, verification_code:' 012345 '}).verification_code, '012345')
})
test('challenge and uncertain outcomes stop resubmission', () => {
  for (const status of [428, 422, 503, undefined]) assert.ok(f.withdrawalStop(status))
  assert.equal(f.withdrawalStop(400), null)
})
test('string errors preserve withdrawal reason and code', () => {
  const error = f.errorPayload({error:'Held funds', error_code:'BALANCE'})
  assert.equal(error.code,'BALANCE')
  assert.equal(error.message,'Held funds')
})

test('holds and explicit zero available balance are respected', () => {
  assert.equal(f.availableBalance({amount:500}), null)
  assert.equal(f.availableBalance({amount:'500.50', held_amount:'100.20'}),400.3)
  assert.equal(f.availableBalance({amount:500, available_balance:'0.00'}),0)
  assert.equal(f.availableBalance({amount:500, available_balance:999}),null)
})
test('quote must reconcile platform fee, transaction charge and receipt', () => {
  const quote={gross_amount:100,platform_fee:2.5,safaricom_charge:3.5,net_amount:94}
  f.checkWithdrawalQuote(quote,100)
  assert.throws(()=>f.checkWithdrawalQuote(quote,110))
  assert.throws(()=>f.checkWithdrawalQuote({...quote,net_amount:100},100))
  assert.throws(()=>f.checkWithdrawalQuote({},100))
})

test('schedule uses unpaid portion and skips paid and payroll-shielded rows', () => {
  const row=(n,status,paid_amount=0)=>({instalment_number:n,status,amount:100.25,paid_amount,due_date:'2026-01-01'})
  const summary=f.scheduleSummary([row(4,'PENDING'),row(1,'PAID'),row(3,'PARTIAL',33.2),row(2,'PAID_BY_DEDUCTION_AWAITING_REMITTANCE')])
  assert.deepEqual(summary.next,{number:3,amount:67.05,date:'2026-01-01'})
  assert.equal(summary.total,401)
  assert.equal(summary.remaining,167.3)
  assert.equal(f.scheduleSummary([]).total,null)
  assert.equal(f.scheduleSummary([row(1,'PAID_PENDING_COUNTERPARTY_SETTLEMENT')]).next,null)
  assert.throws(()=>f.scheduleSummary([row(1,'PENDING'),row(1,'OVERDUE')]))
})
test('fetch every page and reject truncated schedules', async () => {
  const rows=await f.collectPages(async n=>({current_page:n, total_pages:2, next:n===1, count:2, results:[n]}))
  assert.deepEqual(rows,[1,2])
  await assert.rejects(f.collectPages(async()=>({count:2,results:[1]})))
})

test('never infer a loan ID from a product, amount, term or ambiguous response', () => {
  const id='12345678-1234-1234-1234-123456789012'
  assert.equal(f.createdLoanId({loan_type:id,amount:500,term_months:5}),null)
  assert.equal(f.createdLoanId({id,loan_id:'other'}),null)
  assert.equal(f.createdLoanId({id}),id)
  assert.equal(f.createdLoanId({loan_id:id}),id)
})

test('list rows do not imply zero and product totals exclude other and closed savings', () => {
  const missing=f.memberFigures({savings_total:10000})
  assert.equal(missing.bosa_balance,null)
  assert.equal(missing.active_loans_count,null)
  const row=(savings_type,amount,status='ACTIVE')=>({savings_type,amount,status})
  const m=f.memberFigures({savings_total:10000, savings_breakdown:[row('BOSA','20.11'),row('BOSA',5),row('FOSA',35),row('FOSA',100,'CLOSED'),row('SHARE_CAPITAL',90)],active_loans:[]})
  assert.equal(m.bosa_balance,25.11)
  assert.equal(m.fosa_balance,35)
  assert.equal(m.active_loans_count,0)
})
test('member enrichment preserves order and rejects cross-member and partial results',async()=>{
  const members=[{id:'a'},{id:'b'}]
  assert.deepEqual(await f.withMemberDetails(members,async id=>({id})),members)
  await assert.rejects(f.withMemberDetails(members,async()=>({id:'b'})))
  await assert.rejects(f.withMemberDetails(members,async()=>{throw new Error('offline')}))
})

test('review distinguishes approval, queued decisions, initiation and uncertain payouts',()=>{
  const review=(r,action='APPROVED')=>f.reviewOutcome(r,'loan',action).kind
  assert.equal(review({approval_request_id:'r',status:'PENDING'}),'queued')
  assert.equal(review({loan_id:'loan',status:'APPROVED'}),'confirmed')
  assert.equal(review({loan_id:'other',status:'APPROVED'}),'unknown')
  assert.equal(review({status:'PENDING_CONFIRMATION'},'DISBURSED'),'unknown')
  assert.equal(review({loan_id:'loan',disbursement:{status:'INITIATED',conversation_id:'ref'}},'DISBURSED'),'initiated')
})

test('payout history uses actual loan, result, date and conversation identifiers',()=>{
  const entry=f.payoutRecord({loan_id:'l',conversation_id:'c',result_description:'Queued',created_at:'date',amount:'10.01',status:'SENT'})
  assert.equal(entry.id,'c')
  assert.equal(entry.date,'date')
  assert.equal(entry.result_desc,'Queued')
  assert.equal(entry.amount,10.01)
  assert.equal(entry.status,'sent')
  assert.equal(f.payoutRecord({}).amount,null)
})

test('GL totals must match their rows and account codes cannot substitute for IDs', () => {
  const data = {accounts: [{code:'100', debit:'0.10', credit:0.1}], total_debit:0.1, total_credit:'0.10', balanced:true}
  assert.equal(f.trialBalance(data).accounts[0].id, undefined)
  assert.throws(() => f.trialBalance({...data,total_credit:0}))
  assert.throws(() => f.trialBalance({...data,balanced:false}))
  const row = {gl_balance:'0.30',sub_ledger_balance:'0.10',difference:0.2}
  assert.equal(f.reconciliationReport({results:[row],all_reconciled:false}).results[0].difference,0.2)
  assert.throws(() => f.reconciliationReport({results:[row],all_reconciled:true}))
  assert.equal(f.reconciliationReport({results:[],all_reconciled:true}).all_reconciled,false)
})

test('GL account statements sum all nested pages and reject duplicated entries', async () => {
  const load = async page => ({current_page:page,total_pages:2,count:2,next:page===1,results:{
    account:{code:'100'}, opening_balance:'2',closing_balance:'3',
    lines:[{id:String(page),debit:page,credit:1}]}})
  const s = await f.glStatement(load)
  assert.equal(s.total_debits,3)
  assert.equal(s.total_credits,2)
  await assert.rejects(f.glStatement(async p => ({...await load(p),results:(await load(1)).results})))
})

test('savings statement checks every page, both totals and the closing balance', async () => {
  const load = async page => ({currency:'KES',opening_balance:'10.10',closing_balance:'10.30',
    total_credits:'0.30',total_debits:'0.10',entries_pagination:{current_page:page,count:2,total_pages:2,next:page===1},
    entries:[page===1 ? {category:'SAVING_DEPOSIT',entry_type:'CREDIT',amount:'0.30'} :
      {category:'SAVING_WITHDRAWAL',entry_type:'DEBIT',amount:'0.10'}]})
  assert.equal((await f.savingsStatement(load)).entries[1].amount,0.1)
  for (const changes of [{closing_balance:'11'}, {total_debits:null}, {entries:[]}, {currency:'USD'}])
    await assert.rejects(f.savingsStatement(async p => ({...await load(p),...changes})))
})

test('withdrawal polling replaces the original approval state and handles uncertain results', () => {
  assert.equal(f.withdrawalState('pending_approval','SUBMITTED'),'initiated')
  assert.equal(f.withdrawalState('initiated','PENDING_APPROVAL'),'pending_approval')
  assert.equal(f.withdrawalState('unknown','COMPLETED'),'completed')
  assert.equal(f.withdrawalState('initiated','REVERSED'),'reversed')
  assert.equal(f.withdrawalState('pending_approval','APPROVED',true),'unknown')
  assert.equal(f.withdrawalState('unknown'),'unknown')
  assert.equal(f.withdrawalState('initiated','UNRECOGNIZED'),'unknown')
})

test('STK completion requires a matching checkout and completed transaction', () => {
  const result = {checkout_request_id:'checkout',status:'COMPLETED'}
  assert.equal(f.checkoutOutcome('checkout',result),'completed')
  assert.equal(f.checkoutOutcome('different',result),'unknown')
  assert.equal(f.checkoutOutcome('checkout',{...result,status:'PENDING_CONFIRMATION'}),'unknown')
  assert.equal(f.checkoutOutcome('checkout',{...result,status:'AMOUNT_MISMATCH'}),'unknown')
  assert.equal(f.checkoutOutcome('checkout',{...result,status:'FAILED'}),'failed')
  assert.equal(f.checkoutOutcome('checkout',null),'unknown')
})
