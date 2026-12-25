import { View } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { coffee } from '@saccosphere/api-client'
import { Card, Line, Muted, ProduceShell, errorText, shortDate, useSlugMembership } from '../../../components/produce/ProduceShell'
import { useMoney } from '../../../lib/money'
import { useTheme } from '../../../theme/ThemeProvider'

const gradeName = (grade: string) => grade.charAt(0) + grade.slice(1).toLowerCase()

/** The member's own coffee: cherry weighed each season and every pay round they received. */
export default function MyCoffeeScreen() {
  const { colors: c } = useTheme()
  const money = useMoney()
  const { membership, loading } = useSlugMembership()
  const sacco = membership?.sacco_id
  const query = useQuery({
    queryKey: ['myCoffee', sacco],
    queryFn: () => coffee.mine(sacco!),
    enabled: Boolean(sacco),
  })
  const seasons = query.data?.seasons ?? []

  return (
    <ProduceShell
      title="My coffee"
      subtitle={membership?.sacco_name}
      loading={loading || query.isLoading}
      error={!loading && !membership ? 'You are not an active member of this SACCO.' : query.isError ? errorText(query.error, 'Could not load your coffee records.') : null}
      refreshing={query.isRefetching}
      onRefresh={() => { void query.refetch() }}
    >
      {query.data && seasons.length === 0 ? <Card><Muted>No coffee recorded for you yet.</Muted></Card> : null}
      {seasons.map(season => {
        const paid = season.payments.reduce((sum, p) => sum + Math.round(Number(p.amount) * 100), 0) / 100
        return (
          <Card key={season.id} title={`${season.name} · ${season.status === 'OPEN' ? 'open' : 'closed'}`}>
            {Object.entries(season.kg_by_grade).map(([grade, kg]) => (
              <Line key={grade} label={`${gradeName(grade)} weighed`} value={`${kg} kg`} />
            ))}
            <Line label="Paid to you so far" value={money(paid)} strong />
            {season.payments.length ? season.payments.map(p => (
              <Line key={`${p.grade}-${p.round}`}
                label={`${gradeName(p.grade)} round ${p.round}${p.is_final ? ' (final)' : ''} · ${money(Number(p.rate_per_kg))}/kg · ${shortDate(p.paid_on)}`}
                value={money(Number(p.amount))} />
            )) : <Muted>No pay rounds yet. Coffee is paid after the season&apos;s coffee is sold.</Muted>}
            {season.weighings.length ? (
              <View style={{ marginTop: 6, gap: 4 }}>
                <Muted>Weighings</Muted>
                {season.weighings.map((w, i) => (
                  <View key={i} style={{ paddingVertical: 4, borderBottomWidth: 0.5, borderBottomColor: c.border }}>
                    <Line label={`${shortDate(w.date)} · ${w.factory} · ${gradeName(w.grade)}`} value={`${w.kg} kg`} />
                  </View>
                ))}
              </View>
            ) : null}
          </Card>
        )
      })}
    </ProduceShell>
  )
}
