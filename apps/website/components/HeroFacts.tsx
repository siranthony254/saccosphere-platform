import { MARKET_CONTEXT } from '@/lib/constants'
import { isLive } from '@/lib/releases'
import { CountUp } from './CountUp'

// The hero's fact strip: what SaccoSphere offers, plus the market it
// serves. (Live network counters were shown here before; they reflected
// the pre-launch network rather than the platform being offered.)
const FACTS = [
  { value: '9', label: 'Packages, for SACCOs of 500 to 250,000+ members', tag: 'Core platform' },
  isLive('adminAi')
    ? { value: '6', label: 'Connect services: M-Pesa, SMS, USSD, IPRS, CRB, AI', tag: 'Connect' }
    : { value: '5', label: 'Connect services: M-Pesa, SMS, USSD, IPRS, CRB', tag: 'Connect' },
  { value: MARKET_CONTEXT.regulatedMembers, label: 'Regulated SACCO members in Kenya', tag: MARKET_CONTEXT.sourceLabel },
  { value: MARKET_CONTEXT.regulatedAssets, label: 'Regulated SACCO assets', tag: MARKET_CONTEXT.sourceLabel },
]

export function HeroFacts() {
  return (
    <div className="mx-auto mt-10 max-w-wide rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-6 sm:px-8">
      <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
        {FACTS.map((item) => (
          <div key={item.label}>
            <div className="mb-1.5 text-[10px] font-medium uppercase tracking-[0.1em] text-white/35">{item.tag}</div>
            <div className="text-2xl font-semibold text-white sm:text-[28px]"><CountUp value={item.value} /></div>
            <div className="mt-1 text-[12px] leading-snug text-white/45">{item.label}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
