import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '@saccosphere/api-client'
import { WorkflowForm, field } from '../../components/ui/WorkflowForm'
import { currencyCode } from '@saccosphere/config'
import { LoadingBlock } from '@saccosphere/ui'

const ag = api.agriculture
type Buyer = { id: string; name: string }
export function DeliveryImport({ buyers }: { buyers: Buyer[] }) {
  const cache = useQueryClient()
  return (
    <WorkflowForm
      label="Import deliveries"
      submit={async (d) => {
        const result = await ag.importDeliveriesCsv(d.get('file') as File, field(d, 'buyer'))
        return (
          result.created +
          ' created · ' +
          result.skipped +
          ' skipped · ' +
          result.errors.length +
          ' errors. ' +
          result.errors
            .map((r: { row: number; detail: string }) => 'Row ' + r.row + ' – ' + r.detail)
            .join(' · ')
        )
      }}
      refresh={() => cache.invalidateQueries({ queryKey: ['agri-deliveries'] })}
    >
      <label>
        Buyer
        <select required name="buyer">
          <option value="">Select buyer</option>
          {buyers.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Deliveries CSV
        <input name="file" type="file" required accept=".csv" />
      </label>
      <p>
        Columns include member_number, date, produce_type, quantity, unit_price, grade and external_reference.
        Use a unique reference per delivery.
      </p>
    </WorkflowForm>
  )
}

export function Arrears({ buyers }: { buyers: Buyer[] }) {
  const events = useQuery({ queryKey: ['agri-arrears'], queryFn: () => ag.getBuyerArrears() })
  return (
    <div className="space-y-2 text-sm">
      <h3>Buyer arrears</h3>
      {events.isError
        ? 'Arrears unavailable.'
        : events.isLoading
          ? <LoadingBlock />
          : !events.data?.length
            ? 'No arrears.'
            : events.data.map((e) => (
                <div key={e.id}>
                  {buyers.find((b) => b.id === e.buyer)?.name ?? e.buyer} · {currencyCode()} {e.amount} · due{' '}
                  {e.expected_settlement_date} · {e.status} · run {e.payout_run}
                  {e.status === 'PENDING' && (
                    <WorkflowForm
                      label="Record settlement"
                      confirmText="Confirm receipt for this payout run?"
                      submit={() => ag.settleBuyerArrears(e.buyer, e.payout_run, e.id)}
                      refresh={() => events.refetch()}
                    />
                  )}
                </div>
              ))}
      {events.data?.length === 500 && <p>Server limit reached. Additional events may exist.</p>}
    </div>
  )
}

export function Seasonal({ dealers }: { dealers: (Buyer & { is_active: boolean; default_rail: string })[] }) {
  const [loan, setLoan] = useState('')
  const [rail, setRail] = useState<'BANK' | 'B2C'>('BANK')
  const pending = useQuery({ queryKey: ['agri-pending'], queryFn: () => api.saccoAdmin.getLoanApprovals() })
  const approved = useQuery({ queryKey: ['agri-approved'], queryFn: () => api.saccoAdmin.getApprovedLoans() })
  const watch = useQuery({ queryKey: ['harvest-watch'], queryFn: () => ag.getSeasonalWatchlist() })
  const terms = useQuery({
    queryKey: ['seasonal-terms', loan],
    enabled: !!loan,
    queryFn: async () => {
      try {
        return await ag.getSeasonalTerms(loan)
      } catch (e) {
        if ((e as { status?: number }).status === 404) return null
        throw e
      }
    },
  })
  return (
    <section className="space-y-3 text-sm">
      <h3>Seasonal balloon loans</h3>
      <select
        className="border p-2"
        aria-label="Loan awaiting approval"
        value={loan}
        onChange={(e) => setLoan(e.target.value)}
      >
        <option value="">
          {pending.isError ? 'Queue unavailable' : 'Select a seasonal loan awaiting approval'}
        </option>
        {pending.data?.results.map((l) => (
          <option key={l.loan_id} value={l.loan_id}>
            {l.member_name} · {l.loan_type_name} · {l.loan_id}
          </option>
        ))}
      </select>
      {terms.isError && <p role="alert">Terms unavailable</p>}
      {loan && terms.isSuccess && (
        <WorkflowForm
          key={loan + terms.dataUpdatedAt}
          label="Save seasonal terms"
          submit={(d) =>
            ag.setSeasonalTerms(loan, {
              harvest_date: field(d, 'date'),
              grace_period_days: Number(field(d, 'grace')),
              interest_handling: field(d, 'interest') === 'CAPITALIZED' ? 'CAPITALIZED' : 'PAID_AT_BALLOON',
            })
          }
          refresh={() => terms.refetch()}
        >
          <label>
            Harvest date
            <input type="date" name="date" required defaultValue={terms.data?.harvest_date} />
          </label>
          <label>
            Grace days
            <input
              type="number"
              name="grace"
              required
              min="0"
              max="32767"
              defaultValue={terms.data?.grace_period_days ?? 0}
            />
          </label>
          <label>
            Interest
            <select name="interest" defaultValue={terms.data?.interest_handling}>
              <option>PAID_AT_BALLOON</option>
              <option>CAPITALIZED</option>
            </select>
          </label>
        </WorkflowForm>
      )}
      <h3>Harvest watchlist</h3>
      {watch.isError
        ? 'Watchlist unavailable.'
        : watch.isSuccess && !watch.data.length
          ? 'No flagged loans.'
          : watch.data?.map((l) => (
              <p key={l.loan_id}>
                {l.loan_id} · due {l.balloon_due_date} · {currencyCode()} {l.outstanding_balance} outstanding · KES{' '}
                {l.trailing_delivery_value} delivered
              </p>
            ))}
      <h3>Agro-dealer disbursement</h3>
      {approved.isError || approved.data === null ? (
        <p>Approved loan records are unavailable. Dealer payouts cannot proceed.</p>
      ) : (
        <WorkflowForm
          label={rail === 'BANK' ? 'Record bank payment' : 'Initiate B2C payment'}
          disabled={!approved.data?.results.length}
          confirmText={
            rail === 'BANK'
              ? 'Confirm the bank transfer has already been made to this dealer.'
              : 'Initiate payment to the selected dealer?'
          }
          submit={async (d) => {
            const id = field(d, 'loan')
            const fresh = await api.saccoAdmin.getApprovedLoans()
            if (!fresh?.results.some((l) => l.id === id))
              throw new Error('The loan is no longer available for payment.')
            await ag.disburseToAgroDealer(id, {
              agro_dealer: field(d, 'dealer'),
              rail,
              reference: field(d, 'ref') || undefined,
            })
            return rail === 'BANK'
              ? 'Bank payment recorded.'
              : 'B2C initiation accepted. Check the payment status before retrying.'
          }}
          refresh={() => approved.refetch()}
        >
          <label>
            Approved loan
            <select name="loan" required>
              <option value="">Choose loan</option>
              {approved.data?.results.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.ref} · {l.member_name} · {currencyCode()} {l.amount_requested}
                </option>
              ))}
            </select>
          </label>
          <label>
            Dealer
            <select name="dealer" required>
              <option value="">Choose dealer</option>
              {dealers
                .filter((d) => d.is_active)
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} · {d.default_rail}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Payment method
            <select value={rail} onChange={(e) => setRail(e.target.value === 'BANK' ? 'BANK' : 'B2C')}>
              <option>BANK</option>
              <option>B2C</option>
            </select>
          </label>
          {rail === 'BANK' && (
            <label>
              Transfer reference
              <input name="ref" required />
            </label>
          )}
        </WorkflowForm>
      )}
    </section>
  )
}
