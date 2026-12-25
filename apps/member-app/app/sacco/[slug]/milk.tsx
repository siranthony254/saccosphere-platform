import { useState } from 'react'
import { Text, TouchableOpacity, View } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { dairy, nairobiToday } from '@saccosphere/api-client'
import { Card, Line, Muted, ProduceShell, errorText, shortDate, useSlugMembership } from '../../../components/produce/ProduceShell'
import { useMoney } from '../../../lib/money'
import { useTheme } from '../../../theme/ThemeProvider'

function shiftMonth(month: string, by: number) {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + by, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

function monthLabel(month: string) {
  const [y, m] = month.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-KE', { month: 'long', year: 'numeric', timeZone: 'UTC' })
}

/** The member's own milk: litres taken in, their value, the price in force and supplies owed. */
export default function MyMilkScreen() {
  const { colors: c } = useTheme()
  const money = useMoney()
  const { membership, loading } = useSlugMembership()
  const [month, setMonth] = useState<string | undefined>(undefined)
  const sacco = membership?.sacco_id
  const query = useQuery({
    queryKey: ['myMilk', sacco, month ?? 'current'],
    queryFn: () => dairy.mine(sacco!, month),
    enabled: Boolean(sacco),
  })
  const data = query.data
  const shown = data?.month ?? month
  const isCurrent = !month

  return (
    <ProduceShell
      title="My milk"
      subtitle={membership?.sacco_name}
      loading={loading || query.isLoading}
      error={!loading && !membership ? 'You are not an active member of this SACCO.' : query.isError ? errorText(query.error, 'Could not load your milk records.') : null}
      refreshing={query.isRefetching}
      onRefresh={() => { void query.refetch() }}
    >
      {data && shown ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <MonthButton label="‹ Earlier" onPress={() => setMonth(shiftMonth(shown, -1))} />
            <Text style={{ color: c.text, fontSize: 15, fontWeight: '700' }}>{monthLabel(shown)}</Text>
            <MonthButton label="Later ›" disabled={isCurrent} onPress={() => {
              const next = shiftMonth(shown, 1)
              setMonth(next >= nairobiToday().slice(0, 7) ? undefined : next)
            }} />
          </View>

          <Card title="This month">
            <Line label="Milk taken in" value={`${data.totals.accepted} L`} strong />
            {Number(data.totals.rejected) > 0 ? <Line label="Milk turned away" value={`${data.totals.rejected} L`} /> : null}
            <Line label="Value of milk" value={money(Number(data.totals.value))} strong />
            {Number(data.totals.fees) > 0 ? <Line label="Collection fees" value={money(Number(data.totals.fees))} /> : null}
          </Card>

          <Card title="Price now">
            {data.price
              ? <>
                  <Line label="Per litre" value={money(Number(data.price.price_per_litre))} strong />
                  {Number(data.price.fee_per_litre) > 0 ? <Line label="Collection fee per litre" value={money(Number(data.price.fee_per_litre))} /> : null}
                  <Line label="Since" value={shortDate(data.price.effective_from)} />
                </>
              : <Muted>Your SACCO has not set a milk price yet.</Muted>}
          </Card>

          <Card title="Farm supplies on credit">
            <Line label="You owe" value={money(Number(data.supplies_owed))} strong />
            {data.credits.filter(cr => Number(cr.outstanding) > 0).map(cr => (
              <Line key={cr.id} label={`${cr.item} · ${shortDate(cr.date)}`} value={money(Number(cr.outstanding))} />
            ))}
            {Number(data.supplies_owed) > 0 ? <Muted>This is taken from your milk pay.</Muted> : null}
          </Card>

          <Card title="Deliveries">
            {data.records.length === 0 ? <Muted>No milk recorded this month.</Muted> : data.records.map(r => (
              <View key={r.id} style={{ paddingVertical: 6, borderBottomWidth: 0.5, borderBottomColor: c.border }}>
                <Line label={`${shortDate(r.date)} · ${r.session.toLowerCase()} · ${r.centre.name}`} value={`${r.accepted_litres} L`} />
                {Number(r.rejected_litres) > 0
                  ? <Muted>{r.rejected_litres} L turned away{r.rejection_reason ? `: ${r.rejection_reason}` : ''}</Muted> : null}
                <Muted>{money(Number(r.value))}{r.paid ? ' · paid' : ''}</Muted>
              </View>
            ))}
          </Card>
        </>
      ) : null}
    </ProduceShell>
  )
}

function MonthButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  const { colors: c } = useTheme()
  return (
    <TouchableOpacity onPress={onPress} disabled={disabled} accessibilityRole="button"
      style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: c.border, opacity: disabled ? 0.4 : 1 }}>
      <Text style={{ color: c.text, fontSize: 12, fontWeight: '600' }}>{label}</Text>
    </TouchableOpacity>
  )
}
