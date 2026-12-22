import { useQuery } from '@tanstack/react-query'
import { bankQueue } from '@saccosphere/api-client'

export function BankQueue(){
  const queue=useQuery({queryKey:['bank-payouts'],queryFn:bankQueue,retry:false,staleTime:0})
  if((queue.error as {status?:number}|null)?.status===404) return null
  return <details className="mb-4 p-4 text-sm bg-white rounded-lg border">
    <summary>Bank payouts · read only</summary>
    {queue.isLoading && <p>Checking the payout list…</p>}
    {queue.error && <p role="alert">Could not verify the bank payout list.</p>}
    {queue.data?.length===0 && <p>No pending bank payouts.</p>}
    {queue.data?.map(row=><div key={row.loan_id} className="border-t py-3">
      <strong>{row.member_name} · KES {row.amount}</strong>
      <p>{row.loan_type_name} · {row.term_months} months · {row.loan_id}</p>
    </div>)}
  </details>
}
