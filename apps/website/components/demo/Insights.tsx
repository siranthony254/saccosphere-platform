'use client'

import { useState } from 'react'
import { balances, branches, kes, nplRatio, outstanding, portfolio } from '@/lib/demo'
import { isLive } from '@/lib/releases'
import { Trend } from './Trend'
import { Answer } from './Answer'

const questions=[
  ['How healthy is the loan portfolio?',nplRatio+'% of the outstanding balance is non-performing. That includes substandard, doubtful and loss balances. Watch loans are shown separately.','Loan portfolio','June closing balances'],
  ['Which branch holds the most savings?',branches[0][0]+' leads with '+kes(branches[0][1])+'. The figures cover five branches.','Branch report','Savings by branch'],
  ['How much have savings grown?','Savings increased by '+kes(balances[5]-balances[0])+' between January and June.','Savings report','January to June'],
  ['How much did members contribute?', 'Members contributed KES 12,450,000 against an expected KES 15,000,000. That is 83% of the June target.','Contributions','June collection rate'],
]

function Portfolio(){
  let end=0
  const gradient=portfolio.map(([,value,color])=>{
    const start=end
    end+=value/outstanding*100
    return color+' '+start+'% '+end+'%'
  }).join(',')
  return <div className="flex flex-wrap items-center justify-center gap-5">
    <div aria-hidden="true" className="grid h-40 w-40 place-items-center rounded-full" style={{background:'conic-gradient('+gradient+')'}}>
      <div className="grid h-28 w-28 place-content-center rounded-full bg-white text-center"><strong className="text-xl">{nplRatio}%</strong>NPL ratio</div>
    </div>
    <div className="grow">{portfolio.map(([name,value,color])=><div key={name} className="flex items-center gap-2 py-1.5 text-xs">
      <span className="h-2 w-2 rounded-full" style={{background:color}}/><span className="grow">{name}</span><strong>{kes(value)}</strong>
    </div>)}</div>
  </div>
}

export function Insights({initial=0}:{initial?:number}){
  const [i,select]=useState(initial)
  const [,text,title,reference]=questions[i]
  return <div className="demo mt-7 rounded-2xl bg-white p-5 sm:p-7">
    <p className="demo-label">{!isLive('adminAi') && 'Coming soon · '}Illustrative answers · Sample data</p>
    <h3 className="mb-4 text-xl font-semibold">Ask about your reports</h3>
    <div className="grid gap-6 md:grid-cols-[2fr_3fr]">
      <div className="flex flex-col gap-2">{questions.map(([q],j)=>
        <button className="demo-option justify-start text-left" key={q} onClick={()=>select(j)} aria-pressed={i===j}>{q}</button>)}</div>
      <div aria-live="polite">
        {i===0 && <Portfolio/>}
        {i===1 && branches.map(([name,v])=><div className="mb-3 text-xs" key={name}>
          <div className="flex justify-between"><span>{name}</span><strong>{kes(v)}</strong></div>
          <div className="mt-1 h-2 rounded-full bg-surface"><div className="h-full rounded-full bg-violet" style={{width:v/branches[0][1]*100+'%'}}/></div>
        </div>)}
        {i===2 && <Trend/>}
        {i===3 && <><strong className="text-3xl">83%</strong> collected<progress className="mt-3 block w-full accent-violet" value={12450000} max={15000000} aria-label="Contributions collected"/></>}
        <Answer answer={{text,sources:[{title,reference}]}}/>
      </div>
    </div>
  </div>
}
