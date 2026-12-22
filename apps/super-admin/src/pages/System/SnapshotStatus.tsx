import { useQuery } from '@tanstack/react-query'
import { snapshotStatus } from '@saccosphere/api-client'

export function SnapshotStatus() {
  const query = useQuery({queryKey:['snapshot-status'], queryFn:snapshotStatus, retry:false})
  if (query.isLoading) return <p>Checking snapshot status…</p>
  if (query.error) return <button className="mb-4 text-sm" onClick={()=>void query.refetch()}>Snapshot status unavailable · Retry</button>
  return <section className="mb-5 bg-white border rounded-xl p-4 overflow-auto">
    <h2 className="font-semibold mb-3">Daily snapshots</h2>
    <table className="text-left w-full text-sm">
      <thead><tr><th>SACCO</th><th>Last business date</th><th>Days kept</th><th>Status</th></tr></thead>
      <tbody>{query.data?.map(row=><tr className="border-t" key={row.sacco_id}>
        <td className="py-2">{row.sacco_name}</td><td>{row.last_business_date ?? '—'}</td><td>{row.days_kept}</td>
        <td className={row.status==='OK'?'text-emerald-700':row.status==='LATE'?'text-amber-700':'text-red-700'}>{row.status}</td>
      </tr>)}</tbody>
    </table>
    {!query.data?.length && <p>No history reported yet.</p>}
  </section>
}
