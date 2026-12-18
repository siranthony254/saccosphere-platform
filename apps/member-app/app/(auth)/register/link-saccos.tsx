import { useMemo, useState } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native'
import { router } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { KeyboardAwareScreen } from '../../../components/ui/KeyboardAwareScreen'
import { api } from '@saccosphere/api-client'
import { useRegistrationStore } from '../../../store/useRegistrationStore'
import { useSaccos } from '../../../hooks/useSaccos'
import { useIsAuthenticated } from '../../../store/useAuthStore'
import { useLinkMembership } from '../../../hooks/useLinkMembership'
import { useMemberships } from '../../../hooks/useMembership'
import { useRegister, useGoogleAuth } from '../../../hooks/useAuth'
import { Icon } from '../../../components/ui/Icon'
import { useTheme } from '../../../theme/ThemeProvider'
import { getApiErrorMessage } from '../../../lib/apiErrorMessage'

// Fixed gutter: screens sit in a phone-width column on web (app/_layout.tsx),
// so there is no need to measure the window (a one-time module-level
// Dimensions read was stale on web and sized to the full desktop width).
const PADDING_H = 20

// Uploads whichever KYC document(s) the user actually captured in
// register/kyc.tsx — exactly one of (id_front + id_back), passport, or
// huduma is populated, depending on the document type they chose.
async function uploadCapturedKycDocuments(
  kycDocuments: ReturnType<typeof useRegistrationStore.getState>['kycDocuments']
) {
  const uploads: Promise<unknown>[] = []
  if (kycDocuments.id_front) {
    uploads.push(api.kyc.uploadDocument({ document_type: 'id_front', file: kycDocuments.id_front }))
  }
  if (kycDocuments.id_back) {
    uploads.push(api.kyc.uploadDocument({ document_type: 'id_back', file: kycDocuments.id_back }))
  }
  if (kycDocuments.passport) {
    uploads.push(api.kyc.uploadDocument({ document_type: 'passport', file: kycDocuments.passport }))
  }
  if (kycDocuments.huduma) {
    uploads.push(api.kyc.uploadDocument({ document_type: 'huduma', file: kycDocuments.huduma }))
  }
  if (uploads.length === 0) return
  await Promise.all(uploads)
}

export default function LinkSaccos() {
  const { colors: c } = useTheme()
  const insets = useSafeAreaInsets()
  const [search, setSearch] = useState('')
  const {
    step1,
    kycDocuments,
    setLinkedSaccos,
    selectedSaccoSlug: selectedSlugFromStore,
    setSelectedSaccoSlug,
    reset: resetRegistrationStore,
  } = useRegistrationStore()
  const [selected, setSelected] = useState<string[]>(
    selectedSlugFromStore ? [selectedSlugFromStore] : []
  )
  const { data: saccos = [], isLoading: saccosLoading } = useSaccos({
    search: search || undefined,
  })
  const { mutateAsync: register, isPending: isRegistering } = useRegister()
  const { mutateAsync: googleAuth, isPending: isGooglePending } = useGoogleAuth()
  const { mutate: linkMembership, isPending: isLinkPending } = useLinkMembership()
  const isAuthenticated = useIsAuthenticated()
  const { data: memberships = [], refetch: refetchMemberships } = useMemberships()

  // Merge already-membership data into results for lookup
  const existingSlugs = useMemo(
    () => new Set(memberships.map((m) => m.sacco_slug)),
    [memberships]
  )

  const toggle = (slug: string) => {
    setSelected((prev) => (prev.includes(slug) ? [] : [slug]))
  }

  // `selected` is the single source of truth once the screen has mounted —
  // it's seeded from selectedSlugFromStore above, but must not keep falling
  // back to that store value afterward, or untoggling a preselected SACCO in
  // the list below would have no effect on what actually gets submitted.
  const selectedSaccoSlug = selected[0] ?? null

  const routeAfterRegister = async () => {
    const slug = selectedSaccoSlug
    if (!slug) {
      router.replace('/(member)')
      return
    }

    try {
      const { data: myMemberships } = await refetchMemberships()
      const list = myMemberships || []
      const existingMembership = list.find((m) => m.sacco_slug === slug)
      if (existingMembership) {
        setLinkedSaccos([slug])
        router.replace('/(member)')
      } else {
        router.push(`/(member)/discover/${slug}/apply`)
      }
    } catch {
      router.push('/(auth)/register/success')
    }
  }

  const handleFinish = async () => {
    if (!step1) {
      Alert.alert('Missing information', 'Registration data is missing. Please start again.')
      router.replace('/(auth)/register')
      return
    }

    try {
      // 1. PERFORM REGISTRATION (ONLY AT THIS FINAL STEP)
      if (!isAuthenticated) {
        if (step1.google_id_token) {
          await googleAuth({ id_token: step1.google_id_token, flow: 'signup' })
        } else {
          await register(step1)
        }
      }

      // 2. SUBMIT ID NUMBER (REQUIRED BEFORE DOCUMENT UPLOAD)
      const { idNumber, dateOfBirth } = useRegistrationStore.getState()
      if (idNumber && dateOfBirth) {
        try {
          await api.kyc.submitId({ id_number: idNumber, date_of_birth: dateOfBirth })
        } catch (idErr) {
          console.warn('ID submission failed', idErr)
          // Continue anyway, documents might still work if record exists
        }
      }

      // 3. UPLOAD KYC DOCUMENTS
      try {
        await uploadCapturedKycDocuments(kycDocuments)
      } catch (kycErr) {
        console.warn('KYC upload failed after registration', kycErr)
        // We don't block completion if KYC upload fails,
        // user can re-upload in settings.
      }

      // 3. PROCEED TO LINK SACCO OR DASHBOARD
      setLinkedSaccos(selected)

      if (selected.length > 0 && selected[0]) {
        linkMembership(
          { sacco_slug: selected[0] },
          {
            onSuccess: () => {
              resetRegistrationStore()
              router.replace('/(member)')
            },
            onError: () => routeAfterRegister(),
          }
        )
      } else {
        await routeAfterRegister()
        resetRegistrationStore()
      }
    } catch (err) {
      Alert.alert('Setup failed', getApiErrorMessage(err, 'Unable to complete account setup.'))
    }
  }

  const handleContinueWithoutSacco = async () => {
    if (!step1) {
      router.replace('/(member)')
      return
    }

    try {
      if (!isAuthenticated) {
        if (step1.google_id_token) {
          await googleAuth({ id_token: step1.google_id_token, flow: 'signup' })
        } else {
          await register(step1)
        }
      }

      // Upload KYC even if skipping SACCO link
      uploadCapturedKycDocuments(kycDocuments).catch((kycErr) =>
        console.warn('KYC upload failed after registration', kycErr)
      )

      setSelected([])
      setSelectedSaccoSlug(null)
      setLinkedSaccos([])
      resetRegistrationStore()
      router.replace('/(member)')
    } catch (err) {
      Alert.alert('Setup failed', getApiErrorMessage(err, 'Unable to complete account setup.'))
    }
  }

  const pending = isLinkPending || isRegistering || isGooglePending

  return (
    <KeyboardAwareScreen
      contentContainerStyle={{
        paddingHorizontal: PADDING_H,
        paddingBottom: insets.bottom + 20,
        paddingTop: insets.top + 20,
      }}
    >

      {/* Step progress bar */}
      <View className="flex-row gap-1 mb-1.5">
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            className="flex-1 h-0.5 rounded"
            style={{ backgroundColor: i < 4 ? c.accent : c.border }}
          />
        ))}
      </View>
      <Text className="text-xs mb-3" style={{ color: c.textMuted }}>
        Step 4 of 4 — Link your SACCOs
      </Text>

      {/* Brand */}
      <Text
        className="text-sm font-bold mb-4"
        style={{ color: c.accent, fontFamily: 'Fraunces_700Bold' }}
      >
        SaccoSphere
      </Text>

      {/* Heading */}
      <Text className="text-base font-bold mb-1" style={{ color: c.text }}>
        Which SACCOs are you a member of?
      </Text>
      <Text className="text-xs mb-4" style={{ color: c.textMuted, lineHeight: 18 }}>
        Select all that apply. You can add more later.
      </Text>

      {/* Search */}
      <View
        className="flex-row items-center border rounded-xl px-3 mb-3"
        style={{ borderColor: c.border, backgroundColor: c.surface }}
      >
        <Icon name="search" size={16} color={c.textMuted} />
        <TextInput
          className="flex-1 text-sm ml-2 py-3"
          style={{ color: c.text }}
          value={search}
          onChangeText={setSearch}
          placeholder={`Search ${saccos.length} SACCOs...`}
          placeholderTextColor={c.textMuted}
        />
      </View>

      {/* SACCO list */}
      {saccosLoading ? (
        <View className="py-8 items-center">
          <Text className="text-xs" style={{ color: c.textMuted }}>
            Loading SACCOs...
          </Text>
        </View>
      ) : (
        saccos.map((sacco) => {
          const isSelected = selected.includes(sacco.slug)
          const isAlreadyLinked = existingSlugs.has(sacco.slug)
          return (
            <TouchableOpacity
              key={sacco.id}
              className="flex-row items-center p-3 rounded-xl mb-2"
              style={{
                backgroundColor: isSelected ? 'rgba(16, 185, 129, 0.15)' : c.surface,
                borderWidth: isSelected ? 1.5 : 1,
                borderColor: isSelected ? c.success : c.border,
                opacity: isAlreadyLinked ? 0.6 : 1,
              }}
              onPress={() => toggle(sacco.slug)}
              disabled={isAlreadyLinked}
            >
              <View
                className="w-10 h-10 rounded-xl items-center justify-center"
                style={{ backgroundColor: sacco.color || c.accent }}
              >
                <Text className="text-white text-xs font-bold">
                  {sacco.initials || 'SA'}
                </Text>
              </View>
              <View className="flex-1 ml-3">
                <Text className="text-xs font-semibold" style={{ color: c.text }}>{sacco.name}</Text>
                <Text className="text-xs mt-0.5" style={{ color: c.textMuted }}>
                  {sacco.sector}
                  {isAlreadyLinked ? ' · Already linked' : ''}
                </Text>
              </View>
              {isSelected && (
                <Icon name="check" size={16} color={c.success} />
              )}
              {!isSelected && (
                <View
                  className="w-4 h-4 rounded-full"
                  style={{
                    borderWidth: 2,
                    borderColor: c.border,
                  }}
                />
              )}
            </TouchableOpacity>
          )
        })
      )}

      {/* Finish */}
      <TouchableOpacity
        className="rounded-xl py-3.5 items-center mb-2"
        style={{ backgroundColor: c.accent, opacity: pending || !step1 ? 0.6 : 1 }}
        onPress={handleFinish}
        disabled={pending || !step1}
      >
        {pending ? (
          <ActivityIndicator color={c.onAccent} />
        ) : (
          <Text className="text-xs font-semibold" style={{ color: c.onAccent }}>Finish setup →</Text>
        )}
      </TouchableOpacity>

      {/* Skip */}
      <TouchableOpacity
        onPress={handleContinueWithoutSacco}
        className="rounded-xl py-3 border items-center mb-3"
        style={{
          borderColor: c.border,
          backgroundColor: c.surface,
        }}
        disabled={pending || !step1}
      >
        <Text className="text-xs font-semibold" style={{ color: c.text }}>
          Not in a SACCO yet? Browse & join
        </Text>
        <Text className="text-xs mt-1" style={{ color: c.textMuted }}>
          Your account will work without a linked SACCO
        </Text>
      </TouchableOpacity>
    </KeyboardAwareScreen>
  )
}
