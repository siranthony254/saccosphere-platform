import { Text, TouchableOpacity, View } from 'react-native'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ON_MATURITY, myDeposits, type MyDeposit, type OnMaturity } from '@saccosphere/api-client'
import { Card, Line, Muted, ProduceShell, errorText, shortDate, useSlugMembership } from '../../../components/produce/ProduceShell'
import { useMoney } from '../../../lib/money'
import { useTheme } from '../../../theme/ThemeProvider'

const CHOICE: Record<OnMaturity, string> = {
  HOLD: 'Keep it as it is',
  ROLL_OVER: 'Start a new term',
  PAY_TO_FOSA: 'Pay it into my FOSA account',
}

/** F-33: the member's fixed deposits, and their own choice for the end of each term. */
export default function MyDepositsScreen() {
  const { membership, loading } = useSlugMembership()
  const sacco = membership?.sacco_id
  const query = useQuery({ queryKey: ['myDeposits', sacco], queryFn: () => myDeposits.list(sacco!), enabled: Boolean(sacco) })
  return (
    <ProduceShell
      title="My fixed deposits"
      subtitle={membership?.sacco_name}
      loading={loading || query.isLoading}
      error={!loading && !membership ? 'You are not an active member of this SACCO.' : query.isError ? errorText(query.error, 'Could not load your deposits.') : null}
      refreshing={query.isRefetching}
      onRefresh={() => { void query.refetch() }}
    >
      {query.data && query.data.deposits.length === 0 ? <Card><Muted>You have no fixed deposits.</Muted></Card> : null}
      {query.data?.deposits.map(d => <Deposit key={d.id} sacco={sacco!} deposit={d} />)}
    </ProduceShell>
  )
}

function Deposit({ sacco, deposit }: { sacco: string; deposit: MyDeposit }) {
  const { colors: c } = useTheme()
  const money = useMoney()
  const cache = useQueryClient()
  const choose = useMutation({
    mutationFn: (choice: OnMaturity) => myDeposits.setMaturity(sacco, deposit.id, choice),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['myDeposits', sacco] }),
  })
  return (
    <Card title={deposit.product}>
      <Line label="Balance" value={money(Number(deposit.balance))} strong />
      <Line label="Rate" value={`${deposit.rate}% a year`} />
      <Line label="Term ends" value={shortDate(deposit.locked_until)} />
      {deposit.rollovers > 0 ? <Line label="Renewed" value={`${deposit.rollovers} time${deposit.rollovers === 1 ? '' : 's'}`} /> : null}
      <Muted>When the term ends:</Muted>
      <View style={{ gap: 6 }}>
        {ON_MATURITY.filter(o => o !== 'PAY_TO_FOSA' || deposit.can_pay_to_fosa).map(o => {
          const on = deposit.on_maturity === o
          return (
            <TouchableOpacity key={o} accessibilityRole="radio" accessibilityState={{ checked: on }}
              disabled={choose.isPending || on} onPress={() => choose.mutate(o)}
              style={{ borderWidth: 1, borderColor: on ? c.success : c.border, borderRadius: 8, padding: 10 }}>
              <Text style={{ color: c.text, fontWeight: on ? '700' : '400' }}>{CHOICE[o]}</Text>
            </TouchableOpacity>
          )
        })}
      </View>
      <Muted>A new term uses the rate your SACCO offers on the day it starts, which may differ from today's.</Muted>
      {choose.isError ? <Text style={{ color: c.danger, fontSize: 13 }}>{errorText(choose.error, 'Your choice was not saved.')}</Text> : null}
    </Card>
  )
}
