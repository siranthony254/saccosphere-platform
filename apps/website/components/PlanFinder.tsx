'use client'

import { useState } from 'react'
import type { PricingCatalog } from '@/lib/api'
import { ONBOARDING_FROM_TIERS } from '@/lib/pricing'

type Tiers = PricingCatalog['subscription_tiers']
export function findTier(tiers:Tiers, raw:string) {
  const count=Number(raw)
  if(!/^\d+$/.test(raw) || !Number.isSafeInteger(count) || count<1)return
  const matches=tiers.filter(t=>count>=t.min_members && (t.max_members===null || count<=t.max_members))
  return matches.length===1 ? matches[0] : undefined
}

function price(value:string|number|null,from=false){
  if(value===null)return 'Custom quotation'
  return (from?'From ':'')+'KSh '+Number(value).toLocaleString('en-KE',{maximumFractionDigits:2})
}

export function PlanFinder({tiers}:{tiers:Tiers}){
  const [size,set]=useState('4820')
  const tier=findTier(tiers,size)
  return <div className="demo mt-8 rounded-2xl border border-rule bg-white p-5 sm:p-7">
    <div className="grid items-center gap-5 sm:grid-cols-[2fr_3fr]">
      <label className="font-semibold">How many members do you have?
        <input value={size} inputMode="numeric" onChange={e=>set(e.target.value.trim())}
          className="mt-3 block w-full rounded-lg border border-rule bg-surface p-3 text-lg"/>
      </label>
      <div aria-live="polite" className="rounded-xl bg-indigo p-5 text-white">
        {tier?<><h3 className="mb-2 text-lg font-semibold text-accent">{tier.name}</h3>
          <p>Monthly subscription · {price(tier.monthly_fee)}</p>
          <p>One-time onboarding · {price(tier.onboarding_fee,ONBOARDING_FROM_TIERS.has(tier.code))}</p>
        </>:<p>Enter a positive whole number. If no single package matches, please request a quotation.</p>}
      </div>
    </div>
    <p className="my-4 text-xs text-ink-soft">Core package estimate only. Optional services and transaction charges depend on your agreement. Compare all packages below.</p>
    <a href="/for-saccos#demo" className="demo-action">Discuss your package</a>
  </div>
}
