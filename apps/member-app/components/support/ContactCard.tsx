import { Alert, Linking, Text, TouchableOpacity, View } from 'react-native'
import type { SupportContact } from '@saccosphere/api-client'
import { Icon, type IconName } from '../ui/Icon'
import { phoneUrl, whatsappUrl } from '../../lib/contactLinks'
import { useTheme } from '../../theme/ThemeProvider'

type Row = { icon: IconName; label: string; value: string; url?: string }

export function ContactCard({ title, helper, contact }: { title: string; helper: string; contact: SupportContact }) {
  const { colors: c } = useTheme()
  const all: Row[] = [
    { icon: 'phone', label: 'Call', value: contact.phone, url: phoneUrl(contact.phone) },
    { icon: 'whatsapp', label: 'WhatsApp', value: contact.whatsapp, url: whatsappUrl(contact.whatsapp) },
    { icon: 'mail', label: 'Email', value: contact.email, url: `mailto:${contact.email}` },
    { icon: 'calendar', label: 'Open', value: contact.hours },
    { icon: 'bank', label: 'Visit', value: contact.office },
  ]
  const rows = all.filter((row) => row.value)

  const open = async (row: Row) => {
    if (!row.url) return
    try {
      await Linking.openURL(row.url)
    } catch {
      Alert.alert(`Can't open ${row.label}`, `You can reach them on ${row.value}.`)
    }
  }

  return (
    <View style={{ backgroundColor: c.surface, marginHorizontal: 14, marginVertical: 7, borderRadius: 12, padding: 16, borderWidth: 1, borderColor: c.border }}>
      <Text style={{ color: c.text, fontSize: 15, fontWeight: '700' }}>{title}</Text>
      <Text style={{ color: c.textMuted, fontSize: 13, lineHeight: 18, marginTop: 2, marginBottom: 6 }}>{helper}</Text>
      {rows.length === 0 ? (
        <Text style={{ color: c.textMuted, fontSize: 13, paddingVertical: 8 }}>No contact details added yet. Please ask at your SACCO&apos;s office.</Text>
      ) : rows.map((row, index) => (
        <TouchableOpacity
          key={row.label}
          disabled={!row.url}
          onPress={() => open(row)}
          accessibilityRole={row.url ? 'link' : 'text'}
          accessibilityLabel={`${row.label}: ${row.value}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: index === 0 ? 0 : 0.5, borderTopColor: c.border }}
        >
          <Icon name={row.icon} size={18} color={row.url ? c.accent : c.textMuted} />
          <Text style={{ color: c.textMuted, fontSize: 13, width: 72 }}>{row.label}</Text>
          <Text style={{ color: row.url ? c.accent : c.text, fontSize: 13, fontWeight: '600', flex: 1 }}>{row.value}</Text>
        </TouchableOpacity>
      ))}
    </View>
  )
}
