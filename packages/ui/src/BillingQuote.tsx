import { useState } from 'react'

type Quote = {
  id: string
  sacco_id: string
  tier_code: string
  member_count_used: number
  subscription_fee: number | null
  onboarding_fee: number | null
  quoted_at: string
  expires_at: string | null
  tier_version_id: string
  subscription_override_version_id: string | null
  connect_rate_quotes: Record<
    string,
    { rate: number | null; service_version_id: string | null; activation_version_id: string }
  >
}
type Result = { quote: Quote; stale: boolean; reasons: string[] }
type Props = {
  saccoId: string
  pricing: {
    createQuote: (id: string) => Promise<Quote>
    checkQuote: (id: string, quote: string) => Promise<Result>
  }
}
const price = (n: number | null) =>
  n === null
    ? 'By quotation'
    : 'KES ' + n.toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const human = (code: string) => code.replace(/_/g, ' ').toLowerCase()
const timestamp = (date: string) =>
  new Date(date).toLocaleString('en-KE', { timeZone: 'Africa/Nairobi' }) + ' EAT'

export function BillingQuote(props: Props) {
  return <QuoteForm key={props.saccoId} {...props} />
}
function QuoteForm({ saccoId, pricing }: Props) {
  const [lookup, setLookup] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<Result>()
  const quote = result?.quote
  async function load(existing: boolean) {
    if (busy) return
    const id = lookup.trim().toLowerCase()
    if (existing && !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)) {
      setError('Enter the full quote ID.')
      return
    }
    setResult(undefined)
    setBusy(true)
    setError('')
    try {
      const response = existing
        ? await pricing.checkQuote(saccoId, id)
        : { quote: await pricing.createQuote(saccoId), stale: false, reasons: [] }
      setLookup(response.quote.id)
      setResult(response)
    } catch (e) {
      setError((e as Error)?.message || 'Quote unavailable. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="mb-5 rounded-lg border border-surface-3 bg-surface p-4 text-sm text-ink">
      <h2 className="font-semibold">SACCO pricing quote</h2>
      <p className="my-2 text-xs text-ink-muted">
        Generate a saved snapshot of this SACCO’s rates. Check a previous quote for expiry or pricing changes.
        Generate a new quote after membership changes.
      </p>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          void load(true)
        }}
      >
        <button
          type="button"
          disabled={busy}
          onClick={() => load(false)}
          className="rounded bg-violet-700 px-3 py-2 text-white disabled:opacity-50"
        >
          Generate quote
        </button>
        <input
          value={lookup}
          aria-label="Saved quote ID"
          disabled={busy}
          className="min-w-0 grow rounded border bg-surface px-2 font-mono text-xs"
          placeholder="Saved quote ID"
          onChange={(e) => {
            setLookup(e.target.value)
            setResult(undefined)
            setError('')
          }}
        />
        <button disabled={busy || !lookup.trim()} className="rounded border px-3 py-2 disabled:opacity-50">
          Check quote
        </button>
      </form>
      {busy && <p role="status">Loading quote…</p>}
      {error && (
        <p role="alert" className="mt-2 text-red-700">
          {error}
        </p>
      )}
      {result && quote && (
        <div className="mt-4 space-y-3">
          <p role="status" className={result.stale ? 'font-medium text-red-700' : 'text-ink'}>
            {result.stale ? 'Outdated quote. Generate a new quote.' : 'Pricing snapshot'}{' '}
            {result.reasons.map(human).join(', ')}
          </p>
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Object.entries({
              Plan: human(quote.tier_code),
              'Member count used': quote.member_count_used.toLocaleString(),
              'Monthly subscription': price(quote.subscription_fee),
              'One-time onboarding': price(quote.onboarding_fee),
            }).map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-ink-muted">{label}</dt>
                <dd className="font-semibold capitalize">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="text-xs">
            Quoted {timestamp(quote.quoted_at)} ·{' '}
            {quote.expires_at ? 'Expires ' + timestamp(quote.expires_at) : 'No fixed expiry'}
          </p>
          <h3 className="font-semibold">Active Connect rates per use</h3>
          {!Object.keys(quote.connect_rate_quotes).length && <p>No active services on this quote.</p>}
          {Object.entries(quote.connect_rate_quotes).map(([code, item]) => (
            <p key={code}>
              {code} · {item.rate === null ? 'No per-use rate specified' : price(item.rate)}
            </p>
          ))}
          <p className="text-xs text-ink-muted">
            This quote excludes Connect base and activation fees, usage totals and transaction charges. See
            issued invoices for amounts due.
          </p>
          <details className="break-all text-xs">
            <summary className="cursor-pointer">Pricing records</summary>
            <p>Quote {quote.id}</p>
            <p>SACCO {quote.sacco_id}</p>
            <p>Tier version {quote.tier_version_id}</p>
            {quote.subscription_override_version_id && (
              <p>Override {quote.subscription_override_version_id}</p>
            )}
            {Object.entries(quote.connect_rate_quotes).map(([code, item]) => (
              <p key={code}>
                {code} service {item.service_version_id ?? 'unavailable'} · activation{' '}
                {item.activation_version_id}
              </p>
            ))}
          </details>
        </div>
      )}
    </section>
  )
}
