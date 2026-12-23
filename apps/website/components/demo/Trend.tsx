'use client'

import { useId, useState } from 'react'
import { balances, months, kes } from '@/lib/demo'

export function Trend({extra=0}:{extra?:number}) {
  const [period, setPeriod] = useState(6)
  const [index, select] = useState(5)
  const gradient = useId()
  const series = balances.map((v,i)=>i===5?v+extra:v)
  const points = series.slice(-period).map((amount,i) => ({
    x: 12 + i * 456/(period-1), y: 93 - (amount-130000000)/700000,
    index: i+6-period,
  }))
  const path = points.map(({x,y})=>x+','+y).join(' ')
  return <div className="rounded-xl border border-rule bg-white p-4 text-ink">
    <div className="flex items-start justify-between gap-1">
      <div><p className="text-xs font-semibold">Savings growth</p>
        <p aria-live="polite" className="mt-1 text-xs text-ink-soft">{months[index]} · {kes(series[index])}</p></div>
      <div className="flex rounded-lg bg-surface p-1">
        {[3,6].map(n=><button key={n} aria-label={n+' months'} aria-pressed={period===n}
          onClick={()=>{setPeriod(n);select(5)}}
          className="rounded-md px-2 py-1.5 text-[11px] font-bold aria-pressed:bg-violet aria-pressed:text-white">{n}M</button>)}
      </div>
    </div>
    <div className="relative mt-2">
      <svg viewBox="0 0 480 104" aria-hidden="true" className="h-24 w-full" preserveAspectRatio="none">
        <defs><linearGradient id={gradient} x2="0" y2="1">
          <stop stopColor="#6D27DA" stopOpacity=".26"/><stop offset="1" stopColor="#6D27DA" stopOpacity=".01"/>
        </linearGradient></defs>
        {[20,55,90].map(y=><path key={y} d={'M0 '+y+'h480'} stroke="#e2def0" strokeDasharray="4 4"/>)}
        <polygon points={'12,104 '+path+' 468,104'} fill={'url(#'+gradient+')'}/>
        <polyline key={period} points={path} pathLength={1} fill="none" stroke="#6D27DA" strokeWidth="3" strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="demo-line"/>
      </svg>
      {points.map(({index:i,x,y})=><button key={i} aria-label={months[i]+' '+kes(series[i])}
        aria-pressed={index===i} onClick={()=>select(i)} onFocus={()=>select(i)} onMouseEnter={()=>select(i)}
        className="absolute top-0 flex h-full w-8 -translate-x-1/2 items-end justify-center text-[11px] text-ink-soft"
        style={{left:x/4.8+'%'}}>
        <span className={'absolute h-3 w-3 -translate-y-1/2 rounded-full border-2 border-white '+(index===i?'bg-accent ring-1 ring-accent':'bg-violet')} style={{top:y*96/104}}/>
        {months[i]}
      </button>)}
      <div className="h-6"/>
    </div>
  </div>
}
