import { useQuery } from '@tanstack/react-query'
import { fees } from '@saccosphere/api-client'
import { Card, Line, Muted, ProduceShell, errorText, shortDate, useSlugMembership } from '../../../components/produce/ProduceShell'

/** F-32: the fees this SACCO charges, and any approved change still to start. */
export default function FeesScreen() {
  const { membership, loading } = useSlugMembership()
  const sacco = membership?.sacco_id
  const query = useQuery({ queryKey: ['publishedFees', sacco], queryFn: () => fees.published(sacco!), enabled: Boolean(sacco) })
  return (
    <ProduceShell
      title="Fees and charges"
      subtitle={membership?.sacco_name}
      loading={loading || query.isLoading}
      error={!loading && !membership ? 'You are not an active member of this SACCO.' : query.isError ? errorText(query.error, 'Could not load the fees.') : null}
      refreshing={query.isRefetching}
      onRefresh={() => { void query.refetch() }}
    >
      {query.data?.fees.map(f => (
        <Card key={f.charge} title={f.label}>
          <Muted>{f.explanation}</Muted>
          <Line label="Now" value={f.now} strong />
          {f.coming.map(c => <Line key={c.from} label={`From ${shortDate(c.from)}`} value={c.description} />)}
        </Card>
      ))}
    </ProduceShell>
  )
}
