'use client'

import { useState } from 'react'

const scenarios = [
  ['Memberships','A member checks two SACCOs in one app. Each balance belongs to its own account.','My accounts'],
  ['Guarantors','A borrower asks a guarantor at another SACCO. Sending a request does not commit the guarantor to the loan.','Request'],
  ['Repayment history','A member chooses whether to share a repayment record with a new SACCO. This example assumes the member has agreed.','Consent'],
  ['Access controls','A branch officer reviews an application within their SACCO. The other SACCO’s member register stays separate.','Restricted'],
]

export function DataFlywheel(){
  const [step,set]=useState(0)
  return <div className="demo w-full max-w-md rounded-2xl border border-rule bg-white p-4">
    <p className="demo-label">Explore a network example</p>
    <svg viewBox="0 0 320 160" className="w-full" aria-hidden="true">
      {[0,1].map(i=><g key={i} transform={'translate('+(i?258:62)+' 35)'}>
        <path d={i?'M0 0 Q0 90 -98 90':'M0 0 Q0 90 98 90'}
          className={i && step===3?'stroke-rule':'stroke-violet'} fill="none" strokeWidth="2" strokeDasharray={i&&step===3?'4 5':'0'}/>
        <rect x="-53" y="-21" width="106" height="42" rx="11" className={i&&step===3?'fill-ink-soft':'fill-indigo'}/>
        <text textAnchor="middle" y="4" className="fill-white text-xs">SACCO {i?'B':'A'}</text>
      </g>)}
      <rect x="105" y="101" width="110" height="45" rx="22" className="fill-accent"/>
      <text textAnchor="middle" x="160" y="128" className="fill-navy text-xs font-bold">{scenarios[step][2]}</text>
    </svg>
    <div className="grid grid-cols-2 gap-2">{scenarios.map(([label],i)=>
      <button key={label} className="demo-option px-2 text-xs" aria-pressed={step===i} onClick={()=>set(i)}>{label}</button>)}</div>
    <p className="mt-4 text-ink-soft" aria-live="polite">{scenarios[step][1]}</p>
  </div>
}
