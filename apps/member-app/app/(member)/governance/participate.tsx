import { useState } from 'react'
import { ScrollView, Text, TextInput, TouchableOpacity } from 'react-native'
import { router, type Href } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTheme } from '../../../theme/ThemeProvider'
import { useQuery } from '@tanstack/react-query'
import { api } from '@saccosphere/api-client'

const actions = [
  'Meeting check-in',
  'Election',
  'Recall ballot',
  'Delegate record',
  'Start petition',
  'Sign petition',
]
export default function Participate() {
  const { colors: c } = useTheme()
  const insets = useSafeAreaInsets()
  const [action, choose] = useState(actions[0])
  const [value, setValue] = useState('')
  const id = value.trim().toLowerCase()
  const valid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)
  const record = useQuery({
    queryKey: ['delegate-record', id],
    queryFn: () => api.governance.getDelegateRecord(id),
    enabled: action === 'Delegate record' && valid,
    retry: false,
  })
  const label =
    action === 'Meeting check-in'
      ? 'Meeting'
      : action === 'Sign petition'
        ? 'Petition'
        : action === 'Delegate record' || action === 'Start petition'
          ? 'Delegate'
          : 'Election'
  function open() {
    if (!valid) return
    const path =
      label === 'Meeting'
        ? 'meeting-checkin?meetingId=' + id
        : label === 'Election'
          ? 'election?electionId=' + id + (action === 'Recall ballot' ? '&electionType=RECALL_VOTE' : '')
          : label === 'Petition'
            ? 'recall?recallMotionId=' + id
            : 'recall?delegateId=' + id
    router.push(('/(member)/governance/' + path) as Href)
  }
  return (
    <ScrollView
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={{ padding: 20, paddingTop: insets.top + 24, gap: 14 }}
    >
      <Text style={{ color: c.text, fontWeight: '700', fontSize: 20 }}>Governance</Text>
      <Text style={{ color: c.textMuted }}>
        Use the ID on your SACCO’s official notice. Confirm the ID before taking action.
      </Text>
      {actions.map((item) => (
        <TouchableOpacity
          key={item}
          onPress={() => {
            choose(item)
            setValue('')
          }}
          style={{ borderRadius: 10, padding: 12, backgroundColor: item === action ? c.accent : c.surface }}
        >
          <Text style={{ color: item === action ? c.onAccent : c.text }}>{item}</Text>
        </TouchableOpacity>
      ))}
      <Text style={{ color: c.text }}>{label} ID</Text>
      <TextInput
        accessibilityLabel={label + ' ID'}
        value={value}
        onChangeText={setValue}
        autoCapitalize="none"
        autoCorrect={false}
        style={{ color: c.text, borderColor: c.border, borderWidth: 1, padding: 12 }}
      />
      {!!id && !valid && <Text style={{ color: c.text }}>Enter the complete ID including hyphens.</Text>}
      {action === 'Delegate record' ? (
        valid && (
          <Text style={{ color: c.text }}>
            {record.isError
              ? 'Delegate record unavailable.'
              : record.data
                ? record.data.status +
                  ' · ' +
                  record.data.meetings_attended.length +
                  ' meetings attended · ' +
                  record.data.elections_voted_in.length +
                  ' elections participated in'
                : 'Loading…'}
          </Text>
        )
      ) : (
        <TouchableOpacity
          disabled={!valid}
          onPress={open}
          style={{ opacity: valid ? 1 : 0.5, backgroundColor: c.accent, padding: 14, borderRadius: 10 }}
        >
          <Text style={{ color: c.onAccent }}>Continue</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  )
}
