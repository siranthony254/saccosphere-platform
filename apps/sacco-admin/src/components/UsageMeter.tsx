import { useQuery } from '@tanstack/react-query'
import { gateway } from '@saccosphere/api-client'
import { LoadingBlock } from '@saccosphere/ui'

/** Every billed service this SACCO used in a month: AI, SMS, payments and the rest. */
export function UsageMeter({ month }: { month: string }) {
  const meter = useQuery({ queryKey: ['usage-meter', month], queryFn: () => gateway.meter(month), enabled: !!month, retry: false })
  return (
    <div className="bg-white rounded-lg p-4 space-y-2">
      <h2 className="font-semibold">All billed services</h2>
      <p className="text-xs text-ink-muted">Uses this month across every service. Your invoice is still worked out on the Billing page.</p>
      {meter.isLoading && <LoadingBlock />}
      {meter.error && <p role="alert">{meter.error.message}</p>}
      {meter.data && (
        <>
          {meter.data.services.length === 0 && <p>No use recorded this month.</p>}
          {meter.data.services.map(row => (
            <p key={row.service}>{row.label} · {row.uses} uses · KES {row.cost}</p>
          ))}
          <strong>Total KES {meter.data.total}</strong>
        </>
      )}
    </div>
  )
}
