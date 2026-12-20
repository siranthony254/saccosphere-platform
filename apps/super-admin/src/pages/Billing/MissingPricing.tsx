import { useSaccosMissingPricing } from '../../hooks/useBilling'

// Custom-quote SACCOs with no agreed fee are skipped by automatic billing, so
// this stays visible until each one is priced.
export function MissingPricing({ onSelect, disabled }: { onSelect: (saccoId: string) => void; disabled: boolean }) {
  const { data, isLoading, isError, isFetching, refetch } = useSaccosMissingPricing()
  return (
    <details className="mb-3 rounded-lg border border-mid bg-surface p-4 text-sm">
      <summary className="cursor-pointer font-semibold">
        SACCOs without agreed pricing
        {data && !isError && (
          <span
            className={`ml-2 rounded-full px-2 py-0.5 text-[11px] ${
              data.length ? 'bg-amber-50 text-amber-800' : 'bg-mint-50 text-mint-700'
            }`}
          >
            {data.length}
          </span>
        )}
      </summary>
      <p className="my-2 text-xs text-ink-muted">
        These active SACCOs are on a custom-quote tier and the fees marked “Not set” are not being billed. Set
        the agreed fee in Django admin, or select the SACCO to bill a negotiated amount as a one-off charge. A
        one-off charge does not remove the SACCO from this list. If the SACCO&apos;s billing was started above, its
        onboarding invoice is sent automatically once that fee is set, so do not also add a one-off charge for it.
      </p>
      <button
        type="button"
        disabled={isFetching}
        onClick={() => refetch()}
        className="rounded border px-3 py-1.5 text-xs disabled:opacity-50"
      >
        Refresh
      </button>
      {isError ? (
        <p role="alert" className="mt-2">
          Unable to load SACCOs without pricing.
        </p>
      ) : isLoading ? (
        <p className="mt-2">Loading SACCOs…</p>
      ) : data?.length === 0 ? (
        <p className="mt-2">Every active SACCO has its pricing set.</p>
      ) : (
        <div className="mt-2 max-h-80 overflow-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr>
                {['SACCO', 'Tier', 'Subscription fee', 'Onboarding fee', ''].map((h) => (
                  <th key={h} className="p-2">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data?.map((row) => (
                <tr className="border-t" key={row.sacco_id}>
                  <td className="p-2 font-medium">{row.sacco_name}</td>
                  <td className="p-2">{row.tier_name}</td>
                  {[row.missing_subscription_fee, row.missing_onboarding_fee].map((missing, i) => (
                    <td key={i} className={missing ? 'p-2 font-semibold text-amber-800' : 'p-2 text-ink-muted'}>
                      {missing ? 'Not set' : 'Set'}
                    </td>
                  ))}
                  <td className="p-2 text-right">
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => onSelect(row.sacco_id)}
                      className="underline disabled:opacity-50"
                    >
                      Select SACCO
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </details>
  )
}
