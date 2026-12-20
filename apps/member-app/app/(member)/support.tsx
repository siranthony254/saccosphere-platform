import { useState } from 'react'
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, View } from 'react-native'
import { router } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ContactCard } from '../../components/support/ContactCard'
import { Icon } from '../../components/ui/Icon'
import { MenuSection } from '../../components/ui/MenuSection'
import { useSupportContacts, useSupportRequests } from '../../hooks/useSupport'
import { useTheme } from '../../theme/ThemeProvider'

const QUESTIONS = [
  { q: 'Who should I contact?', a: 'Ask your SACCO about your savings, loans, dividends or membership. Ask SaccoSphere about the app itself, such as signing in or a page that will not open.' },
  { q: 'Is my money safe?', a: "SaccoSphere never holds your money. It moves straight between your M-Pesa and your SACCO's Paybill." },
  { q: 'A payment is missing. What do I do?', a: 'Give it a few minutes, then check Activity on the Home page. If it is still missing, use Report a problem and include the M-Pesa code from your SMS.' },
  { q: 'Will anyone ask for my PIN?', a: 'No. Nobody from SaccoSphere or your SACCO should ask for your M-Pesa PIN, your password or a code sent to your phone. Do not share them with anyone.' },
]

export default function SupportScreen() {
  const { colors: c } = useTheme()
  const insets = useSafeAreaInsets()
  const { platform, saccos, isLoading, isError, refetch } = useSupportContacts()
  const { data: requests = [] } = useSupportRequests()
  const openCount = requests.filter((r) => r.status !== 'RESOLVED').length
  const [openQuestion, setOpenQuestion] = useState<string | null>(null)

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 0.5, borderBottomColor: c.border }}>
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back" style={{ marginBottom: 12 }}>
          <Text style={{ color: c.accent, fontSize: 13, fontWeight: '600' }}>← Back</Text>
        </TouchableOpacity>
        <Text style={{ color: c.text, fontSize: 20, fontWeight: '700' }}>Support</Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingTop: 7, paddingBottom: insets.bottom + 32 }}>
        <MenuSection
          title="Quick help"
          items={[
            { label: 'Ask the SACCO Assistant', helper: 'Answers about your account and how things work, any time', icon: 'assistant', action: () => router.push('/(member)/assistant') },
            { label: 'Report a problem', helper: 'Send it to your SACCO or SaccoSphere and follow the answer here', icon: 'warning', action: () => router.push('/(member)/report-problem') },
            ...(requests.length > 0 ? [{ label: 'My requests', helper: openCount > 0 ? `${openCount} not resolved yet` : 'All resolved', icon: 'file' as const, action: () => router.push('/(member)/support-requests') }] : []),
          ]}
        />

        {isLoading ? <ActivityIndicator color={c.accent} style={{ marginVertical: 16 }} /> : null}
        {isError ? (
          <TouchableOpacity onPress={() => refetch()} accessibilityRole="button" style={{ marginHorizontal: 14, marginVertical: 7, padding: 14 }}>
            <Text style={{ color: c.textMuted, fontSize: 13, textAlign: 'center' }}>
              Could not load your SACCO&apos;s contacts. <Text style={{ color: c.accent, fontWeight: '600' }}>Try again</Text>
            </Text>
          </TouchableOpacity>
        ) : null}
        {saccos.map((sacco) => (
          <ContactCard key={sacco.sacco_id} title={sacco.sacco_name} helper="Savings, loans, dividends and membership" contact={sacco} />
        ))}
        <ContactCard title="SaccoSphere" helper="Help with the app, such as signing in" contact={platform} />

        <View style={{ backgroundColor: c.surface, marginHorizontal: 14, marginVertical: 7, borderRadius: 12, padding: 16, borderWidth: 1, borderColor: c.border }}>
          <Text style={{ color: c.textMuted, fontSize: 13, fontWeight: '600', letterSpacing: 1, marginBottom: 4 }}>COMMON QUESTIONS</Text>
          {QUESTIONS.map(({ q, a }, index) => {
            const expanded = openQuestion === q
            return (
              <TouchableOpacity
                key={q}
                onPress={() => setOpenQuestion(expanded ? null : q)}
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                style={{ paddingVertical: 14, borderTopWidth: index === 0 ? 0 : 0.5, borderTopColor: c.border }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={{ color: c.text, fontSize: 13, fontWeight: '600', flex: 1 }}>{q}</Text>
                  <Icon name="arrow-right" size={16} color={c.textMuted} rotate={expanded ? 270 : 90} />
                </View>
                {expanded ? <Text style={{ color: c.textMuted, fontSize: 13, lineHeight: 19, marginTop: 8 }}>{a}</Text> : null}
              </TouchableOpacity>
            )
          })}
        </View>
      </ScrollView>
    </View>
  )
}
