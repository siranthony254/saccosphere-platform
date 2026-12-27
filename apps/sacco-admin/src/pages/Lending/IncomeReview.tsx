import { useState } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { api } from '@saccosphere/api-client'
import { field } from '../../components/ui/WorkflowForm'
import { currencyCode } from '@saccosphere/config'
import { LoadingBlock } from '@saccosphere/ui'

const lending = api.lending
type Verification = Awaited<ReturnType<typeof lending.getIncomeVerifications>>[number]

export function IncomeReview() {
  const [id, select] = useState('')
  const queue = useQuery({
    queryKey: ['income-verifications'],
    queryFn: () => lending.getIncomeVerifications(),
  })
  const current = queue.data?.find((v) => v.id === id)
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <section className="space-y-2 rounded border bg-white p-4 text-sm">
        <h3 className="font-semibold">Pending income reviews</h3>
        <button className="underline" onClick={() => queue.refetch()}>
          Refresh queue
        </button>
        {queue.isError ? (
          <p role="alert">Review queue unavailable.</p>
        ) : queue.isLoading ? (
          <LoadingBlock />
        ) : !queue.data?.length ? (
          'No pending submissions.'
        ) : (
          queue.data.map((v) => (
            <button
              key={v.id}
              aria-pressed={id === v.id}
              onClick={() => select(v.id)}
              className="block w-full rounded border p-2 text-left text-xs aria-pressed:bg-violet-50"
            >
              Membership {v.membership} · {v.months.length} months · {v.evidence.length} files
            </button>
          ))
        )}
        {queue.data?.length === 200 && <p>Only the first 200 pending submissions are available.</p>}
      </section>
      {current && !queue.isError && (
        <Review key={current.id} item={current} refresh={() => queue.refetch()} />
      )}
    </div>
  )
}

function Review({ item, refresh }: { item: Verification; refresh: () => Promise<unknown> }) {
  const [notes, setNotes] = useState('')
  const review = useMutation({
    mutationFn: async (form: FormData | null) => {
      if (!form) return lending.rejectIncomeVerification(item.id, notes)
      const months = item.months.map((row) => ({ month: row.month, net_income: field(form, row.month) }))
      return lending.approveIncomeVerification(item.id, {
        notes,
        months,
        verified_obligations: field(form, 'obligations'),
      })
    },
    onSuccess: async () => {
      await refresh()
    },
  })
  return (
    <form
      className="space-y-3 rounded border bg-white p-4 text-sm md:col-span-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (
          !review.isPending &&
          item.evidence.length &&
          window.confirm('Approve the reviewed figures for this membership?')
        )
          review.mutate(new FormData(e.currentTarget))
      }}
    >
      <h3 className="font-semibold">Review membership {item.membership}</h3>
      <p>Check each amount against the evidence. Only an independent reviewer can sign off.</p>
      {item.evidence.length ? (
        item.evidence.map((doc) => (
          <a className="block underline" key={doc.id} href={doc.file} target="_blank" rel="noreferrer">
            {doc.kind} · {doc.period_start} – {doc.period_end}
          </a>
        ))
      ) : (
        <p>Waiting for supporting evidence.</p>
      )}
      <fieldset
        disabled={review.isPending || review.isSuccess}
        className="grid gap-3 [&_input]:border [&_input]:p-2"
      >
        {item.months.map((row) => (
          <label key={row.month}>
            {row.month.slice(0, 7)} · declared {currencyCode()} {row.net_income} · reviewed KES{' '}
            <input
              type="number"
              name={row.month}
              min="0"
              step="0.01"
              defaultValue={row.net_income}
              required
            />
          </label>
        ))}
        <label>
          Monthly obligations ({currencyCode()}){' '}
          <input
            type="number"
            name="obligations"
            min="0"
            step="0.01"
            defaultValue={item.declared_monthly_obligations}
            required
          />
        </label>
        <textarea
          className="rounded border p-2"
          placeholder="Review notes (required for rejection)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        <button
          className="rounded bg-violet-600 p-2 text-white disabled:opacity-50"
          disabled={!item.evidence.length || !item.months.length || item.status !== 'PENDING'}
        >
          Approve figures
        </button>
        <button
          type="button"
          className="text-red-700 disabled:opacity-50"
          disabled={!notes.trim() || item.status !== 'PENDING'}
          onClick={() => review.mutate(null)}
        >
          Reject with notes
        </button>
      </fieldset>
      {review.isError && <p role="alert">{review.error.message}</p>}
    </form>
  )
}
