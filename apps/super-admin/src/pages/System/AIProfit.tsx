import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { gateway, nairobiToday, type AIProfit as Report } from '@saccosphere/api-client'
import { RedWarning, LoadingBlock } from '@saccosphere/ui'

const FLAGS: Record<Report['results'][number]['flag'], [string, string]> = {
  LOSS: ['Losing money', 'bg-red-50 text-red-700'],
  NO_PRICE: ['No price set', 'bg-red-50 text-red-700'],
  LOW_MARGIN: ['Below target', 'bg-amber-50 text-amber-700'],
  FREE_ALLOWANCE: ['Free members only', 'bg-gray-100 text-gray-700'],
  OK: ['On target', 'bg-mint-50 text-mint-700'],
}
const kes = (value: string | null) => value === null ? 'not set'
  : 'KES ' + Number(value).toLocaleString('en-KE', { minimumFractionDigits: 2 })

/** F-40: what each SACCO pays for the AI add-on against what its AI cost us. */
export function AIProfit() {
  const [month, setMonth] = useState(nairobiToday().slice(0, 7))
  const report = useQuery({ queryKey: ['ai-profit', month], queryFn: () => gateway.profit(month), retry: false, enabled: !!month })
  const data = report.data
  return <section className="mb-4 grid gap-3 rounded-xl border p-4 text-sm">
    <label className="font-bold">AI profit by SACCO
      <input className="ml-3" type="month" value={month} onChange={e => setMonth(e.target.value)} /></label>
    <p className="text-gray-600">Each SACCO with the AI add-on pays one monthly price for its size. Its cost is every AI question
      its members and staff asked. Change plan prices, limits and AI costs on <Link className="underline" to="/prices">Prices</Link>.</p>
    {report.isLoading && <LoadingBlock />}
    {report.error && <p role="alert" className="text-red-700">AI profit is unavailable for this month.</p>}
    {data && <>
      <RedWarning>{data.warning}</RedWarning>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <p><span className="block text-gray-500">Paid by SACCOs</span>{kes(data.totals.revenue)}</p>
        <p><span className="block text-gray-500">AI cost</span>{kes(data.totals.cost)}</p>
        <p><span className="block text-gray-500">Profit</span>{kes(data.totals.profit)}
          {data.totals.margin_percent !== null && <> ({data.totals.margin_percent}%)</>}</p>
        <p><span className="block text-gray-500">Free member questions</span>{kes(data.totals.free_allowance_cost)}</p>
      </div>
      <p className="text-gray-600">Target profit: {data.target_margin_percent}% of the price, before hosting and maintenance.
        Super admin questions cost {kes(data.totals.platform_cost)} this month.</p>
      {data.results.length === 0 ? <p>No AI use this month.</p> :
        <table className="w-full text-left">
          <thead><tr className="text-gray-500">
            <th className="py-1">SACCO</th><th>Plan</th><th>Members</th><th>Price</th><th>Members' AI</th><th>Staff AI</th>
            <th>Profit</th><th>Status</th></tr></thead>
          <tbody>{data.results.map(row => <tr key={row.sacco_id} className="border-t">
            <td className="py-1">{row.sacco_name}</td>
            <td>{row.tier ?? '—'}</td>
            <td>{row.members.toLocaleString('en-KE')}</td>
            <td>{row.has_add_on ? kes(row.fee) : 'no add-on'}{row.has_add_on && !row.fee_billed && row.fee && ' (not billed yet)'}</td>
            <td>{kes(row.member_cost)}</td>
            <td>{kes(row.staff_cost)}</td>
            <td>{row.profit === null ? '—' : <>{kes(row.profit)}{row.margin_percent !== null && ` (${row.margin_percent}%)`}</>}</td>
            <td><span className={'rounded-full px-2 py-0.5 ' + FLAGS[row.flag][1]}>{FLAGS[row.flag][0]}</span></td>
          </tr>)}</tbody>
        </table>}
    </>}
  </section>
}
