import { PlanFinder } from './PlanFinder'
import type { PricingCatalog } from '@/lib/api'
import { FALLBACK_TIERS, ONBOARDING_FROM_TIERS } from '@/lib/pricing'

const kes = (n: number | string) => 'KSh ' + Number(n).toLocaleString('en-KE', { maximumFractionDigits: 0 })

const members = (min: number, max: number | null) =>
  max === null
    ? `Above ${(min - 1).toLocaleString('en-KE')}`
    : min <= 1
      ? `Up to ${max.toLocaleString('en-KE')}`
      : `${min.toLocaleString('en-KE')} – ${max.toLocaleString('en-KE')}`

// Live tiers from the backend when available; the published schedule
// otherwise, so the page always shows prices.
export function Plans({ catalog, compact = false }: { catalog: PricingCatalog | null; compact?: boolean }) {
  const tiers = catalog?.subscription_tiers?.length ? catalog.subscription_tiers : FALLBACK_TIERS
  return (
    <>
    <PlanFinder tiers={tiers}/>
    <div tabIndex={0} role="region" aria-label="Compare subscription packages" className="mt-8 overflow-x-auto rounded-card border border-rule bg-white">
      <table className="w-full min-w-[520px] text-left text-[13.5px]">
        <thead>
          <tr className="bg-navy text-[11.5px] uppercase tracking-[0.08em] text-white/80">
            <th className="px-5 py-3.5 font-semibold">Package</th>
            <th className="px-5 py-3.5 font-semibold">Membership capacity</th>
            <th className="px-5 py-3.5 text-right font-semibold">Monthly subscription</th>
            {!compact && <th className="px-5 py-3.5 text-right font-semibold">One-time onboarding</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-rule">
          {tiers.map((t) => (
            <tr key={t.code} className="even:bg-surface">
              <td className="px-5 py-3.5 font-semibold text-ink">{t.name}</td>
              <td className="px-5 py-3.5 text-ink-soft">{members(t.min_members, t.max_members)}</td>
              <td className="px-5 py-3.5 text-right font-medium text-ink">
                {t.monthly_fee === null ? 'Custom quotation' : kes(t.monthly_fee)}
              </td>
              {!compact && (
                <td className="px-5 py-3.5 text-right text-ink-soft">
                  {t.onboarding_fee === null
                    ? 'Custom quotation'
                    : (ONBOARDING_FROM_TIERS.has(t.code) ? 'From ' : '') + kes(t.onboarding_fee)}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  )
}
