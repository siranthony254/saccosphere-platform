import { useGlobalSearchParams, router } from 'expo-router'
import { useMemberships } from '../../hooks/useMembership'
import { getActiveMemberships } from '../../lib/membership'
import { useMemberFeatures } from '../../hooks/useSaccoCapabilities'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRef } from 'react'
import { Tabs, usePathname } from 'expo-router'
import { Text, View, Platform } from 'react-native'
import { Icon, type IconName } from '../../components/ui/Icon'
import { useTheme } from '../../theme/ThemeProvider'
import { AppLockGuard } from '../../components/AppLockGuard'
import { AssistantButton } from '../../components/AssistantButton'
import { tabForPath, type MainTab } from '../../lib/navigation'

const TAB_BAR_HEIGHT = 65

const MAIN_TABS: Array<{ name: MainTab; title: string; icon: IconName }> = [
  { name: 'index', title: 'Home', icon: 'home' },
  { name: 'explore', title: 'Explore', icon: 'explore' },
  { name: 'account', title: 'Account', icon: 'account' },
  { name: 'settings', title: 'Settings', icon: 'settings' },
]


export default function MemberTabLayout() {
  const { colors: c } = useTheme()
  const pathname = usePathname()
  // Inner pages are hidden tabs of their own, so the tab bar's built-in
  // highlight would go dark on them. Light the tab each page belongs to; the
  // assistant belongs to none and keeps whichever tab it was opened from.
  const lastTab = useRef<MainTab>('index')
  const activeTab = tabForPath(pathname) ?? lastTab.current
  lastTab.current = activeTab
  const memberships = useMemberships()
  const { slug, sacco_id } = useGlobalSearchParams<{slug?: string; sacco_id?: string}>()
  const active = getActiveMemberships(memberships.data)
  const scope = active.filter(m => (!slug || m.sacco_slug === slug) && (!sacco_id || m.sacco_id === sacco_id))
  const code = pathname.includes('/governance/') ? 'GOVERNANCE' :
    ({ '/dividends': 'DIVIDENDS', '/withdraw': 'WITHDRAWALS', '/transfer': 'SAVINGS',
      '/share-transfer-respond': 'SHARES' } as Record<string,string>)[pathname]
  const gates = useMemberFeatures(code ? scope : [])
  if (code && !gates.eligible(code).length) {
    return <SafeAreaView style={{ flex: 1, padding: 24, backgroundColor: c.bg }}>
      <AppLockGuard />
      <Text style={{ color:c.text }}>{memberships.isLoading || gates.loading ? 'Checking access…' :
        memberships.isError || gates.failed ? 'Could not check access.' : 'This service is unavailable for your membership.'}</Text>
      <Text style={{ color:c.accent, paddingVertical:20 }} onPress={() => router.replace('/(member)')}>Return home</Text>
    </SafeAreaView>
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: 'transparent' }} edges={['top', 'bottom']}>
      <AppLockGuard />
      <View style={{ flex: 1 }}>
      <Tabs
        // The default sends Back to Home from every inner page.
        backBehavior="history"
        screenOptions={({ navigation }) => ({
          headerShown: false,
          // Bottom-tabs gives each screen its own opaque scene container
          // (defaults to white) that sits between the single app-wide
          // AppBackground (mounted once in the root layout) and this
          // screen's content. Keep it transparent so that one shared
          // backdrop is the only background layer, for every tab.
          // In a browser the navigator keeps visited pages mounted behind the
          // current one, so a transparent page must be hidden when it loses
          // focus. Phones detach it themselves.
          sceneStyle: {
            backgroundColor: 'transparent',
            ...(Platform.OS === 'web' && !navigation.isFocused() ? { display: 'none' as const } : null),
          },
          tabBarStyle: {
            borderTopColor: c.border,
            borderTopWidth: 0.5,
            paddingBottom: 2,
            paddingTop: 2,
            height: TAB_BAR_HEIGHT,
            backgroundColor: c.bg,
            elevation: 8,
            ...Platform.select({
              web: { boxShadow: '0px -3px 12px rgba(0,0,0,0.08)' },
              default: {
                shadowColor: '#000',
                shadowOpacity: 0.08,
                shadowRadius: 12,
                shadowOffset: { width: 0, height: -3 },
              },
            }),
          },
          tabBarItemStyle: { paddingVertical: 2, gap: 2 },
        })}
      >
        {MAIN_TABS.map(({ name, title, icon }) => (
          <Tabs.Screen
            key={name}
            name={name}
            options={{
              title,
              tabBarIcon: () => <TabIcon icon={icon} focused={activeTab === name} />,
              tabBarLabel: () => (
                <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '700', marginTop: 1, flexShrink: 0, color: activeTab === name ? c.accent : c.textFaint }}>
                  {title}
                </Text>
              ),
            }}
          />
        ))}
        {/* href: null is expo-router's own "don't treat this as tab-navigable"
            signal, and also what hides the bottom-tab-bar button for a
            screen. It cannot be paired with a tabBarButton override - current
            expo-router throws a fatal "Cannot use `href` and `tabBarButton`
            together" render error if both are set, which crashed the app on
            launch. href: null alone is the correct and only supported fix. */}
        <Tabs.Screen name="approved-dashboard" options={{ href: null }} />
        <Tabs.Screen name="empty-dashboard" options={{ href: null }} />
        <Tabs.Screen name="pending-dashboard" options={{ href: null }} />
        <Tabs.Screen name="unified-potfolio-dashbord" options={{ href: null }} />
        <Tabs.Screen name="discover-browse" options={{ href: null }} />
        <Tabs.Screen name="guarantor-request" options={{ href: null }} />
        <Tabs.Screen name="loan-repayment" options={{ href: null }} />
        <Tabs.Screen name="loan-detail" options={{ href: null }} />
        <Tabs.Screen name="transaction-detail" options={{ href: null }} />
        <Tabs.Screen name="withdraw" options={{ href: null }} />
        <Tabs.Screen name="privacy" options={{ href: null }} />
        <Tabs.Screen name="legal" options={{ href: null }} />
        <Tabs.Screen name="support" options={{ href: null }} />
        <Tabs.Screen name="report-problem" options={{ href: null }} />
        <Tabs.Screen name="support-requests" options={{ href: null }} />
        <Tabs.Screen name="support-request" options={{ href: null }} />
        <Tabs.Screen name="dividends" options={{ href: null }} />
        <Tabs.Screen name="guarantor-inbox" options={{ href: null }} />
        <Tabs.Screen name="notifications" options={{ href: null }} />
        <Tabs.Screen name="security" options={{ href: null }} />
        <Tabs.Screen name="personal-info" options={{ href: null }} />
        <Tabs.Screen name="discover/[slug]" options={{ href: null }} />
        <Tabs.Screen name="discover/[slug]/apply" options={{ href: null }} />
        {/* These 19 were never given a Tabs.Screen entry at all. Expo Router's
            Tabs navigator auto-registers every file in this directory as a
            tab unless told otherwise, so each one was rendering as a real,
            unlabeled, icon-less tab button - the row of "dots" below the
            4 real tabs. */}
        <Tabs.Screen name="how-to-pay" options={{ href: null }} />
        <Tabs.Screen name="share-transfer-respond" options={{ href: null }} />
        <Tabs.Screen name="deposit-protection" options={{ href: null }} />
        <Tabs.Screen name="assistant" options={{ href: null }} />
        <Tabs.Screen name="ussd-pin" options={{ href: null }} />
        <Tabs.Screen name="ufaa-guidance" options={{ href: null }} />
        <Tabs.Screen name="governance/participate" options={{ href: null }} />
        <Tabs.Screen name="income-verification" options={{ href: null }} />
        <Tabs.Screen name="governance/recall" options={{ href: null }} />
        <Tabs.Screen name="transfer" options={{ href: null }} />
        <Tabs.Screen name="loan-offer" options={{ href: null }} />
        <Tabs.Screen name="governance/meeting-checkin" options={{ href: null }} />
        <Tabs.Screen name="governance/election" options={{ href: null }} />
        <Tabs.Screen name="listing-dispute" options={{ href: null }} />
        <Tabs.Screen name="credit-score" options={{ href: null }} />
        <Tabs.Screen name="repayment-passport" options={{ href: null }} />
        <Tabs.Screen name="guarantor-substitute" options={{ href: null }} />
        <Tabs.Screen name="guarantor-reconsent" options={{ href: null }} />
        <Tabs.Screen name="guarantor-respond" options={{ href: null }} />
        <Tabs.Screen name="activity" options={{ href: null }} />
        <Tabs.Screen name="standing-orders" options={{ href: null }} />
      </Tabs>
      <AssistantButton tabBarHeight={TAB_BAR_HEIGHT} />
      </View>
    </SafeAreaView>
  )
}

function TabIcon({ icon, focused }: { icon: IconName; focused: boolean }) {
  const { colors: c } = useTheme()
  return (
    <View style={{
      width: 28,
      height: 30,
      borderRadius: 8,
      backgroundColor: focused ? c.accentSoft : 'transparent',
      alignItems: 'center',
      justifyContent: 'center',
    }}>
      <Icon name={icon} size={18} color={focused ? c.accent : c.textFaint} />
    </View>
  )
}
