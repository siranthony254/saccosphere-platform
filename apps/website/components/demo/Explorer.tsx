'use client'

import { useState } from 'react'
import { accounts, deposit, institution, kes, loan, metrics, outstanding, savings } from '@/lib/demo'
import { Reserves } from './Reserves'
import { Trend } from './Trend'

const pages = ['Members','Savings','Loans','Accounting','Reports','Dashboard'] as const
type Page = typeof pages[number]

function Rows({ rows }: { rows: [string, string][] }) {
  return <dl>{rows.map(([title,value])=><div className="flex flex-wrap justify-between gap-2 border-b border-rule py-3" key={title}>
    <dt className="text-ink-soft">{title}</dt><dd className="font-semibold">{value}</dd>
  </div>)}</dl>
}

export function Directory({extra=0}:{extra?:number}){
  const [query,search]=useState('')
  const results=accounts.filter(m=>(m.name+' '+m.id).toLowerCase().includes(query.trim().toLowerCase()))
  const [id,open]=useState(accounts[0].id)
  const person=results.find(m=>m.id===id) ?? results[0]
  return <div className="grid gap-5 md:grid-cols-2">
    <div><h4>Member directory</h4>
      <input type="search" aria-label="Search sample members" placeholder="Search name or member number" className="mb-2 w-full rounded-lg border border-rule p-3" value={query} onChange={e=>search(e.target.value)}/>
      {!results.length && <p role="status">No match. Try H001 or Imani.</p>}
      {results.map(m=><button key={m.id} className="flex w-full items-center gap-3 rounded-lg p-3 text-left hover:bg-surface aria-pressed:bg-violet/10" aria-pressed={m===person} onClick={()=>open(m.id)}>
        <span className="rounded-full bg-indigo p-2 text-xs text-white">{m.name.split(' ').map(part=>part[0]).join('')}</span>
        <span className="grow">{m.name}</span><span className="text-xs text-ink-soft">{m.id}</span></button>)}
    </div>
    {person && <div className="rounded-xl bg-surface p-5">
      <p className="mb-2 text-xs font-semibold text-violet">Active · {person.id}</p>
      <h4>{person.name}</h4>
      <Rows rows={[['BOSA savings',kes(person.bosa+(person===accounts[0]?extra:0))],['FOSA savings',kes(person.fosa)],['Active loans',person.loan?'1':'0'],['Outstanding',kes(person.loan)]]}/>
    </div>}
  </div>
}

export function LoanReview({ decision=false }: { decision?:boolean }) {
  const [status,set]=useState('PENDING_APPROVAL')
  return <div><h4>{loan.applicant.name} · {kes(loan.amount)}</h4>
    <Rows rows={[['Current status',status],['Loan type','Development loan'],['Term',loan.term+' months'],['Notes','Workshop equipment'],['CRB Score','No CRB record']]}/>
    <div className="mt-4 flex flex-wrap gap-2" aria-live="polite">
      {status==='PENDING_APPROVAL' ? <button className="demo-action" onClick={()=>set('UNDER_REVIEW')}>Move to Under Review</button>
        : status==='UNDER_REVIEW' && decision ? <>
          <button className="demo-action" onClick={()=>set('APPROVED')}>Simulate approval</button>
          <button className="demo-option" onClick={()=>set('REJECTED')}>Simulate rejection</button></>
        : <p>{status==='UNDER_REVIEW'?'The application is ready for appraisal.':status==='APPROVED'?'Approved in this demo. No payout was initiated.':'Rejected in this demo.'}</p>}
      {status!=='PENDING_APPROVAL' && <button className="demo-option" onClick={()=>set('PENDING_APPROVAL')}>Reset loan</button>}
    </div>
  </div>
}

export function Journal({amount=deposit}:{amount?:number}){
  return <div><h4>General Ledger Journal Entries</h4>
    <p>Member contribution · {accounts[0].id} · KES</p>
    <div className="overflow-auto"><table className="mt-4 w-full text-right text-xs sm:text-sm">
      <thead><tr><th className="text-left">Account</th><th>Debit</th><th>Credit</th></tr></thead>
      <tbody>{[['Bank',amount,0],['Member savings',0,amount],['Total',amount,amount]].map(([name,dr,cr])=>
        <tr key={name} className="border-t border-rule last:font-bold"><td className="py-4 text-left">{name}</td><td>{dr.toLocaleString('en-KE')}</td><td>{cr.toLocaleString('en-KE')}</td></tr>)}</tbody>
    </table></div>
    <p className="text-xs text-ink-soft">This entry increases both the bank balance and the amount owed to the member.</p>
  </div>
}

export function Explorer({initial='Members'}:{initial?:Page}){
  const [page,choose]=useState<Page>(initial)
  return <section id="explore" className="demo scroll-mt-32 border-b border-rule bg-surface px-5 py-16">
    <div className="mx-auto max-w-wide">
      <p className="demo-label">SACCO Admin · Interactive preview</p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2>Take a look inside SaccoSphere</h2>
        <a className="demo-action" href="/demo">Try the demo →</a>
      </div>
      <div className="mt-7 overflow-hidden rounded-2xl border border-rule bg-white shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-navy px-5 py-4 text-white">
          <strong>{institution}</strong><span className="text-xs text-accent">Sample data · June</span>
        </div>
        <div className="grid md:grid-cols-[180px_minmax(0,1fr)]">
          <div className="flex flex-wrap content-start gap-1 bg-indigo p-3 md:flex-col" role="group" aria-label="Preview a module">
            {pages.map(p=><button key={p} className="rounded-lg px-3 py-2.5 text-left text-xs font-semibold text-white hover:bg-white/10 aria-pressed:bg-violet md:w-full md:text-sm" aria-pressed={page===p} onClick={()=>choose(p)}>{p}</button>)}
          </div>
          <div className="min-w-0 p-4 sm:p-7">
            {page==='Members' && <Directory/>}
            {page==='Savings' && <Trend/>}
            {page==='Loans' && <LoanReview/>}
            {page==='Accounting' && <Journal/>}
            {page==='Reports' && <><h4>Reports</h4><Rows rows={[['Total members',metrics.total_members.toLocaleString('en-KE')],['Total savings',kes(savings)],['Active loans',kes(outstanding)],['Monthly contributions',kes(12450000)]]}/></>}
            {page==='Dashboard' && <div className="max-w-xl"><Reserves/></div>}
          </div>
        </div>
      </div>
    </div>
  </section>
}
