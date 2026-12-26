import { useRef, useState } from 'react'
import { Text, TextInput, TouchableOpacity } from 'react-native'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { generateIdempotencyKey, salary } from '@saccosphere/api-client'
import { Card, Line, Muted, ProduceShell, errorText, shortDate, useSlugMembership } from '../../../components/produce/ProduceShell'
import { useMoney } from '../../../lib/money'
import { useTheme } from '../../../theme/ThemeProvider'

/** F-30: the member's own overdraft. Drawing pays money into their FOSA account at once;
 *  it is a short loan taken back from their next salary. */
export default function MyOverdraftScreen() {
  const { colors: c } = useTheme()
  const money = useMoney()
  const cache = useQueryClient()
  const { membership, loading } = useSlugMembership()
  const sacco = membership?.sacco_id
  const query = useQuery({
    queryKey: ['myOverdraft', sacco],
    queryFn: () => salary.myOverdraft(sacco!),
    enabled: Boolean(sacco),
  })
  const [amount, setAmount] = useState('')
  const [done, setDone] = useState<string | null>(null)
  // One key per draw the member starts; a retry after a dropped connection reuses it.
  const key = useRef(generateIdempotencyKey())
  const draw = useMutation({
    mutationFn: () => salary.drawMyOverdraft(sacco!, amount, key.current),
    onSuccess: result => {
      key.current = generateIdempotencyKey()
      setDone(`${money(Number(result.amount))} was paid into your FOSA account.`)
      setAmount('')
      cache.invalidateQueries({ queryKey: ['myOverdraft', sacco] })
    },
  })
  const facility = query.data?.facility
  const active = facility?.status === 'ACTIVE'

  return (
    <ProduceShell
      title="My overdraft"
      subtitle={membership?.sacco_name}
      loading={loading || query.isLoading}
      error={!loading && !membership ? 'You are not an active member of this SACCO.' : query.isError ? errorText(query.error, 'Could not load your overdraft.') : null}
      refreshing={query.isRefetching}
      onRefresh={() => { void query.refetch() }}
    >
      {query.data && !facility ? <Card><Muted>You have no overdraft. Ask your SACCO if you would like one; it is repaid from your salary.</Muted></Card> : null}
      {facility && !active ? <Card><Muted>Your overdraft is waiting for approval by your SACCO.</Muted></Card> : null}
      {facility && active ? (
        <>
          <Card title="Your overdraft">
            <Line label="You can draw now" value={money(Number(facility.available))} strong />
            <Line label="Limit" value={money(Number(facility.limit))} />
            <Line label="You owe" value={money(Number(facility.owed))} />
            <Line label="Until" value={shortDate(facility.expires_on)} />
          </Card>
          <Card title="Draw into FOSA">
            <Muted>The money goes into your FOSA account at once. It is a loan: it is taken back from your next salary.</Muted>
            <TextInput
              value={amount}
              onChangeText={v => { setAmount(v); setDone(null); draw.reset() }}
              keyboardType="decimal-pad"
              placeholder="Amount"
              placeholderTextColor={c.textMuted}
              accessibilityLabel="Amount to draw"
              style={{ borderWidth: 1, borderColor: c.border, borderRadius: 8, padding: 10, color: c.text, fontSize: 15 }}
            />
            <TouchableOpacity
              accessibilityRole="button"
              disabled={!amount || draw.isPending}
              onPress={() => draw.mutate()}
              style={{ backgroundColor: c.success, borderRadius: 8, paddingVertical: 12, alignItems: 'center', opacity: !amount || draw.isPending ? 0.5 : 1 }}
            >
              <Text style={{ color: '#fff', fontWeight: '700' }}>{draw.isPending ? 'Paying in…' : 'Draw'}</Text>
            </TouchableOpacity>
            {draw.isError ? <Text style={{ color: c.danger, fontSize: 13 }}>{errorText(draw.error, 'The draw did not go through.')}</Text> : null}
            {done ? <Text style={{ color: c.success, fontSize: 13 }}>{done}</Text> : null}
          </Card>
          {facility.draws && facility.draws.length > 0 ? (
            <Card title="Draws">
              {facility.draws.map(d => <Line key={d.id} label={shortDate(d.created_at)} value={`${money(Number(d.amount))} · owe ${money(Number(d.outstanding))}`} />)}
            </Card>
          ) : null}
        </>
      ) : null}
    </ProduceShell>
  )
}
