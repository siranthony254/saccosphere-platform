'use client'

import { useState } from 'react'
import { accounts, deposit, kes } from '@/lib/demo'
import { Directory, Journal, LoanReview } from './Explorer'
import { Overview } from './Overview'
import { Reserves } from './Reserves'
import { Insights } from './Insights'

const screens = ['Dashboard','Members','Loans','Contributions','Journal','Reports'] as const
type Screen = typeof screens[number]

export function Sandbox(){
  const [run,reset]=useState(0)
  return <Workspace key={run} reset={()=>reset(run+1)}/>
}

function Workspace({reset}:{reset:()=>void}){
  const [view,go]=useState<Screen>('Dashboard')
  const [posted,post]=useState(false)
  const member=accounts[0]
  const extra=posted?deposit:0
  return <div className="mt-7 rounded-2xl border border-rule bg-white shadow-lg">
    <div className="flex flex-wrap items-center gap-2 rounded-t-2xl bg-navy p-4 text-white">
      {screens.map(s=><button key={s} onClick={()=>go(s)} aria-pressed={view===s} className="rounded-lg px-3 py-2 hover:bg-indigo aria-pressed:bg-violet">{s}</button>)}
      <button className="ml-auto rounded-lg border border-accent px-3 py-2 text-accent" onClick={reset}>Reset demo</button>
    </div>
    <div className="p-4 sm:p-7">
      <p className="mb-4 font-semibold text-violet" role="status">{view} · {posted?'Sample contribution recorded':'Sample data'}</p>
      {view==='Dashboard' && <div className="grid items-start gap-6 lg:grid-cols-2">
        <Overview extra={extra}/>
        <div>
          <h2>Start with a task</h2>
          <div className="my-4 flex flex-wrap gap-2">
            <button className="demo-action" onClick={()=>go('Contributions')}>Trace a contribution</button>
            <button className="demo-option" onClick={()=>go('Loans')}>Review a loan</button>
          </div>
          <Reserves/>
        </div>
      </div>}
      {view==='Members' && <Directory extra={extra}/>}
      <div hidden={view!=='Loans'}>
        <p className="mb-3 text-ink-soft">Practice the decision step with a sample application. Real applications are subject to your SACCO’s checks and approval policy.</p>
        <LoanReview decision/>
      </div>
      {view==='Contributions' && <div>
        <h2>{member.name} · {member.id}</h2>
        <p className="mt-4">BOSA savings · <strong>{kes(member.bosa+extra)}</strong></p>
        <p className="mb-4 text-ink-soft">Simulate a new confirmed contribution of {kes(deposit)}. The journal and member balance will update together.</p>
        {posted?<button className="demo-action" onClick={()=>go('Journal')}>View journal entry</button>
          :<button className="demo-action" onClick={()=>post(true)}>Record sample contribution</button>}
      </div>}
      {view==='Journal' && (posted?<><Journal/><button className="demo-option mt-4" onClick={()=>go('Members')}>Check member balance</button></>
        :<button className="demo-action" onClick={()=>go('Contributions')}>Record a contribution first</button>)}
      {view==='Reports' && <>
        <p>June closing snapshot · excludes your practice transactions</p>
        <Insights/>
      </>}
    </div>
  </div>
}
