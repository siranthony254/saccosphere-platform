import { useEffect, useRef, useState } from 'react'
import { View, Text, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@saccosphere/api-client'
import { availableApis } from '@saccosphere/schemas'
import { Icon } from '../../components/ui/Icon'
import { Skeleton } from '../../components/ui/Skeleton'
import { useTheme } from '../../theme/ThemeProvider'

import { useMemberships } from '../../hooks/useMembership'
import { getActiveMemberships } from '../../lib/membership'

type Bubble = { id: string; role: 'USER' | 'ASSISTANT'; content: string; pending?: boolean }

const SUGGESTIONS = [
  "What's a BOSA account?",
  'How do dividends work?',
  "What's my loan balance?",
]

// General how-to/FAQ answers, plus questions about the member's own
// account using only the figures the backend hands it — it can't take
// any action (payments, applications, approvals), only answer questions.
export default function AssistantScreen() {
  const { colors: c } = useTheme()
  const memberships = useMemberships()
  const active = getActiveMemberships(memberships.data)
  const [selected, select] = useState<string | null>(null)
  const current = active.length === 1 ? active[0] : active.find(m => m.sacco_id === selected)
  if (current) {
    return <SaccoChat key={current.sacco_id} saccoId={current.sacco_id} name={current.sacco_name}
      switchSacco={active.length > 1 ? () => select(null) : undefined} />
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.surface }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 20 }}>
        <TouchableOpacity onPress={() => router.back()}><Text style={{ color: c.accent }}>Back</Text></TouchableOpacity>
        <Text style={{ color: c.text, fontSize: 20, fontWeight: '700' }}>Assistant</Text>
        {memberships.isLoading ? <ActivityIndicator /> : memberships.isError ? (
          <TouchableOpacity onPress={() => void memberships.refetch()}>
            <Text style={{ color: c.accent }}>Could not load memberships. Try again</Text>
          </TouchableOpacity>
        ) : active.length ? (
          <>
            <Text style={{ color: c.textMuted }}>Choose a SACCO to open its conversations.</Text>
            {active.map(m => (
              <TouchableOpacity key={m.sacco_id} onPress={() => select(m.sacco_id)}
                style={{ padding: 16, borderWidth: 1, borderRadius: 12, borderColor: c.border }}>
                <Text style={{ color: c.text, fontWeight: '600' }}>{m.sacco_name}</Text>
              </TouchableOpacity>
            ))}
          </>
        ) : <Text style={{ color: c.textMuted }}>An active SACCO membership is required to chat.</Text>}
      </ScrollView>
    </SafeAreaView>
  )
}

function SaccoChat({ saccoId, name, switchSacco }: { saccoId: string; name: string; switchSacco?: () => void }) {
  const insets = useSafeAreaInsets()
  const { colors: c } = useTheme()
  const queryClient = useQueryClient()
  // Only the initial undefined selection should resume the latest chat.
  const [selection, setSelection] = useState<string | null | undefined>(undefined)
  const [localMessages, setMessages] = useState<Bubble[] | null>(null)
  const [showHistory, setShowHistory] = useState(false)
  const [input, setInput] = useState('')
  const [disabledReason, setDisabledReason] = useState<string | null>(null)
  const scrollRef = useRef<ScrollView>(null)

  const { data: conversations, isLoading: isHistoryLoading, isError: listError, refetch: reloadList } = useQuery({
    queryKey: ['assistant-conversations', saccoId],
    queryFn: () => api.assistant.getConversations(saccoId),
  })

  const conversationId = selection === undefined ? conversations?.[0]?.id : selection
  const { data: history, isLoading: isMessagesLoading, isError: messagesError, refetch: reloadMessages } = useQuery({
    queryKey: ['assistant-messages', saccoId, conversationId],
    queryFn: () => api.assistant.getMessages(saccoId, conversationId as string),
    enabled: !!conversationId && localMessages === null,
  })

  // F-40: how many questions are left before the member's free (or plan)
  // allowance runs out. The tightest window is the one shown.
  const { data: allowance } = useQuery({
    queryKey: ['assistant-allowance', saccoId, conversationId ?? null],
    queryFn: () => api.assistant.getAllowance(saccoId, conversationId ?? undefined),
    enabled: availableApis.assistantAllowance,
    retry: false,
  })
  const tightest = allowance && Object.entries(allowance.limits)
    .filter(([, w]) => w.limit > 0)
    .map(([period, w]) => ({ period, left: Math.max(w.limit - w.used, 0) }))
    .sort((a, b) => a.left - b.left)[0]
  const PERIOD: Record<string, string> = { session: 'in this chat', day: 'today', week: 'this week', month: 'this month' }

  const messages: Bubble[] = localMessages ?? history ?? []
  const loading = (selection === undefined && isHistoryLoading) || isMessagesLoading
  const historyError = (selection === undefined && listError) || (localMessages === null && !!conversationId && messagesError)
  const selectChat = (id: string | null) => {
    setSelection(id)
    setMessages(null)
    setDisabledReason(null)
    setInput('')
    setShowHistory(false)
  }

  const send = useMutation({
    mutationFn: (text: string) => api.assistant.sendMessage(saccoId, text, conversationId ?? undefined),
    onSuccess: result => {
      setSelection(result.conversation_id)
      void queryClient.invalidateQueries({ queryKey: ['assistant-allowance', saccoId] })
      void queryClient.invalidateQueries({ queryKey: ['assistant-conversations', saccoId] })
      void queryClient.invalidateQueries({ queryKey: ['assistant-messages', saccoId, result.conversation_id] })
      setMessages((prev) => [
        ...(prev ?? []).filter((m) => !m.pending),
        { id: `${Date.now()}-reply`, role: 'ASSISTANT', content: result.reply },
      ])
    },
    onError: (error: any) => {
      setMessages((prev) => (prev ?? []).filter((m) => !m.pending))
      if (error?.code === 'NO_APPROVED_MEMBERSHIP') {
        setDisabledReason("You'll need an active SACCO membership before you can chat with the assistant.")
      } else if (error?.code === 'ASSISTANT_DISABLED') {
        setDisabledReason("Your SACCO hasn't turned the assistant on yet.")
      } else if (error?.code === 'AI_ALLOWANCE_USED' || error?.code === 'AI_PAUSED') {
        void queryClient.invalidateQueries({ queryKey: ['assistant-allowance', saccoId] })
        setMessages((prev) => [...(prev ?? []), { id: `${Date.now()}-limit`, role: 'ASSISTANT', content: error?.message || "You've used all your questions for now. Please try again later." }])
      } else if (error?.code === 'ASSISTANT_UNAVAILABLE' || error?.code === 'AI_UNAVAILABLE') {
        setMessages((prev) => [...(prev ?? []), { id: `${Date.now()}-err`, role: 'ASSISTANT', content: "I'm having trouble replying right now — please try again in a moment." }])
      } else {
        setMessages((prev) => [...(prev ?? []), { id: `${Date.now()}-err`, role: 'ASSISTANT', content: error?.message || 'Something went wrong. Please try again.' }])
      }
    },
  })

  const handleSend = (text?: string) => {
    const value = (text ?? input).trim()
    if (!value || send.isPending || historyError || loading) return
    setSelection(conversationId ?? null)
    setInput('')
    setMessages([...messages, { id: `${Date.now()}-user`, role: 'USER', content: value }, { id: 'pending', role: 'ASSISTANT', content: '', pending: true }])
    send.mutate(value)
  }

  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: true })
  }, [messages])

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['bottom', 'left', 'right']}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 0.5, borderBottomColor: c.border }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <TouchableOpacity onPress={() => router.back()} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="arrow-right" size={14} color={c.text} rotate={180} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.text, fontSize: 18, fontWeight: '700' }}>Assistant</Text>
            <TouchableOpacity disabled={!switchSacco || send.isPending} onPress={switchSacco}>
              <Text numberOfLines={1} style={{ color: c.accent }}>{name}{switchSacco ? ' · Switch' : ''}</Text>
            </TouchableOpacity>
            <Text style={{ color: c.textMuted, fontSize: 13, marginTop: 2 }}>Answers questions — can't make payments or changes for you</Text>
          </View>
          {!!conversations?.length && (
            <TouchableOpacity disabled={send.isPending} onPress={() => setShowHistory(!showHistory)}>
              <Text style={{ color: c.accent }}>History</Text>
            </TouchableOpacity>
          )}
          {(!!conversationId || messages.length > 0 || historyError) && (
            <TouchableOpacity
              accessibilityLabel="New chat"
              disabled={send.isPending}
              onPress={() => selectChat(null)}
              style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' }}
            >
              <Icon name="plus" size={16} color={c.text} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {showHistory && (
        <ScrollView style={{ maxHeight: 200 }}>
          {conversations?.map(chat => (
            <TouchableOpacity key={chat.id} disabled={send.isPending} onPress={() => selectChat(chat.id)} style={{ padding: 12 }}>
              <Text style={{ color: chat.id === conversationId ? c.accent : c.text }}>
                {new Date(chat.last_active_at).toLocaleString()}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scrollRef} contentContainerStyle={{ padding: 16, gap: 10, flexGrow: 1 }}>
          {historyError ? (
            <TouchableOpacity onPress={() => listError && selection === undefined ? reloadList() : reloadMessages()}>
              <Text style={{ color: c.text }}>Could not load chat history. Tap to retry.</Text>
            </TouchableOpacity>
          ) : loading ? (
            <View style={{ gap: 10 }}>
              <Skeleton height={44} borderRadius={14} />
              <Skeleton height={64} borderRadius={14} />
            </View>
          ) : disabledReason ? (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingTop: 60 }}>
              <Icon name="info" size={28} color={c.textMuted} />
              <Text style={{ color: c.textMuted, fontSize: 14, textAlign: 'center', maxWidth: 260 }}>{disabledReason}</Text>
            </View>
          ) : messages.length === 0 ? (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingTop: 40 }}>
              <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="bulb" size={26} color={c.onAccent} />
              </View>
              <Text style={{ color: c.text, fontSize: 15, fontWeight: '700' }}>Ask me anything about your SACCO</Text>
              <View style={{ gap: 8, width: '100%' }}>
                {SUGGESTIONS.map((s) => (
                  <TouchableOpacity key={s} onPress={() => handleSend(s)} style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 12, padding: 12 }}>
                    <Text style={{ color: c.text, fontSize: 13 }}>{s}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : (
            messages.map((m) => (
              <View key={m.id} style={{ alignSelf: m.role === 'USER' ? 'flex-end' : 'flex-start', maxWidth: '85%' }}>
                <View
                  style={{
                    backgroundColor: m.role === 'USER' ? c.accent : c.surface,
                    borderWidth: m.role === 'USER' ? 0 : 1,
                    borderColor: c.border,
                    borderRadius: 16,
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                  }}
                >
                  {m.pending ? (
                    <ActivityIndicator color={c.textMuted} size="small" />
                  ) : (
                    <Text style={{ color: m.role === 'USER' ? c.onAccent : c.text, fontSize: 14, lineHeight: 20 }}>{m.content}</Text>
                  )}
                </View>
              </View>
            ))
          )}
        </ScrollView>

        {!disabledReason && !loading && !historyError && tightest && (
          <Text style={{ color: tightest.left ? c.textMuted : c.text, fontSize: 12, textAlign: 'center', paddingTop: 6 }}>
            {tightest.left
              ? `${tightest.left} ${allowance?.has_add_on ? '' : 'free '}question${tightest.left === 1 ? '' : 's'} left ${PERIOD[tightest.period] ?? ''}`
              : `No questions left ${PERIOD[tightest.period] ?? ''}`}
          </Text>
        )}
        {!disabledReason && !loading && !historyError && (
          <View style={{ flexDirection: 'row', gap: 8, padding: 12, borderTopWidth: 0.5, borderTopColor: c.border, paddingBottom: insets.bottom + 12 }}>
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder="Ask a question..."
              placeholderTextColor={c.textFaint}
              maxLength={2000}
              multiline
              style={{ flex: 1, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10, color: c.text, fontSize: 14, maxHeight: 100 }}
            />
            <TouchableOpacity
              onPress={() => handleSend()}
              disabled={!input.trim() || send.isPending}
              style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center', opacity: input.trim() && !send.isPending ? 1 : 0.5 }}
            >
              <Icon name="send" size={16} color={c.onAccent} />
            </TouchableOpacity>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}
