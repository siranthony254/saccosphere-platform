import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { gateway, nairobiToday } from '@saccosphere/api-client'

/** Every SACCO's use of every billed service in a month. */
export function UsageMeter() {
  const [month, setMonth] = useState(nairobiToday().slice(0, 7))
  const meter = useQuery({ queryKey: ['platform-meter', month], queryFn: () => gateway.platformMeter(month), retry: false, enabled: !!month })
  return (
    <section className="mb-4 rounded-xl border p-4 text-sm space-y-2">
      <label className="font-bold">Use of billed services <input className="ml-3" type="month" value={month} onChange={e => setMonth(e.target.value)} /></label>
      {meter.error && <p>Usage unavailable for this month.</p>}
      {meter.data && (
        <>
          <p className="text-ink-muted">{meter.data.services.map(row => `${row.label}: ${row.uses} uses, KES ${row.cost}`).join(' · ') || 'No use recorded.'}</p>
          {meter.data.saccos.map(sacco => (
            <details key={sacco.sacco_id}>
              <summary>{sacco.sacco_name || 'Unnamed SACCO'}</summary>
              {sacco.services.map(row => <p key={row.service} className="pl-4">{row.label} · {row.uses} uses · KES {row.cost}</p>)}
            </details>
          ))}
        </>
      )}
    </section>
  )
}
