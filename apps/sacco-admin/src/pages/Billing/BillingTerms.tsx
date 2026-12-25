import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { commercialTerms } from '@saccosphere/api-client'
import { RedWarning } from '@saccosphere/ui'
import { OfferAndContract } from './OfferAndContract'

const show = (value: unknown): string => {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (Array.isArray(value)) return value.map(v => String(v).replace(/_/g, ' ').toLowerCase()).join(', ')
  if (value === '' || value == null) return 'not set'
  return String(value).replace(/_/g, ' ').toLowerCase().replace(/^./, c => c.toUpperCase())
}

/** F-17: SaccoSphere's terms with this SACCO, as they stand today, plus any change already scheduled. */
export function BillingTerms() {
  const view = useQuery({ queryKey: ['commercial-terms-public'], queryFn: commercialTerms.public })
  if (view.isLoading) return <p className="p-5 text-sm">Loading terms…</p>
  if (view.isError || !view.data) return <p className="p-5 text-sm text-red-700">Could not load the terms.</p>
  const d = view.data
  return <div className="grid gap-5 p-5">
    <div>
      <Link to="/billing" className="text-xs text-ink-muted">← SaaS Billing</Link>
      <h1 className="text-lg font-semibold text-ink">Our terms with SaccoSphere</h1>
      <p className="text-xs text-ink-muted">
        {d.version.starting_values ? 'Standard terms.' : `Version ${d.version.number}, in force since ${d.version.effective_from}.`}
        {' '}Your signed contract takes priority where it says something different.
      </p>
    </div>
    <OfferAndContract />
    {d.scheduled.length > 0 && <div className="rounded border border-amber-300 bg-amber-50 p-3 text-sm">
      <p className="font-medium">Coming changes</p>
      {d.scheduled.map(s => <p key={s.number}>From {s.effective_from}: {s.changes.map(c => `${c.label}: ${show(c.old)} → ${show(c.new)}`).join('; ')}</p>)}
    </div>}
    {d.terms['tax.vat_registered'] === false && <p className="text-sm">Prices are shown without VAT. SaccoSphere is not charging VAT at the moment.</p>}
    <div className="grid gap-2">{d.notices.filter(n => !n.startsWith('Terms marked')).map(n => <RedWarning key={n}>{n}</RedWarning>)}</div>
    {d.sections.map(section => <section key={section.key} className="rounded border bg-white p-4">
      <h2 className="mb-2 font-semibold">{section.label}</h2>
      <dl className="grid gap-x-6 gap-y-1 text-sm md:grid-cols-[1fr_auto]">
        {d.fields.filter(f => f.section === section.key && (f.key !== 'tax.kra_pin' || Boolean(d.terms[f.key]))).map(f => <div key={f.key} className="contents">
          <dt className="text-ink-muted">{f.label}{f.help && <span className="block text-xs">{f.help}</span>}</dt>
          <dd className="font-medium">{show(d.terms[f.key])}</dd>
        </div>)}
      </dl>
    </section>)}
  </div>
}
