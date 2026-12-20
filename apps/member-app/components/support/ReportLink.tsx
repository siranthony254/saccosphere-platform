import { Text, TouchableOpacity } from 'react-native'
import { router } from 'expo-router'
import { useTheme } from '../../theme/ThemeProvider'

/** Opens the report form with a payment or loan already attached. */
export function ReportLink({ label, params }: {
  label: string
  params: { saccoId: string; about: string; transactionId?: string; loanId?: string }
}) {
  const { colors: c } = useTheme()
  if (!params.saccoId) return null
  return (
    <TouchableOpacity
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/(member)/report-problem', params })}
      style={{ marginTop: 14, borderRadius: 12, borderWidth: 1, borderColor: c.border, paddingVertical: 13, alignItems: 'center' }}
    >
      <Text style={{ color: c.accent, fontSize: 13, fontWeight: '600' }}>{label}</Text>
    </TouchableOpacity>
  )
}
