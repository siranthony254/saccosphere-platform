'use client'

import { useRef, useState } from 'react'
import { accounts, deposit, institution, kes } from '@/lib/demo'

// Web rendering of HomeScreen's single-SACCO balance card, account breakdown,
// repayment progress, StatementScreen and pending application tracker.
const steps = [
  ['My account','See how deposits and withdrawable savings add up.'],
  ['Active loan','Check the remaining balance and how much has been repaid.'],
  ['Savings statement','Trace a contribution from the opening balance to the closing balance.'],
  ['Membership application','Follow a separate sample application through review.'],
]
export function MemberTour({initial=0}:{initial?:number}){
  const [step,set] = useState(initial)
  const touch=useRef<[number,number]>()
  const member=accounts[0]
  const total=member.bosa+member.fosa
  const principal=60000
  const progress=Math.round(100*(principal-member.loan)/principal)
  const rows=[
    [['BOSA savings',kes(member.bosa)],['FOSA savings',kes(member.fosa)],['Share capital',kes(10000)],['Loan limit',kes(120000)]],
    [['Development loan',kes(principal)],['Outstanding',kes(member.loan)]],
    [['Opening balance',kes(total-deposit)],['Total credits','+'+kes(deposit)],['Total debits',kes(0)],['Closing balance',kes(total)]],
    [['Reference','APP-104'],['Submitted','12 June'],['Status','Under review']],
  ]
  return <section id="member-tour" className="demo scroll-mt-24 overflow-hidden border-b border-rule bg-surface px-5 py-16">
    <div className="mx-auto grid max-w-page items-center gap-10 md:grid-cols-2">
      <div>
        <p className="demo-label">Member app · Sample screens</p>
        <h2>Your SACCO on your phone</h2>
        <p className="my-5 text-ink-soft">Choose a screen or swipe across the phone.</p>
        <div className="grid gap-2" role="group" aria-label="Member screens">
          {steps.map(([title,body],i)=><button key={title} aria-pressed={step===i} onClick={()=>set(i)}
            className="rounded-xl border border-rule bg-white px-4 py-3 text-left aria-pressed:border-violet aria-pressed:text-violet">
            <strong>{title}</strong><span className="mt-1 block text-xs text-ink-soft">{body}</span>
          </button>)}
        </div>
      </div>
      <div className="relative mx-auto w-full max-w-[330px] rounded-[38px] border-[9px] border-navy bg-surface px-3 pb-5 pt-2 text-xs shadow-2xl"
        onTouchStart={e=>{const t=e.touches[0];touch.current=[t.clientX,t.clientY]}}
        onTouchEnd={e=>{
          if(!touch.current)return
          const t=e.changedTouches[0],dx=t.clientX-touch.current[0],dy=t.clientY-touch.current[1]
          touch.current=undefined
          if(Math.abs(dx)>Math.max(48,Math.abs(dy)))set((step+(dx<0?1:steps.length-1))%steps.length)
        }}>
        <div className="mx-auto mb-4 h-4 w-24 rounded-full bg-navy"/>
        <div className="mb-4 flex justify-between"><strong>SaccoSphere</strong><span className="text-ink-soft">Demo · {step+1}/4</span></div>
        <div className="min-h-[355px]" aria-live="polite">
          <div className="relative overflow-hidden rounded-2xl bg-indigo p-4 text-white">
            <div className="absolute -right-12 -top-10 h-36 w-36 rounded-full border-[20px] border-white/5"/>
            <p className="text-[10px] uppercase tracking-wide text-white/80">{step===0?'Total savings — ':''}{institution}</p>
            <p className="my-3 text-xl font-semibold">{step===0?kes(total):steps[step][0]}</p>
            {step===0?<div className="grid grid-cols-3 gap-1 text-[11px]">{[['BOSA',member.bosa],['FOSA',member.fosa],['Loan limit',120000]].map(([key,n])=><div key={key}>{key}<strong className="block">{n.toLocaleString('en-KE')}</strong></div>)}</div>:<span>{step===3?'New applicant':member.name+' · June'}</span>}
          </div>
          <div className="mt-4 rounded-2xl border border-rule bg-white p-4">
            <strong>{['Account breakdown','In repayment','June','Pending application'][step]}</strong>
            {rows[step].map(([label,value])=><div className="flex flex-wrap justify-between gap-1 border-b border-rule py-3" key={label}><span className="text-ink-soft">{label}</span><strong>{value}</strong></div>)}
            {step===1&&<><div className="my-3 h-2 rounded bg-surface"><div className="h-full rounded bg-violet" style={{width:progress+'%'}}/></div>{progress}% repaid</>}
            {step===2&&<p className="mt-3 text-violet">12 June · Contribution +{kes(deposit)}</p>}
            {step===3&&<p className="mt-3">Submitted → <strong className="text-violet">Under review</strong> → Decision</p>}
          </div>
        </div>
        <div className="flex justify-between"><button className="demo-option" onClick={()=>set((step+3)%4)}>Previous</button><button className="demo-action" onClick={()=>set((step+1)%4)}>Next</button></div>
      </div>
    </div>
  </section>
}
