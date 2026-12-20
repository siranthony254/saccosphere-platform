import { ActivityIndicator, RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native'
import { router } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { RequestStatus } from '../../components/support/RequestStatus'
import { SupportHeader } from '../../components/support/SupportHeader'
import { useSupportRequests } from '../../hooks/useSupport'
import { shortDate } from '../../lib/supportTopics'
import { useTheme } from '../../theme/ThemeProvider'

export default function SupportRequestsScreen() {
  const { colors: c } = useTheme()
  const insets = useSafeAreaInsets()
  const { data: requests = [], isLoading, isError, refetch, isRefetching } = useSupportRequests()

  return (
    <View style={{ flex: 1 }}>
      <SupportHeader title="My requests" />
      <ScrollView
        contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 32, gap: 8 }}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={c.accent} />}
      >
        {isLoading ? <ActivityIndicator color={c.accent} style={{ marginTop: 24 }} /> : null}
        {isError ? (
          <TouchableOpacity onPress={() => refetch()} accessibilityRole="button" style={{ padding: 16 }}>
            <Text style={{ color: c.textMuted, fontSize: 13, textAlign: 'center' }}>
              Could not load your requests. <Text style={{ color: c.accent, fontWeight: '600' }}>Try again</Text>
            </Text>
          </TouchableOpacity>
        ) : null}
        {!isLoading && !isError && requests.length === 0 ? (
          <Text style={{ color: c.textMuted, fontSize: 13, textAlign: 'center', marginTop: 24 }}>You have not reported a problem yet.</Text>
        ) : null}
        {requests.map((request) => (
          <TouchableOpacity
            key={request.id}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/(member)/support-request', params: { id: request.id } })}
            style={{ backgroundColor: c.surface, borderRadius: 12, borderWidth: 1, borderColor: c.border, padding: 14, gap: 6 }}
          >
            <Text style={{ color: c.text, fontSize: 14, fontWeight: '600' }}>{request.topic_label}</Text>
            <Text style={{ color: c.textMuted, fontSize: 12 }}>{request.handler_name} · {request.reference} · {shortDate(request.created_at)}</Text>
            <View style={{ alignSelf: 'flex-start' }}><RequestStatus status={request.status} /></View>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  )
}
