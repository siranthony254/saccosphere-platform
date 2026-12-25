import { useState } from 'react'
import { ActivityIndicator, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SupportHeader } from '../../components/support/SupportHeader'
import { KeyboardAwareScreen } from '../../components/ui/KeyboardAwareScreen'
import { useMemberships } from '../../hooks/useMembership'
import { useOpenSupportRequest } from '../../hooks/useSupport'
import { APP_TOPICS, MAX_MESSAGE, MIN_MESSAGE, SACCO_TOPICS, supportError } from '../../lib/supportTopics'
import { useTheme } from '../../theme/ThemeProvider'
import { currencyCode } from '@saccosphere/config'

const APP = 'app'

type Params = { saccoId?: string; transactionId?: string; loanId?: string; about?: string }

// Hidden tabs stay mounted, so a new payment or loan needs a fresh form.
export default function ReportProblemScreen() {
  const params = useLocalSearchParams<Params>()
  return <ReportForm key={`${params.saccoId}|${params.transactionId}|${params.loanId}`} {...params} />
}

function ReportForm({ saccoId, transactionId, loanId, about }: Params) {
  const { colors: c } = useTheme()
  const insets = useSafeAreaInsets()
  const { data: memberships = [], isLoading } = useMemberships()
  const openRequest = useOpenSupportRequest()
  // Opened from a payment or loan: the SACCO is already known.
  const item = transactionId || loanId ? { transaction_id: transactionId, loan_id: loanId } : null
  const [handler, setHandler] = useState<string | null>(saccoId ?? null)
  const [topic, setTopic] = useState<string | null>(transactionId ? 'PAYMENT' : null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState<{ message: string; requestId?: string } | null>(null)

  const saccos = memberships.filter((m) => m.status !== 'rejected' && m.sacco_id)
  const topics = handler === APP ? APP_TOPICS : SACCO_TOPICS
  const ready = Boolean(handler && topic && message.trim().length >= MIN_MESSAGE)

  const chooseHandler = (value: string) => {
    if ((value === APP) !== (handler === APP)) setTopic(null)
    setHandler(value)
    setError(null)
  }

  const send = () => {
    if (!handler || !topic) return
    setError(null)
    openRequest.mutate(
      { topic, message: message.trim(), ...(handler === APP ? {} : { sacco_id: handler, ...item }) },
      {
        onSuccess: (request) => {
          setMessage('')
          setTopic(null)
          // Tabs ignore `replace`, so step back first or Back would show an empty form.
          router.back()
          router.push({ pathname: '/(member)/support-request', params: { id: request.id } })
        },
        onError: (failure) => setError(supportError(failure)),
      },
    )
  }

  return (
    <View style={{ flex: 1 }}>
      <SupportHeader title="Report a problem" helper="Tell us once. You will be told when there is an answer." />
      <KeyboardAwareScreen centerContent={false} contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32, gap: 20 }}>
        {item ? (
          <View style={{ backgroundColor: c.surface, borderRadius: 12, borderWidth: 1, borderColor: c.border, padding: 14 }}>
            <Text style={{ color: c.textMuted, fontSize: 12 }}>{transactionId ? 'About this payment' : 'About this loan'}</Text>
            <Text style={{ color: c.text, fontSize: 13, fontWeight: '600', marginTop: 2 }}>{about || 'Details attached'}</Text>
          </View>
        ) : (
          <View accessibilityRole="radiogroup">
            <Label text="Who is it about?" />
            {isLoading ? <ActivityIndicator color={c.accent} /> : null}
            {saccos.map((m) => (
              <Choice key={m.id} label={m.sacco_name} helper="Savings, loans, dividends and membership" selected={handler === m.sacco_id} onPress={() => chooseHandler(m.sacco_id)} />
            ))}
            <Choice label="The SaccoSphere app" helper="Signing in, or a page that is not working" selected={handler === APP} onPress={() => chooseHandler(APP)} />
          </View>
        )}

        {handler ? (
          <View accessibilityRole="radiogroup">
            <Label text="What is wrong?" />
            {topics.map(({ value, label }) => (
              <Choice key={value} label={label} selected={topic === value} onPress={() => { setTopic(value); setError(null) }} />
            ))}
          </View>
        ) : null}

        {topic ? (
          <View>
            <Label text="What happened?" />
            <TextInput
              value={message}
              onChangeText={setMessage}
              multiline
              maxLength={MAX_MESSAGE}
              accessibilityLabel="What happened?"
              placeholder={`For example: I paid ${currencyCode()} 500 on Monday and it does not show.`}
              placeholderTextColor={c.textMuted}
              style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 10, padding: 12, color: c.text, fontSize: 14, minHeight: 120, textAlignVertical: 'top' }}
            />
            <Text style={{ color: c.textMuted, fontSize: 12, lineHeight: 17, marginTop: 8 }}>
              Never include your PIN, password or a code sent to your phone.
            </Text>
          </View>
        ) : null}

        {error ? (
          <View accessibilityRole="alert" style={{ borderRadius: 12, borderWidth: 1, borderColor: c.danger, padding: 14, gap: 8 }}>
            <Text style={{ color: c.text, fontSize: 13, lineHeight: 19 }}>{error.message}</Text>
            {error.requestId ? (
              <TouchableOpacity accessibilityRole="button" onPress={() => router.push({ pathname: '/(member)/support-request', params: { id: error.requestId! } })}>
                <Text style={{ color: c.accent, fontSize: 13, fontWeight: '600' }}>Open that request</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        <TouchableOpacity
          disabled={!ready || openRequest.isPending}
          onPress={send}
          accessibilityRole="button"
          accessibilityState={{ disabled: !ready || openRequest.isPending }}
          style={{ backgroundColor: c.accent, borderRadius: 12, paddingVertical: 14, alignItems: 'center', opacity: ready ? 1 : 0.5 }}
        >
          {openRequest.isPending ? <ActivityIndicator color={c.onAccent} /> : <Text style={{ color: c.onAccent, fontSize: 14, fontWeight: '700' }}>Send</Text>}
        </TouchableOpacity>
      </KeyboardAwareScreen>
    </View>
  )
}

function Label({ text }: { text: string }) {
  const { colors: c } = useTheme()
  return <Text style={{ color: c.text, fontSize: 14, fontWeight: '700', marginBottom: 8 }}>{text}</Text>
}

function Choice({ label, helper, selected, onPress }: { label: string; helper?: string; selected: boolean; onPress: () => void }) {
  const { colors: c } = useTheme()
  return (
    <TouchableOpacity
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, marginBottom: 8, borderRadius: 10, borderWidth: 1, borderColor: selected ? c.accent : c.border, backgroundColor: selected ? c.accentSoft : c.surface }}
    >
      <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: selected ? c.accent : c.textFaint, alignItems: 'center', justifyContent: 'center' }}>
        {selected ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.accent }} /> : null}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.text, fontSize: 13, fontWeight: '600' }}>{label}</Text>
        {helper ? <Text style={{ color: c.textMuted, fontSize: 12, marginTop: 2 }}>{helper}</Text> : null}
      </View>
    </TouchableOpacity>
  )
}
