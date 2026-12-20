import { useState } from 'react'
import { ActivityIndicator, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { RequestStatus } from '../../components/support/RequestStatus'
import { SupportHeader } from '../../components/support/SupportHeader'
import { KeyboardAwareScreen } from '../../components/ui/KeyboardAwareScreen'
import { useSendSupportMessage, useSupportRequest } from '../../hooks/useSupport'
import { useMoney } from '../../lib/money'
import { MAX_MESSAGE, shortDate, supportError } from '../../lib/supportTopics'
import { useTheme } from '../../theme/ThemeProvider'

export default function SupportRequestScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  return <Conversation key={id} id={id ?? ''} />
}

function Conversation({ id }: { id: string }) {
  const { colors: c } = useTheme()
  const money = useMoney()
  const insets = useSafeAreaInsets()
  const { data: request, isLoading, refetch } = useSupportRequest(id)
  const sendMessage = useSendSupportMessage(id)
  const [message, setMessage] = useState('')

  const send = () => sendMessage.mutate(message.trim(), { onSuccess: () => setMessage('') })

  if (!request) {
    return (
      <View style={{ flex: 1 }}>
        <SupportHeader title="Request" />
        {isLoading ? <ActivityIndicator color={c.accent} style={{ marginTop: 32 }} /> : (
          <TouchableOpacity onPress={() => refetch()} accessibilityRole="button" style={{ padding: 24 }}>
            <Text style={{ color: c.textMuted, fontSize: 13, textAlign: 'center' }}>
              Could not load this request. <Text style={{ color: c.accent, fontWeight: '600' }}>Try again</Text>
            </Text>
          </TouchableOpacity>
        )}
      </View>
    )
  }

  const resolved = request.status === 'RESOLVED'
  return (
    <View style={{ flex: 1 }}>
      <SupportHeader title={request.topic_label} helper={`${request.handler_name} · ${request.reference}`} />
      <KeyboardAwareScreen centerContent={false} contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32, gap: 12 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <RequestStatus status={request.status} />
          {request.status === 'OPEN' ? (
            <Text style={{ color: c.textMuted, fontSize: 12, flexShrink: 1 }}>
              {request.is_late
                ? `The reply is late. You can also call ${request.handler_name} from the Support page.`
                : `Reply due by ${shortDate(request.due_at)}`}
            </Text>
          ) : null}
        </View>

        {request.item ? (
          <View style={{ backgroundColor: c.surface, borderRadius: 12, borderWidth: 1, borderColor: c.border, padding: 14 }}>
            <Text style={{ color: c.textMuted, fontSize: 12 }}>{request.item.type === 'payment' ? 'About this payment' : 'About this loan'}</Text>
            <Text style={{ color: c.text, fontSize: 13, fontWeight: '600', marginTop: 2 }}>
              {money(request.item.amount)} · {shortDate(request.item.date)} · {request.item.status}
            </Text>
            <Text style={{ color: c.textMuted, fontSize: 12, marginTop: 2 }}>{request.item.reference}</Text>
          </View>
        ) : null}

        {request.messages.map((entry) => (
          <View
            key={entry.id}
            style={{ alignSelf: entry.from_staff ? 'flex-start' : 'flex-end', maxWidth: '88%', backgroundColor: entry.from_staff ? c.surface : c.accentSoft, borderRadius: 12, borderWidth: 1, borderColor: c.border, padding: 12 }}
          >
            <Text style={{ color: c.textMuted, fontSize: 12, fontWeight: '600', marginBottom: 4 }}>
              {entry.from_staff ? request.handler_name : 'You'} · {shortDate(entry.created_at)}
            </Text>
            <Text style={{ color: c.text, fontSize: 14, lineHeight: 20 }}>{entry.body}</Text>
          </View>
        ))}

        <View style={{ marginTop: 8, gap: 10 }}>
          <TextInput
            value={message}
            onChangeText={setMessage}
            multiline
            maxLength={MAX_MESSAGE}
            accessibilityLabel={resolved ? 'Not solved? Tell them why' : 'Add a message'}
            placeholder={resolved ? 'Not solved? Tell them why to reopen it.' : 'Add a message'}
            placeholderTextColor={c.textMuted}
            style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 10, padding: 12, color: c.text, fontSize: 14, minHeight: 80, textAlignVertical: 'top' }}
          />
          {sendMessage.isError ? <Text accessibilityRole="alert" style={{ color: c.danger, fontSize: 13 }}>{supportError(sendMessage.error).message}</Text> : null}
          <TouchableOpacity
            disabled={!message.trim() || sendMessage.isPending}
            onPress={send}
            accessibilityRole="button"
            style={{ backgroundColor: c.accent, borderRadius: 12, paddingVertical: 14, alignItems: 'center', opacity: message.trim() ? 1 : 0.5 }}
          >
            {sendMessage.isPending ? <ActivityIndicator color={c.onAccent} /> : <Text style={{ color: c.onAccent, fontSize: 14, fontWeight: '700' }}>{resolved ? 'Reopen' : 'Send'}</Text>}
          </TouchableOpacity>
        </View>
      </KeyboardAwareScreen>
    </View>
  )
}
