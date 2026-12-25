import { useState } from 'react'
import { ActivityIndicator, Button, ScrollView, Text, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router, useLocalSearchParams } from 'expo-router'
import * as ImagePicker from 'expo-image-picker'
import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from '@saccosphere/api-client'
import { useMembershipBySacco } from '../../hooks/useMembership'
import { useTheme } from '../../theme/ThemeProvider'
import { currencyCode } from '@saccosphere/config'

const kinds = [
  'BANK_STATEMENT',
  'MOBILE_MONEY_STATEMENT',
  'INVOICES',
  'PLATFORM_PAYOUT_REPORT',
  'OTHER',
] as const
const empty = { month: '', net_income: '' }
const amount = /^\d{1,16}(?:\.\d{1,2})?$/

export default function IncomeVerification() {
  const { colors: c } = useTheme()
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const member = useMembershipBySacco(slug ?? '')
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.surface }}>
      <ScrollView contentContainerStyle={{ padding: 18, gap: 14 }} keyboardShouldPersistTaps="handled">
        <Button title="Back" onPress={() => router.back()} />
        <Text style={{ fontSize: 22, fontWeight: '700', color: c.text }}>Verify income</Text>
        {member.isLoading ? (
          <ActivityIndicator />
        ) : member.isError || member.data?.status !== 'active' ? (
          <Text style={{ color: c.text }}>
            An active membership is required. Return to Services and select your SACCO.
          </Text>
        ) : (
          <>
            <Text style={{ color: c.text }}>{member.data.sacco_name}</Text>
            <Submission key={member.data.id} membershipId={member.data.id} saccoId={member.data.sacco_id} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

function Submission({ membershipId, saccoId }: { membershipId: string; saccoId: string }) {
  const { colors: c } = useTheme()
  const [rows, setRows] = useState([empty])
  const [obligations, setObligations] = useState('')
  const [kind, setKind] = useState<(typeof kinds)[number]>(kinds[0])
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const history = useQuery({
    queryKey: ['my-income', saccoId, membershipId],
    queryFn: () => api.lending.getMyIncomeVerifications(saccoId, membershipId),
    retry: false,
  })
  const pending = history.data?.find((item) => item.status === 'PENDING')
  const save = useMutation({
    mutationFn: async () => {
      if (!pending) {
        if (!amount.test(obligations) || rows.some((r) => !amount.test(r.net_income)))
          throw new Error(`Enter non-negative ${currencyCode()} amounts with up to two decimal places.`)
        if (
          rows.some((r) => !/^\d{4}-(0[1-9]|1[0-2])$/.test(r.month)) ||
          new Set(rows.map((r) => r.month)).size !== rows.length
        )
          throw new Error('Use a different YYYY-MM for each month.')
        await api.lending.submitIncomeVerification(saccoId, membershipId, {
          months: rows.map((r) => ({ ...r, month: r.month + '-01' })),
          declared_monthly_obligations: obligations,
        })
        setRows([empty])
        setObligations('')
        return 'Submitted. Attach your evidence below.'
      }
      const validDate = (d: string) =>
        /^\d{4}-\d{2}-\d{2}$/.test(d) &&
        Number.isFinite(Date.parse(d)) &&
        new Date(d).toISOString().startsWith(d)
      if (!validDate(start) || !validDate(end) || end < start)
        throw new Error('Enter a valid date range in YYYY-MM-DD format.')
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] })
      if (result.canceled) return ''
      const image = result.assets[0]
      if (
        !['image/jpeg', 'image/png'].includes(image.mimeType ?? '') ||
        (image.fileSize ?? 0) >= 5 * 1024 * 1024
      )
        throw new Error('Choose a JPEG or PNG under 5 MB.')
      await api.lending.addIncomeVerificationEvidence(saccoId, pending.id, {
        kind,
        period_start: start,
        period_end: end,
        file: {
          uri: image.uri,
          type: image.mimeType!,
          file: image.file,
          name: image.mimeType === 'image/png' ? 'evidence.png' : 'evidence.jpg',
        },
      })
      return 'Evidence uploaded.'
    },
    onSettled: async () => {
      await history.refetch()
    },
  })
  const input = (label: string, value: string, change: (v: string) => void) => (
    <View>
      <Text style={{ color: c.textMuted }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={change}
        editable={!save.isPending}
        style={{ color: c.text, borderColor: c.border, borderWidth: 1, padding: 10, borderRadius: 8 }}
      />
    </View>
  )
  if (history.isLoading) return <ActivityIndicator />
  if (history.isError)
    return (
      <>
        <Text style={{ color: c.text }}>
          Income verification is unavailable. Check that your SACCO supports this service.
        </Text>
        <Button title="Retry" onPress={() => history.refetch()} />
      </>
    )
  return (
    <>
      {pending ? (
        <>
          <Text style={{ color: c.text }}>
            Pending review · {pending.evidence.length} files attached. Select evidence type and dates, then
            choose an image to upload immediately.
          </Text>
          {kinds.map((k) => (
            <Button
              key={k}
              disabled={save.isPending || kind === k}
              title={(kind === k ? '✓ ' : '') + k.replace(/_/g, ' ')}
              onPress={() => setKind(k)}
            />
          ))}
          {input('Period start (YYYY-MM-DD)', start, setStart)}
          {input('Period end (YYYY-MM-DD)', end, setEnd)}
        </>
      ) : (
        <>
          {rows.map((row, i) => (
            <View key={i} style={{ gap: 8 }}>
              {input('Month (YYYY-MM)', row.month, (month) =>
                setRows(rows.map((r, j) => (i === j ? { ...r, month } : r)))
              )}
              {input(`Net income (${currencyCode()})`, row.net_income, (net_income) =>
                setRows(rows.map((r, j) => (i === j ? { ...r, net_income } : r)))
              )}
              {rows.length > 1 && (
                <Button
                  title="Remove month"
                  disabled={save.isPending}
                  onPress={() => setRows(rows.filter((_, j) => i !== j))}
                />
              )}
            </View>
          ))}
          <Button title="Add month" disabled={save.isPending} onPress={() => setRows([...rows, empty])} />
          {input(`Monthly obligations (${currencyCode()})`, obligations, setObligations)}
        </>
      )}
      <Button
        disabled={save.isPending || history.isFetching}
        title={pending ? 'Choose and upload JPEG or PNG' : 'Submit income for review'}
        onPress={() => save.mutate()}
      />
      {save.isPending ? (
        <ActivityIndicator />
      ) : (
        <Text accessibilityLiveRegion="polite" style={{ color: c.text }}>
          {save.error?.message ?? save.data}
        </Text>
      )}
      <Button title="Refresh history" disabled={save.isPending} onPress={() => history.refetch()} />
      {history.data?.map((item) => (
        <View key={item.id} style={{ borderTopWidth: 1, borderColor: c.border, paddingTop: 10 }}>
          <Text style={{ color: c.text, fontWeight: '700' }}>
            {item.status} · Declared obligations {currencyCode()} {item.declared_monthly_obligations}
          </Text>
          {item.months.map((m) => (
            <Text key={m.month} style={{ color: c.text }}>
              {m.month.slice(0, 7)} · {currencyCode()} {m.net_income}
            </Text>
          ))}
          {item.evidence.map((e) => (
            <Text key={e.id} style={{ color: c.text }}>
              {e.kind.replace(/_/g, ' ')} · {e.period_start} to {e.period_end}
            </Text>
          ))}
          {!!item.review_notes && <Text style={{ color: c.text }}>Reviewer notes · {item.review_notes}</Text>}
        </View>
      ))}
    </>
  )
}
