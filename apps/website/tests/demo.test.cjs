const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const root = path.join(__dirname, '..')
function load(file) {
  const target = require.resolve(path.join(root,file))
  const {outputText,diagnostics} = ts.transpileModule(fs.readFileSync(target,'utf8'),{
    fileName:target,reportDiagnostics:true,
    compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}
  })
  assert.equal(diagnostics.length,0,file)
  const exports={}
  function local(id){
    if (!id.startsWith('.') && !id.startsWith('@/')) return require(id)
    const stem = id.startsWith('@/') ? id.slice(2) : path.join(path.dirname(file),id)
    for(const ext of ['.tsx','.ts','/index.tsx']) if(fs.existsSync(path.join(root,stem+ext))) return load(stem+ext)
    throw Error(id)
  }
  new Function('require','exports',outputText)(local,exports)
  return exports
}
const render=(file,name,props={})=>renderToStaticMarkup(React.createElement(load(file+'.tsx')[name],props))
const demo=(name,props)=>render('components/demo/'+name,name,props)
const data=load('lib/demo.ts')
test('1. Sample accounts and institution totals reconcile',()=>{
  assert.equal(data.savings,186400000)
  assert.equal(data.outstanding,124600000)
  assert.equal(data.nplRatio,6)
  assert.equal(data.balances.at(-1),data.savings)
  assert.equal(data.kes(12345),'KES 12,345')
})

test('1. Dashboard uses sample balances and accessible chart values',()=>{
  const s=demo('Overview')
  for(const term of ['Sample data','Total members','KES 186.4M','KES 124.6M','Default rate','Jun · KES 186,400,000','3 months'])assert.ok(s.includes(term),term)
})

test('2. Homepage previews the dashboard and preserves both audience journeys',()=>{
 const html=render('components/Hero','Hero')
 for(const x of ['Run your SACCO','Sample data','Savings growth','#explore','/for-members#member-tour'])assert.ok(html.includes(x),x)
})

test('3. Six module views render independent sample records',()=>{
  for(const [initial,term] of Object.entries({Members:'Amani Wanjiru',Savings:'Savings growth',Loans:'PENDING_APPROVAL',Accounting:'Member savings',Reports:'12,450,000',Dashboard:'6.00%'})){
    assert.ok(demo('Explorer',{initial}).includes(term),initial)
  }
})

test('4. Member balance, loan progress, statement and separate application',()=>{
  ['KES 85,400','40% repaid','KES 80,400','APP-104'].forEach((text,initial)=>{
    const s=demo('MemberTour',{initial}).replaceAll('<!-- -->','')
    assert.ok(s.includes(text),text)
  })
})

test('5. Sample answers remain sourced and clearly marked as planned',()=>{
  ;['Non-performing','Nairobi','54,000,000','83%'].forEach((text,initial)=>{
    const html=demo('Insights',{initial}).toLowerCase()
    for(const term of [text.toLowerCase(),'sources','coming soon','sample data'])assert.ok(html.includes(term),term)
  })
  assert.doesNotMatch(demo('Answer',{answer:{text:'unsupported',sources:[]}}),/unsupported/)
})

test('6. Responsive illustrations exist for both audiences',()=>{
 for(const photo of ['member','officer']){
   const img=fs.readFileSync(path.join(root,'public',photo+'.png'))
   assert.equal(img.readUInt32BE(16),1536)
   assert.equal(img.readUInt32BE(20),1024)
   const s=render('components/PageHero','PageHero',{photo,title:'Test',eyebrow:'Test'})
   assert.ok(s.includes('srcSet') && s.includes(photo+'.png'))
 }
})

test('7. Network scenarios include consent and restricted access',()=>{
 const s=render('components/DataFlywheel','DataFlywheel')
 for(const label of ['Memberships','Guarantors','Repayment history','Access controls','its own account'])assert.ok(s.includes(label))
 assert.match(fs.readFileSync(path.join(root,'app/security/page.tsx'),'utf8'),/Approval requires a separate grant/)
})

test('8. Practice contribution updates sample screens without changing the June snapshot',()=>{
  assert.ok(demo('Sandbox').includes('Reset demo'))
  assert.ok(demo('Overview',{extra:5000}).includes('186,405,000'))
  assert.ok(render('components/demo/Explorer','Directory',{extra:5000}).includes('67,000'))
  assert.equal(data.accounts[0].bosa,62000)
  for(const file of fs.readdirSync(path.join(root,'components/demo'))){
    const code=fs.readFileSync(path.join(root,'components/demo',file),'utf8')
    assert.doesNotMatch(code,/fetch\(|axios|localStorage|sessionStorage|@saccosphere\/api-client/)
  }
})

test('9. Package estimate honours the shared catalogue, exact boundaries and quotes',()=>{
 const {findTier}=load('components/PlanFinder.tsx')
 const tiers=load('lib/pricing.ts').FALLBACK_TIERS
 for(const t of tiers){
   assert.equal(findTier(tiers,String(Math.max(1,t.min_members))).code,t.code)
   if(t.max_members!==null) assert.equal(findTier(tiers,String(t.max_members)).code,t.code)
 }
 for(const v of ['','0','-10','20.3','1e6','bad'])assert.equal(findTier(tiers,v),undefined)
 assert.equal(findTier(tiers,'250001').monthly_fee,null)
 assert.equal(findTier([...tiers,tiers[0]],'500'),undefined)
 const live=[{...tiers[2],monthly_fee:'12345',onboarding_fee:null}]
 const view=render('components/PricingCatalog','Plans',{catalog:{subscription_tiers:live}})
 assert.ok(view.includes('KSh 12,345') && view.includes('Custom quotation'))
})

test('10. Public demo route and homepage render without credentials',()=>{
 const page=render('app/demo/page','default')
 assert.ok(page.includes('fictional records') && page.includes('Reset demo'))
 const home=render('app/page','default')
 for(const item of ['id="explore"','/demo','Sample data','Illustrative answers','member.png','officer.png'])assert.ok(home.includes(item),item)
})

test('Sample screens show every organisation kind and the grouped admin menu',()=>{
  const p=(name,props)=>render('components/demo/Previews',name,props)
  const showcase=p('MemberAppShowcase')
  for(const term of ['Credit union','Cooperative','Microfinance','SACCO','Find an organisation to join','Sample data','Leaving this credit union'])assert.ok(showcase.includes(term),term)
  assert.ok(!showcase.includes('Leaving this SACCO'))
  const data=load('lib/demo.ts')
  assert.equal(data.portfolioTotal,data.memberships.reduce((s,m)=>s+m.savings+m.shares,0))
  for(const screen of Object.keys(load('components/demo/Previews.tsx').SCREENS)){
    const s=p('AdminPreview',{screen})
    assert.ok(s.includes('Find a page'),screen)
    assert.ok(s.includes('Sample data'),screen)
  }
  assert.ok(p('AdminPreview',{screen:'loans'}).includes('Loan approvals'))
  const dash=p('AdminPreview',{screen:'dashboard'})
  for(const term of ['Horizon SACCO Society Limited','Liquidity Status &amp; Reserves','NPL Ratio: 6.00%','4,820'])assert.ok(dash.includes(term),term)
})
