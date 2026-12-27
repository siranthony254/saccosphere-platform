import { useRef, useState } from 'react'
import { Text, TextInput, TouchableOpacity, View } from 'react-native'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, generateIdempotencyKey, salary } from '@saccosphere/api-client'
import { Card, Line, Muted, ProduceShell, errorText, shortDate, useSlugMembership } from '../../../components/produce/ProduceShell'
import { useMoney } from '../../../lib/money'
import { useTheme } from '../../../theme/ThemeProvider'

/** F-29: the member asks for a salary advance themselves. It is a short loan paid into
 *  their FOSA account and taken back from their next salary. The limit is checked when
 *  they apply and again before staff approve it. */
export default function MyAdvanceScreen() {
  const { colors: c } = useTheme()
  const money = useMoney()
  const cache = useQueryClient()
  const { membership, loading } = useSlugMembership()
  const sacco = membership?.sacco_id
  const query = useQuery({
    queryKey: ['myAdvance', sacco],
    queryFn: () => salary.myAdvance(sacco!),
    enabled: Boolean(sacco),
  })
  // One key per request the member starts; a retry after a dropped connection reuses it.
  const key = useRef(generateIdempotencyKey())
  const apply = useMutation({
    retry: false,
    mutationFn: (input: Parameters<typeof api.loans.apply>[0]) => api.loans.apply(input, key.current),
  })
  const [productId, setProductId] = useState<string | null>(null)
  const [amount, setAmount] = useState('')
  const [purpose, setPurpose] = useState('')
  const [done, setDone] = useState(false)

  const data = query.data
  const products = data?.products ?? []
  const product = products.find(p => p.id === productId) ?? (products.length === 1 ? products[0] : undefined)
  const available = Number(data?.available ?? 0)
  const asked = Number(amount)
  const tooMuch = asked > available
  const ready = Boolean(product && membership && asked > 0 && !tooMuch && purpose.trim().length >= 10)

  const submit = () => {
    if (!product || !membership) return
    apply.mutate({
      membership_id: membership.id,
      loan_product_key: product.id,
      amount_requested: asked,
      period_months: Math.max(1, product.max_term_months),
      purpose: purpose.trim(),
    }, {
      onSuccess: () => {
        key.current = generateIdempotencyKey()
        setDone(true)
        setAmount('')
        setPurpose('')
        cache.invalidateQueries({ queryKey: ['myAdvance', sacco] })
        cache.invalidateQueries({ queryKey: ['loans'] })
      },
    })
  }

  const input = { borderWidth: 1, borderColor: c.border, borderRadius: 8, padding: 10, color: c.text, fontSize: 15 }

  return (
    <ProduceShell
      title="Salary advance"
      subtitle={membership?.sacco_name}
      loading={loading || query.isLoading}
      error={!loading && !membership ? 'You are not an active member here.' : query.isError ? errorText(query.error, 'Could not load your salary advance.') : null}
      refreshing={query.isRefetching}
      onRefresh={() => { void query.refetch() }}
    >
      {data && !data.eligible ? <Card><Muted>{data.reason || 'You cannot take a salary advance now.'}</Muted></Card> : null}
      {data && data.eligible ? (
        <Card title="What you can take">
          <Line label="You can take now" value={money(available)} strong />
          <Line label={`Limit (${Number(data.limit_percent)}% of your average salary)`} value={money(Number(data.limit))} />
          <Line label="Average of your last salaries" value={money(Number(data.average_salary))} />
          <Line label="Already owed in advances" value={money(Number(data.already_owed))} />
        </Card>
      ) : null}
      {data && data.eligible && products.length === 0 ? (
        <Card><Muted>Your SACCO has not set up a salary advance product yet. Ask at the office.</Muted></Card>
      ) : null}
      {data && data.eligible && products.length > 0 ? (
        <Card title="Ask for an advance">
          <Muted>It is paid into your FOSA account once approved, and taken back from your next salary.</Muted>
          {products.length > 1 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {products.map(p => (
                <TouchableOpacity
                  key={p.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: product?.id === p.id }}
                  onPress={() => setProductId(p.id)}
                  style={{ borderWidth: 1, borderColor: product?.id === p.id ? c.success : c.border, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 }}
                >
                  <Text style={{ color: c.text, fontSize: 13, fontWeight: '600' }}>{p.name}</Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}
          {product ? <Muted>{`${product.name}: interest ${Number(product.interest_rate)}%, repaid in ${product.max_term_months} month${product.max_term_months === 1 ? '' : 's'}.`}</Muted> : null}
          <TextInput
            value={amount}
            onChangeText={v => { setAmount(v); setDone(false); apply.reset() }}
            keyboardType="decimal-pad"
            placeholder="Amount"
            placeholderTextColor={c.textMuted}
            accessibilityLabel="Amount of the advance"
            style={input}
          />
          {tooMuch ? <Text style={{ color: c.danger, fontSize: 13 }}>{`You can take up to ${money(available)} now.`}</Text> : null}
          <TextInput
            value={purpose}
            onChangeText={v => { setPurpose(v); setDone(false) }}
            placeholder="What is it for? (at least 10 letters)"
            placeholderTextColor={c.textMuted}
            accessibilityLabel="What the advance is for"
            style={input}
          />
          <TouchableOpacity
            accessibilityRole="button"
            disabled={!ready || apply.isPending}
            onPress={submit}
            style={{ backgroundColor: c.success, borderRadius: 8, paddingVertical: 12, alignItems: 'center', opacity: !ready || apply.isPending ? 0.5 : 1 }}
          >
            <Text style={{ color: '#fff', fontWeight: '700' }}>{apply.isPending ? 'Sending…' : 'Ask for this advance'}</Text>
          </TouchableOpacity>
          {apply.isError ? <Text style={{ color: c.danger, fontSize: 13 }}>{errorText(apply.error, 'Your request did not go through.')}</Text> : null}
          {done ? <Text style={{ color: c.success, fontSize: 13 }}>Sent. Staff will look at it and you will be told when it is decided.</Text> : null}
        </Card>
      ) : null}
      {data && data.open.length > 0 ? (
        <Card title="Your advances">
          {data.open.map(row => (
            <Line
              key={row.loan_id}
              label={`${shortDate(row.applied_on)} · ${row.status_label}`}
              value={`${money(Number(row.amount))}${Number(row.outstanding) > 0 ? ` · owe ${money(Number(row.outstanding))}` : ''}`}
            />
          ))}
        </Card>
      ) : null}
    </ProduceShell>
  )
}
