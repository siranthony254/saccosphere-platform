import { Text, TouchableOpacity, View } from 'react-native'
import { router } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTheme } from '../../theme/ThemeProvider'

export function SupportHeader({ title, helper }: { title: string; helper?: string }) {
  const { colors: c } = useTheme()
  const insets = useSafeAreaInsets()
  return (
    <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 0.5, borderBottomColor: c.border }}>
      <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back" style={{ marginBottom: 12 }}>
        <Text style={{ color: c.accent, fontSize: 13, fontWeight: '600' }}>← Back</Text>
      </TouchableOpacity>
      <Text style={{ color: c.text, fontSize: 20, fontWeight: '700' }}>{title}</Text>
      {helper ? <Text style={{ color: c.textMuted, fontSize: 13, lineHeight: 18, marginTop: 2 }}>{helper}</Text> : null}
    </View>
  )
}
