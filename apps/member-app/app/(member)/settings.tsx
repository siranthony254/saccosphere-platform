import { ScrollView, Text, TouchableOpacity, View } from 'react-native'
import Constants from 'expo-constants'
import { router } from 'expo-router'
import { availableApis } from '@saccosphere/schemas'
import { Icon } from '../../components/ui/Icon'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ASSISTANT_CLEARANCE } from '../../components/AssistantButton'
import { CardBackgroundSettings } from '../../components/ui/CardBackgroundSettings'
import { Coachmark } from '../../components/ui/Coachmark'
import { ThemePicker } from '../../components/ui/ThemePicker'
import { ToggleRow } from '../../components/ui/ToggleRow'
import { useNotificationPermission } from '../../hooks/useNotifications'
import { usePreferencesStore } from '../../store/usePreferencesStore'
import { useTheme } from '../../theme/ThemeProvider'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const { colors: c } = useTheme()
  return (
    <View style={{ marginBottom: 20 }}>
      <Text style={{ color: c.textMuted, fontSize: 12, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 10 }}>{title}</Text>
      <View style={{ backgroundColor: c.surface, borderRadius: 12, borderWidth: 1, borderColor: c.border, paddingHorizontal: 14 }}>{children}</View>
    </View>
  )
}

/** How the app looks and behaves. Anything about the person lives in Account. */
export default function SettingsScreen() {
  const { colors: c } = useTheme()
  const insets = useSafeAreaInsets()
  const balanceHidden = usePreferencesStore((s) => s.balanceHidden)
  const setBalanceHidden = usePreferencesStore((s) => s.setBalanceHidden)
  const personalDetailsHidden = usePreferencesStore((s) => s.personalDetailsHidden)
  const setPersonalDetailsHidden = usePreferencesStore((s) => s.setPersonalDetailsHidden)
  const notifications = useNotificationPermission()

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: 12, backgroundColor: c.bg, borderBottomWidth: 0.5, borderBottomColor: c.border }}>
        <Text style={{ color: c.text, fontSize: 20, fontWeight: '700' }}>Settings</Text>
        <Text style={{ color: c.textMuted, fontSize: 13, marginTop: 2 }}>How the app looks and works on this phone</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: ASSISTANT_CLEARANCE }}>
        <Section title="Appearance">
          <View style={{ paddingVertical: 14, borderBottomWidth: 0.5, borderBottomColor: c.border }}>
            <Text style={{ color: c.text, fontSize: 14, fontWeight: '600', marginBottom: 2 }}>App theme</Text>
            <Text style={{ color: c.textMuted, fontSize: 12, lineHeight: 17, marginBottom: 12 }}>
              Pick an appearance, or follow your device&apos;s light / dark setting.
            </Text>
            <ThemePicker />
          </View>
          <View style={{ paddingVertical: 14, position: 'relative' }}>
            <Text style={{ color: c.text, fontSize: 14, fontWeight: '600', marginBottom: 2 }}>Card backgrounds</Text>
            <Text style={{ color: c.textMuted, fontSize: 12, lineHeight: 17, marginBottom: 12 }}>
              Set a nature photo behind your Profile Details, Balances, and SACCO Profile cards.
            </Text>
            <CardBackgroundSettings />
            <Coachmark id="cardBackdrop" text="New: set a photo background for your cards here" style={{ top: 2, right: 0 }} />
          </View>
        </Section>

        <Section title="Display">
          <ToggleRow label="Hide balances" helper="Mask your savings, loan and transaction amounts across the app. Tap the eye on any balance to switch it back." value={balanceHidden} onChange={setBalanceHidden} />
          <ToggleRow last label="Hide personal details" helper="Mask your name, ID number and phone number across the app — useful if someone else can see your screen." value={personalDetailsHidden} onChange={setPersonalDetailsHidden} />
        </Section>

        <Section title="Notifications">
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 14 }}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={{ color: c.text, fontSize: 14, fontWeight: '600' }}>Phone notifications{notifications.label ? `: ${notifications.label}` : ''}</Text>
              <Text style={{ color: c.textMuted, fontSize: 12, lineHeight: 17, marginTop: 2 }}>{notifications.helper}</Text>
            </View>
            {notifications.change ? (
              <TouchableOpacity onPress={notifications.change} accessibilityRole="button" style={{ backgroundColor: c.accent, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 }}>
                <Text style={{ color: c.onAccent, fontSize: 12, fontWeight: '700' }}>{notifications.isOn ? 'Change' : 'Turn on'}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </Section>

        <Section title="About">
          {availableApis.legalDocs ? <TouchableOpacity accessibilityRole="button" onPress={() => router.push('/(member)/legal')}
            style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: c.border }}>
            <Text style={{ color: c.text, fontSize: 14, fontWeight: '600' }}>Terms and privacy</Text>
            <Icon name="arrow-right" size={16} color={c.textFaint} />
          </TouchableOpacity> : null}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 14 }}>
            <Text style={{ color: c.text, fontSize: 14, fontWeight: '600' }}>App version</Text>
            <Text style={{ color: c.textMuted, fontSize: 13 }}>{Constants.expoConfig?.version ?? '1.0.0'}</Text>
          </View>
        </Section>
      </ScrollView>
    </View>
  )
}
