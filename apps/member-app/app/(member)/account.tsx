import { availableApis, featureState, moduleOn } from '@saccosphere/schemas'
import { useMemberFeatures, useSaccoCapabilities } from '../../hooks/useSaccoCapabilities'
import { MoveBranch } from '../../components/MoveBranch'
/**
 * Account tab: who the member is, their SACCOs, security, privacy and support.
 * App-wide preferences live in the Settings tab.
 */

import { View, Text, ScrollView, TouchableOpacity, Alert } from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { exploreHref } from '../../lib/navigation'
import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import { useCurrentUser } from '../../store/useAuthStore'
import { useLogout } from '../../hooks/useAuth'
import { useMemberships, useSaccoSwitcher } from '../../hooks/useMembership'
import { getActiveMemberships } from '../../lib/membership'
import { api, nairobiToday } from '@saccosphere/api-client'
import { ASSISTANT_CLEARANCE } from '../../components/AssistantButton'
import { MenuSection, type MenuItem } from '../../components/ui/MenuSection'
import { Badge } from '../../components/ui/Badge'
import { PersonalDetailsToggle } from '../../components/ui/PersonalDetailsToggle'
import { CardBackdrop } from '../../components/ui/CardBackdrop'
import { usePreferencesStore } from '../../store/usePreferencesStore'
import { useTheme } from '../../theme/ThemeProvider'


const getKycLabel = (status?: string, iprsVerified?: boolean) => {
  if (status === 'verified') return iprsVerified ? 'Official Identity Verified' : 'KYC Verified'
  if (status === 'iprs_mismatch') return 'ID Details Mismatch'
  if (status === 'pending_manual') return 'Manual Review Pending'
  if (status === 'iprs_rejected') return 'Identity Verification Failed'
  if (status === 'rejected') return 'KYC Rejected'
  if (status === 'under_review' || status === 'pending') return 'Review in Progress'
  return 'KYC Not Started'
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve((reader.result as string).split(',')[1])
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read file'))
    reader.readAsDataURL(blob)
  })
}

const getKycVariant = (status?: string): any => {
  if (status === 'verified') return 'success'
  if (status === 'rejected' || status === 'iprs_rejected' || status === 'iprs_mismatch') return 'error'
  if (status === 'under_review' || status === 'pending' || status === 'pending_manual') return 'warning'
  return 'neutral'
}

export default function AccountScreen() {
  const { colors: c } = useTheme()
  const insets = useSafeAreaInsets()
  const user = useCurrentUser()
  const { mutate: logout } = useLogout()
  const { data: memberships = [] } = useMemberships()
  const { data: switcherRows } = useSaccoSwitcher()
  const activeMemberships = getActiveMemberships(memberships)
  const { terms } = useMemberFeatures(activeMemberships)

  const initials = user ? `${user.first_name[0]}${user.last_name[0]}` : 'JK'
  const profileBackdrop = usePreferencesStore((s) => s.cardBackdrops.profile)
  const personalDetailsHidden = usePreferencesStore((s) => s.personalDetailsHidden)
  const displayInitials = personalDetailsHidden ? '••' : initials
  const hasProfileBackdrop = Boolean(profileBackdrop)
  const profileTextColor = hasProfileBackdrop ? '#fff' : c.text
  const profileTextMutedColor = hasProfileBackdrop ? 'rgba(255,255,255,0.75)' : c.textMuted
  const displayName = personalDetailsHidden
    ? '••••• •••••'
    : `${user?.first_name ?? ''} ${user?.last_name ?? ''}`.trim()

  const handleDownloadStatements = async () => {
    const startOfYear = `${nairobiToday().slice(0, 4)}-01-01`
    try {
      // Download statements for all active SACCOs, one at a time so the
      // share sheet for one file isn't overlapped by the next download.
      for (const membership of activeMemberships) {
        const { blob, filename } = await api.member.downloadStatementPdf({
          sacco_id: membership.sacco_id,
          from_date: startOfYear,
          to_date: nairobiToday(),
        })

        const base64Data = await blobToBase64(blob)
        const file = new File(Paths.cache, filename)
        if (file.exists) file.delete()
        file.create()
        file.write(base64Data, { encoding: 'base64' })

        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(file.uri)
        } else {
          Alert.alert('Success', `Statement downloaded: ${filename}`)
        }
      }
    } catch (error) {
      console.error('Failed to download statements:', error)
      Alert.alert('Error', 'Failed to download statements. Please try again.')
    }
  }

  const pageItems: MenuItem[] = [
    { icon: 'account', label: 'Personal information', helper: 'Your details and identity documents', action: () => router.push('/(member)/personal-info') },
    { icon: 'lock', label: 'Security', helper: 'Password, biometric login, USSD PIN and trusted devices', action: () => router.push('/(member)/security') },
    { icon: 'security', label: 'Consent & privacy', helper: 'Manage consents, export or delete your data', action: () => router.push('/(member)/privacy') },
    ...(availableApis.legalDocs ? [{ icon: 'scale', label: 'Terms and privacy', helper: 'The terms of use and how your data is looked after', action: () => router.push('/(member)/legal') } as MenuItem] : []),
    { icon: 'file', label: 'Download all statements', helper: 'This year, for every SACCO you belong to', action: handleDownloadStatements },
  ]

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: 'transparent' }} edges={['bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={{ paddingBottom: ASSISTANT_CLEARANCE }}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: 12, backgroundColor: c.bg, borderBottomWidth: 0.5, borderBottomColor: c.border }}>
        <Text style={{ color: c.text, fontSize: 20, fontWeight: '700' }}>Account</Text>
      </View>

      {/* Profile Details card */}
      <CardBackdrop
        slot="profile"
        style={{
          alignItems: 'center',
          paddingVertical: 24,
          marginHorizontal: 14,
          marginTop: 14,
          borderRadius: 16,
          backgroundColor: c.surface,
          borderWidth: hasProfileBackdrop ? 0 : 1,
          borderColor: c.border,
        }}
      >
        <View style={{ width: 72, height: 72, borderRadius: 16, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}>
          <Text style={{ color: c.onAccent, fontSize: 24, fontWeight: '700' }}>{displayInitials}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
          <Text style={{ color: profileTextColor, fontSize: 16, fontWeight: '600' }}>{displayName}</Text>
          <PersonalDetailsToggle size={14} color={profileTextMutedColor} />
        </View>
        <Text style={{ color: profileTextMutedColor, fontSize: 13, marginBottom: 10 }}>
          Joined {user?.created_at ? new Date(user.created_at).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : 'recently'}
        </Text>
        <Badge
          label={getKycLabel(user?.kyc_status, user?.iprs_verified)}
          variant={getKycVariant(user?.kyc_status)}
          size="md"
        />
      </CardBackdrop>

      {/* My SACCOs */}
      <View style={{ backgroundColor: c.surface, marginHorizontal: 14, marginTop: 14, marginBottom: 7, borderRadius: 12, padding: 16, borderWidth: 1, borderColor: c.border }}>
        <Text style={{ color: c.textMuted, fontSize: 13, fontWeight: '600', letterSpacing: 1, marginBottom: 4 }}>MY {terms.organisations.toUpperCase()}</Text>
        {activeMemberships.length > 0 ? (
          activeMemberships.map((membership) => {
            const slug = membership.sacco_slug
            const unread = switcherRows?.find((row) => row.sacco_id === membership.sacco_id)?.unread_notifications ?? 0
            return (
              <View key={membership.id} style={{ paddingVertical: 12, borderBottomWidth: 0.5, borderBottomColor: c.border }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
                  <Text style={{ flex: 1, color: c.text, fontSize: 13, fontWeight: '600' }}>{membership.sacco_name}{membership.home_branch && membership.home_branch.name !== 'Main branch' ? ' · '+membership.home_branch.name : ''}</Text>
                  {unread > 0 && <Badge label={`${unread > 99 ? '99+' : unread} new`} variant="warning" />}
                  <Badge label="Active" variant="success" />
                </View>
                {availableApis.branchTransfers && <MoveBranch sacco={membership.sacco_id} slug={slug} home={membership.home_branch?.id}/>}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  <SaccoAction label="Dashboard" onPress={() => router.push({ pathname: '/sacco/[slug]', params: { slug } })} />
                  <SaccoAction label="Pay" onPress={() => router.push({ pathname: '/sacco/[slug]/pay', params: { slug } })} />
                  <SaccoAction label="Statement" onPress={() => router.push({ pathname: '/sacco/[slug]/statement', params: { slug } })} />
                  <SaccoAction label="Nominees" onPress={() => router.push({ pathname: '/sacco/[slug]/membership/nominees', params: { slug } })} />
                  <ProduceActions sacco={membership.sacco_id} slug={slug} />
                  <SaccoAction label="Leave" onPress={() => router.push({ pathname: '/sacco/[slug]/membership/exit', params: { slug } })} />
                </View>
              </View>
            )
          })
        ) : (
          <Text style={{ color: c.textMuted, fontSize: 13, marginTop: 8 }}>No active SACCOs linked yet.</Text>
        )}
        <TouchableOpacity onPress={() => router.push(exploreHref('saccos'))}>
          <Text style={{ color: c.accent, fontSize: 13, fontWeight: '600', marginTop: 12 }}>+ Link another SACCO</Text>
        </TouchableOpacity>
      </View>

      <MenuSection title="My account" items={pageItems} />
      <MenuSection
        title="Support"
        items={[{ icon: 'support', label: 'Get help', helper: 'Contact your SACCO or SaccoSphere, and common questions', action: () => router.push('/(member)/support') }]}
      />

      {/* Sign out */}
      <TouchableOpacity style={{ marginHorizontal: 14, marginVertical: 14, backgroundColor: 'rgba(239, 68, 68, 0.15)', borderRadius: 12, padding: 16, alignItems: 'center', borderWidth: 1, borderColor: c.danger }} onPress={() => logout(undefined, { onSuccess: () => router.replace('/(auth)/login') })}>
        <Text style={{ color: c.danger, fontSize: 13, fontWeight: '600' }}>Sign out</Text>
      </TouchableOpacity>
    </ScrollView>
    </SafeAreaView>
  )
}

/** "My milk" / "My coffee" / "My overdraft" / "Salary advance" when this SACCO has them switched on, and its fees. */
function ProduceActions({ sacco, slug }: { sacco: string; slug: string }) {
  const { data } = useSaccoCapabilities(sacco)
  return (
    <>
      {availableApis.dairy && moduleOn(data, 'agriculture.dairy') &&
        <SaccoAction label="My milk" onPress={() => router.push({ pathname: '/sacco/[slug]/milk', params: { slug } })} />}
      {availableApis.coffee && moduleOn(data, 'agriculture.coffee') &&
        <SaccoAction label="My coffee" onPress={() => router.push({ pathname: '/sacco/[slug]/coffee', params: { slug } })} />}
      {availableApis.overdrafts && featureState(data, 'OVERDRAFTS').enabled &&
        <SaccoAction label="My overdraft" onPress={() => router.push({ pathname: '/sacco/[slug]/overdraft', params: { slug } })} />}
      {availableApis.myAdvance && featureState(data, 'SALARY_ADVANCES').enabled &&
        <SaccoAction label="Salary advance" onPress={() => router.push({ pathname: '/sacco/[slug]/advance', params: { slug } })} />}
      {availableApis.myDeposits && moduleOn(data, 'finance.voluntary_investment_products') &&
        <SaccoAction label="My fixed deposits" onPress={() => router.push({ pathname: '/sacco/[slug]/deposits', params: { slug } })} />}
      {availableApis.mySweep && featureState(data, 'SALARY_SWEEP').enabled &&
        <SaccoAction label="Salary deductions" onPress={() => router.push({ pathname: '/sacco/[slug]/deductions', params: { slug } })} />}
      {availableApis.fees &&
        <SaccoAction label="Fees and charges" onPress={() => router.push({ pathname: '/sacco/[slug]/fees', params: { slug } })} />}
    </>
  )
}

function SaccoAction({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors: c } = useTheme()
  return (
    <TouchableOpacity
      accessibilityRole="button"
      onPress={onPress}
      style={{ backgroundColor: c.surfaceAlt, borderWidth: 1, borderColor: c.border, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 }}
    >
      <Text style={{ color: c.text, fontSize: 13, fontWeight: '600' }}>{label}</Text>
    </TouchableOpacity>
  )
}
