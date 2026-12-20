import { Text, TouchableOpacity, View } from 'react-native'
import { useTheme } from '../../theme/ThemeProvider'

type Props = { label: string; helper: string; value: boolean; onChange: (value: boolean) => void; last?: boolean }

export function ToggleRow({ label, helper, value, onChange, last }: Props) {
  const { colors: c } = useTheme()
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: last ? 0 : 0.5, borderBottomColor: c.border }}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={{ color: c.text, fontSize: 14, fontWeight: '600' }}>{label}</Text>
        <Text style={{ color: c.textMuted, fontSize: 12, lineHeight: 17, marginTop: 2 }}>{helper}</Text>
      </View>
      <TouchableOpacity
        onPress={() => onChange(!value)}
        accessibilityRole="switch"
        accessibilityLabel={label}
        accessibilityState={{ checked: value }}
        style={{ width: 48, height: 28, borderRadius: 14, backgroundColor: value ? c.success : c.surfaceAlt, borderWidth: 1, borderColor: value ? c.success : c.border, padding: 2, justifyContent: 'center' }}
      >
        <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff', alignSelf: value ? 'flex-end' : 'flex-start' }} />
      </TouchableOpacity>
    </View>
  )
}
