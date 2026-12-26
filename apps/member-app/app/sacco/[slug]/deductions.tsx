import { useQuery } from '@tanstack/react-query'
import { salary } from '@saccosphere/api-client'
import { Card, Line, Muted, ProduceShell, errorText, shortDate, useSlugMembership } from '../../../components/produce/ProduceShell'
import { useMoney } from '../../../lib/money'

/** F-33: what the member agreed to have taken from each salary, and what was taken. */
export default function MyDeductionsScreen() {
  const money = useMoney()
  const { membership, loading } = useSlugMembership()
  const sacco = membership?.sacco_id
  const query = useQuery({ queryKey: ['mySweep', sacco], queryFn: () => salary.mySweep(sacco!), enabled: Boolean(sacco) })
  const data = query.data
  return (
    <ProduceShell
      title="Salary deductions"
      subtitle={membership?.sacco_name}
      loading={loading || query.isLoading}
      error={!loading && !membership ? 'You are not an active member of this SACCO.' : query.isError ? errorText(query.error, 'Could not load your deductions.') : null}
      refreshing={query.isRefetching}
      onRefresh={() => { void query.refetch() }}
    >
      {data ? (
        <Card title="From each salary">
          <Muted>{`When your salary is paid into FOSA, loan instalments due and the amounts below are taken from it. You always keep at least ${data.keep_percent}% of each salary.`}</Muted>
          {data.instructions.length === 0 ? <Muted>You have no standing deductions.</Muted> : null}
          {data.instructions.map(i => <Line key={i.id} label={i.destination_label} value={`${money(Number(i.amount))} since ${shortDate(i.since)}`} />)}
          <Muted>To change a standing deduction, sign a new form at your SACCO.</Muted>
        </Card>
      ) : null}
      {data && data.recent.length > 0 ? (
        <Card title="Recent salaries">
          {data.recent.map((r, n) => (
            <Line key={n} label={`${r.period} · ${r.kind_label}`}
              value={r.status === 'TAKEN' ? money(Number(r.amount)) : `not taken${r.note ? `: ${r.note}` : ''}`} />
          ))}
        </Card>
      ) : null}
    </ProduceShell>
  )
}
