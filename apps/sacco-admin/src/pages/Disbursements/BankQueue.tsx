import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { bankQueue, recordBankPayout, nairobiToday, type PayoutRow } from '@saccosphere/api-client'
import { usePermission } from '../../hooks/useCapabilities'
import { currencyCode } from '@saccosphere/config'

function RecordPayout({ row }: { row: PayoutRow }) {
  const cache = useQueryClient()
  const [reference, setReference] = useState('')
  const [paidOn, setPaidOn] = useState(nairobiToday())
  const [proof, setProof] = useState<File | null>(null)
  const save = useMutation({
    mutationFn: () => recordBankPayout(row.loan.id, { bank_reference: reference, paid_on: paidOn, proof }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['bank-payouts'] }),
  })
  if (save.data) {
    return <p role="status" className="text-emerald-800">
      {save.data.error_code === 'APPROVAL_REQUIRED'
        ? 'Saved. A second person must approve this payout before the loan is marked paid.'
        : 'Payout recorded. The loan is now marked paid.'}
    </p>
  }
  return <form className="flex flex-wrap items-end gap-2 mt-2" onSubmit={e => {
    e.preventDefault()
    if (confirm(`Record ${currencyCode()} ${row.loan.amount} paid to ${row.member.name} by bank? Check the bank reference first.`)) save.mutate()
  }}>
    <label className="grid">Bank reference
      <input className="border rounded p-2" required maxLength={100} value={reference} onChange={e => setReference(e.target.value)} />
    </label>
    <label className="grid">Paid on
      <input className="border rounded p-2" type="date" required max={nairobiToday()} value={paidOn} onChange={e => setPaidOn(e.target.value)} />
    </label>
    <label className="grid">Proof (optional)
      <input type="file" accept=".pdf,image/*" onChange={e => setProof(e.target.files?.[0] ?? null)} />
    </label>
    <button className="rounded p-2 bg-emerald-800 text-white disabled:opacity-50" disabled={save.isPending || !reference.trim()}>
      {save.isPending ? 'Saving…' : 'Record bank payment'}
    </button>
    {save.error && <p role="alert" className="w-full text-red-700">{save.error.message}</p>}
  </form>
}

export function BankQueue() {
  const canPay = usePermission('LOAN_DISBURSEMENT_TRIGGER')
  const queue = useQuery({ queryKey: ['bank-payouts'], queryFn: bankQueue, retry: false, staleTime: 0 })
  if ((queue.error as { status?: number } | null)?.status === 404) return null
  return <details className="mb-4 p-4 text-sm bg-white rounded-lg border">
    <summary className="cursor-pointer font-medium">Loans to pay by bank {queue.data ? `(${queue.data.length})` : ''}</summary>
    {queue.isLoading && <p>Checking the payout list…</p>}
    {queue.error && <p role="alert">Could not load the bank payout list.</p>}
    {queue.data?.length === 0 && <p>No approved loans waiting for payment.</p>}
    {queue.data?.map(row => <div key={row.loan.id} className="border-t py-3">
      <strong>{row.member.name}{row.member.member_number ? ` · ${row.member.member_number}` : ''} · {currencyCode()} {row.loan.amount}</strong>
      <p>{row.product?.name ?? 'Loan'} · {row.loan.term_months} months</p>
      {row.bank_payout
        ? <p className="text-amber-700">Bank payment {row.bank_payout.bank_reference} on {row.bank_payout.paid_on} is waiting for a second person to approve.</p>
        : canPay && <RecordPayout row={row} />}
    </div>)}
  </details>
}
