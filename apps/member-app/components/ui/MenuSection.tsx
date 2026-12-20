import { Text, TouchableOpacity, View } from 'react-native'
import { Icon, type IconName } from './Icon'
import { useTheme } from '../../theme/ThemeProvider'

export type MenuItem = { label: string; helper?: string; icon: IconName; action: () => void }

/** A titled card of tappable rows, shared by Explore, Account and Settings. */
export function MenuSection({ title, items }: { title: string; items: MenuItem[] }) {
  const { colors: c } = useTheme()
  return (
    <View style={{ backgroundColor: c.surface, marginHorizontal: 14, marginVertical: 7, borderRadius: 12, padding: 16, borderWidth: 1, borderColor: c.border }}>
      <Text style={{ color: c.textMuted, fontSize: 13, fontWeight: '600', letterSpacing: 1, marginBottom: 12 }}>{title.toUpperCase()}</Text>
      {items.map((item, index) => (
        <TouchableOpacity
          key={item.label}
          accessibilityRole="button"
          style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 0.5, borderBottomColor: index === items.length - 1 ? 'transparent' : c.border }}
          onPress={item.action}
        >
          <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: c.surfaceAlt, alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
            <Icon name={item.icon} size={20} color={c.text} />
          </View>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={{ color: c.text, fontSize: 13, fontWeight: '600' }}>{item.label}</Text>
            {item.helper ? <Text style={{ color: c.textMuted, fontSize: 13, marginTop: 2 }}>{item.helper}</Text> : null}
          </View>
          <Icon name="arrow-right" size={16} color={c.textMuted} />
        </TouchableOpacity>
      ))}
    </View>
  )
}
