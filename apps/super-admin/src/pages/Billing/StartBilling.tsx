import { useState, type FormEvent } from 'react'
import { formatBusinessDate, nairobiDaysAgo, nairobiToday, type ApiError } from '@saccosphere/api-client'
import { useBillingTerms, useSaccosBillingNotStarted, useStartBilling } from '../../hooks/useBilling'

const inputClass = 'mt-1 w-full rounded-lg border border-mid bg-surface px-2 py-1.5 text-[13px] text-ink'
const kes = (value: string) => `KES ${Number(value).toLocaleString('en-KE', { minimumFractionDigits: 2 })}`

// New SACCOs are not billed until someone starts it here, so this list stays
// visible until it is empty.
export function StartBilling() {
  const { data, isLoading, isError, isFetching, refetch } = useSaccosBillingNotStarted()
  const [openId, setOpenId] = useState<string | null>(null)
  const [done, setDone] = useState('')
  const ready = data?.filter((row) => row.payment_ready).length ?? 0

  return (
    <details className="mb-3 rounded-lg border border-mid bg-surface p-4 text-sm">
      <summary className="cursor-pointer font-semibold">
        SACCOs not being billed yet
        {data && !isError && (
          <span
            className={`ml-2 rounded-full px-2 py-0.5 text-[11px] ${
              ready ? 'bg-amber-50 text-amber-800' : 'bg-mint-50 text-mint-700'
            }`}
          >
            {data.length}
            {ready > 0 && `, ${ready} already able to collect payments`}
          </span>
        )}
      </summary>
      <p className="my-2 text-xs text-ink-muted">
        Approving a SACCO&apos;s M-Pesa setup does not start its billing. Start it here once the agreement is signed.
      </p>
      <button
        type="button"
        disabled={isFetching}
        onClick={() => refetch()}
        className="rounded border px-3 py-1.5 text-xs disabled:opacity-50"
      >
        Refresh
      </button>
      {done && (
        <p role="status" className="mt-2 text-mint-700">
          {done}
        </p>
      )}
      {isError ? (
        <p role="alert" className="mt-2">
          Unable to load SACCOs waiting for billing.
        </p>
      ) : isLoading ? (
        <p className="mt-2">Loading SACCOs…</p>
      ) : data?.length === 0 ? (
        <p className="mt-2">Billing has started for every active SACCO.</p>
      ) : (
        <ul className="mt-2 divide-y divide-surface-2">
          {data?.map((row) => (
            <li key={row.sacco_id} className="py-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-medium">{row.sacco_name}</span>
                  <span className={`ml-2 text-xs ${row.payment_ready ? 'text-amber-800' : 'text-ink-muted'}`}>
                    {row.payment_ready ? 'Can already collect payments' : 'Payments not set up yet'}
                  </span>
                </div>
                <button
                  type="button"
                  aria-expanded={openId === row.sacco_id}
                  onClick={() => {
                    setDone('')
                    setOpenId(openId === row.sacco_id ? null : row.sacco_id)
                  }}
                  className="text-xs underline"
                >
                  {openId === row.sacco_id ? 'Close' : 'Start billing'}
                </button>
              </div>
              {openId === row.sacco_id && (
                <StartBillingForm
                  saccoId={row.sacco_id}
                  saccoName={row.sacco_name}
                  onStarted={(text) => {
                    setDone(text)
                    setOpenId(null)
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </details>
  )
}

function StartBillingForm({
  saccoId,
  saccoName,
  onStarted,
}: {
  saccoId: string
  saccoName: string
  onStarted: (text: string) => void
}) {
  const terms = useBillingTerms(saccoId)
  const start = useStartBilling()
  const [reference, setReference] = useState('')
  const [signatory, setSignatory] = useState('')
  const [signedOn, setSignedOn] = useState('')
  const [goLive, setGoLive] = useState('')
  // The fee that was ticked, so a changed fee has to be ticked again.
  const [confirmedFee, setConfirmedFee] = useState<string | null | undefined>(undefined)
  const [error, setError] = useState('')

  if (terms.isLoading) return <p className="mt-2 text-xs">Loading terms…</p>
  if (terms.isError || !terms.data) {
    return (
      <p role="alert" className="mt-2 text-xs">
        Unable to load this SACCO&apos;s terms.{' '}
        <button type="button" className="underline" onClick={() => terms.refetch()}>
          Try again
        </button>
      </p>
    )
  }

  const { onboarding_fee: fee, monthly_fee: monthlyFee, tier_name: tierName } = terms.data
  const feeText = fee === null ? 'Not agreed yet' : Number(fee) === 0 ? 'Free' : kes(fee)
  const feeNote =
    fee === null
      ? 'No onboarding invoice is sent until the agreed fee is entered in Django admin. It is then sent automatically, so do not also add a one-off charge for it.'
      : Number(fee) === 0
        ? 'No onboarding invoice is sent.'
        : 'An onboarding invoice for this amount is created within a few minutes and emailed to the SACCO, due in 7 days.'
  const confirmed = confirmedFee === fee
  const complete = !!(reference.trim() && signatory.trim() && signedOn && goLive && confirmed)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (start.isPending || !complete) return
    if (
      !window.confirm(
        `Start billing ${saccoName} from ${formatBusinessDate(goLive)}? Onboarding fee: ${feeText}. This cannot be undone or changed here.`
      )
    )
      return
    setError('')
    try {
      const result = await start.mutateAsync({
        saccoId,
        agreement_reference: reference.trim(),
        signatory_name: signatory.trim(),
        agreement_signed_on: signedOn,
        go_live_date: goLive,
        onboarding_fee: fee,
      })
      const from = formatBusinessDate(result.go_live_date)
      onStarted(
        result.already_activated
          ? `Billing for ${saccoName} had already been started, from ${from}. Nothing was changed.`
          : `Billing for ${saccoName} starts from ${from}.`
      )
    } catch (caught) {
      const { code, status, message } = caught as Partial<ApiError>
      if (code === 'ONBOARDING_FEE_CHANGED') {
        setConfirmedFee(undefined)
        await terms.refetch()
        setError('The onboarding fee has just changed. Check the new figure above and confirm it.')
      } else if (status != null && status >= 400 && status < 500) {
        setError(message || 'The details were not accepted.')
      } else {
        // The server starts billing only once, so sending it again is safe.
        setError('We could not confirm that billing started. It is safe to try again.')
      }
    }
  }

  return (
    <form onSubmit={submit} className="mt-3 rounded-lg border border-mid p-3">
      <dl className="mb-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
        {[
          ['Plan', tierName],
          ['Onboarding fee (once)', feeText],
          ['Monthly fee', monthlyFee === null ? 'Not agreed yet' : kes(monthlyFee)],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-ink-muted">{label}</dt>
            <dd className="font-semibold text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mb-3 text-xs text-ink-muted">
        {feeNote} The monthly fee is free for the calendar month of the go-live date.
      </p>
      <fieldset disabled={start.isPending} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="text-xs text-ink-muted">
          Agreement reference
          <input
            className={inputClass}
            maxLength={100}
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            required
          />
        </label>
        <label className="text-xs text-ink-muted">
          Signed by (SACCO official)
          <input
            className={inputClass}
            maxLength={200}
            value={signatory}
            onChange={(e) => setSignatory(e.target.value)}
            required
          />
        </label>
        <label className="text-xs text-ink-muted">
          Date signed
          <input
            type="date"
            className={inputClass}
            max={nairobiToday()}
            value={signedOn}
            onChange={(e) => setSignedOn(e.target.value)}
            required
          />
        </label>
        <label className="text-xs text-ink-muted">
          Go-live date
          <input
            type="date"
            className={inputClass}
            min={signedOn || undefined}
            max={nairobiDaysAgo(-365)}
            value={goLive}
            onChange={(e) => setGoLive(e.target.value)}
            required
          />
        </label>
        <label className="flex items-start gap-2 text-xs text-ink sm:col-span-2">
          <input
            type="checkbox"
            className="mt-0.5"
            checked={confirmed}
            onChange={(e) => setConfirmedFee(e.target.checked ? fee : undefined)}
          />
          {fee === null
            ? 'The onboarding fee is still to be agreed with the SACCO.'
            : `The signed agreement shows this onboarding fee: ${feeText}.`}
        </label>
      </fieldset>
      {error && (
        <p role="alert" className="mt-2 text-xs text-red-700">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={start.isPending || !complete}
        className="mt-3 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
      >
        {start.isPending ? 'Starting…' : 'Start billing'}
      </button>
    </form>
  )
}
