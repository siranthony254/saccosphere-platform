import type { PricingCatalog } from '@/lib/api'

const amount = (n: number | string | null) =>
  n === null ? 'Request quote' : 'KES ' + Number(n).toLocaleString('en-KE', { maximumFractionDigits: 2 })

export function Plans({ catalog }: { catalog: PricingCatalog | null }) {
  if (!catalog)
    return (
      <p role="status" className="mt-6">
        Current prices are unavailable.{' '}
        <a className="underline" href="/for-saccos#demo">
          Request a quote
        </a>{' '}
        or try again later.
      </p>
    )
  return (
    <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {catalog.subscription_tiers.map((t) => (
        <article key={t.code} className="rounded-card border border-rule bg-white p-6">
          <h3 className="text-lg font-semibold text-ink">{t.name}</h3>
          <p className="text-sm text-ink-soft">
            {t.min_members.toLocaleString('en-KE')}
            {t.max_members === null ? '+' : '–' + t.max_members.toLocaleString('en-KE')} members
          </p>
          <p className="my-4 font-serif text-2xl text-ink">
            {amount(t.monthly_fee)} <span className="font-sans text-sm text-ink-soft">monthly</span>
          </p>
          <p className="border-t border-rule pt-3 text-sm">
            One-time onboarding · {amount(t.onboarding_fee)}
          </p>
        </article>
      ))}
    </div>
  )
}

export function ConnectServices({ catalog }: { catalog: PricingCatalog }) {
  return (
    <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {catalog.connect_services.length === 0 && <p>No Connect services are currently listed.</p>}
      {catalog.connect_services.map((s) => (
        <article key={s.code} className="rounded-card border border-rule bg-white p-6">
          <h3 className="mb-4 font-semibold text-ink">{s.name}</h3>
          <dl className="space-y-3 text-sm">
            {Object.entries({
              Activation: amount(s.activation_fee),
              'Monthly base': amount(s.monthly_base_fee),
              Usage:
                amount(s.per_use_rate) + (s.per_use_rate !== null && s.unit_label ? ' ' + s.unit_label : ''),
            }).map(([label, value]) => (
              <div key={label} className="flex justify-between gap-3">
                <dt className="text-ink-soft">{label}</dt>
                <dd className="text-right">{value}</dd>
              </div>
            ))}
          </dl>
          {s.rate_is_planning_estimate && (
            <p className="mt-3 text-xs font-medium text-violet">
              Planning estimate. Confirm the rate before activation.
            </p>
          )}
        </article>
      ))}
    </div>
  )
}
