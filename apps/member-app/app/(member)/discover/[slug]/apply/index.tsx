import { useEffect, useState } from 'react'
import { View, Text, TouchableOpacity, ScrollView, TextInput, ActivityIndicator } from 'react-native'
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import { useLocalSearchParams, router } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useMembershipApplicationStore } from '../../../../../store/useMembershipApplicationStore'
import { useSaccoConfig } from '../../../../../hooks/useSaccoConfig'
import { useProfile } from '../../../../../hooks/useProfile'
import type { AdditionalField } from '@saccosphere/schemas'
import { DeepSpaceBackground } from '../../../../../components/DeepSpaceBackground'
import { useTheme } from '../../../../../theme/ThemeProvider'
import { usePreferencesStore } from '../../../../../store/usePreferencesStore'
import { PersonalDetailsToggle } from '../../../../../components/ui/PersonalDetailsToggle'
import { currencyCode } from '@saccosphere/config'

export default function ApplyStep1Screen() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const insets = useSafeAreaInsets()
  const { colors: c } = useTheme()

  const {
    saccoSlug: storedSaccoSlug,
    setSacco,
    setFormData,
    setMonthlyContribution,
    formData,
    monthlyContribution,
    reset: resetApplicationStore,
  } = useMembershipApplicationStore()

  const { data: config, isLoading: isLoadingConfig } = useSaccoConfig(slug ?? '')
  const { data: userProfile } = useProfile()
  const personalDetailsHidden = usePreferencesStore((s) => s.personalDetailsHidden)

  // Standard employment fields (from backend SaccoApplication model)
  const [employer, setEmployer] = useState<string>(
    (formData.employer as string) ?? ''
  )
  const [employmentType, setEmploymentType] = useState<string>(
    (formData.employmentType as string) ?? 'Employed — salaried'
  )
  const [monthlyIncome, setMonthlyIncome] = useState<string>(
    (formData.monthlyIncome as string) ?? ''
  )

  // SACCO-driven dynamic values
  const [contribution, setContribution] = useState<string>(
    monthlyContribution ? String(monthlyContribution) : ''
  )
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, string>>(
    (formData.customFields as Record<string, string>) ?? {}
  )

  useEffect(() => {
    if (!slug) return
    // Starting a fresh application for a different SACCO than whatever was
    // last in progress — clear stale form data / uploaded-document state
    // rather than carrying it into this application by mistake.
    if (storedSaccoSlug && storedSaccoSlug !== slug) {
      resetApplicationStore()
    }
    setSacco(slug)
    // Only re-run when the slug itself changes — reading storedSaccoSlug at
    // effect-run time (not as a dependency) avoids re-triggering right after
    // setSacco/reset update it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, setSacco, resetApplicationStore])

  const handleCustomFieldChange = (fieldKey: string, value: string) => {
    setCustomFieldValues((prev) => ({ ...prev, [fieldKey]: value }))
  }

  const employmentOptions = [
    'Employed — salaried',
    'Self employed',
    'Business owner',
    'Unemployed',
    'Retired',
    'Student',
  ]

  if (isLoadingConfig) {
    return (
      <DeepSpaceBackground>
        <View className="flex-1 items-center justify-center px-8">
          <ActivityIndicator color={c.accent} />
          <Text className="text-xs mt-3" style={{ color: c.textMuted }}>Loading form fields...</Text>
        </View>
      </DeepSpaceBackground>
    )
  }

  const saccoName = slug?.toUpperCase() ?? 'SACCO'
  const contributionNumber = Number(contribution.replace(/[^0-9]/g, ''))
  const incomeNumber = Number(monthlyIncome.replace(/[^0-9]/g, ''))
  const minContribution = config?.membership.min_monthly_contribution_kes

  const requiredCustomFieldsValid =
    config?.membership.additional_fields
      .filter((field) => field.required)
      .every((field) => {
        // The backend rejects any FILE-type custom field answer outright
        // (there is no upload path for these) — never block submission on
        // a required field the member has no way to complete.
        if (field.type === 'file') return true
        const value = customFieldValues[field.key]
        if (field.type === 'number') {
          const numValue = Number(value?.replace(/[^0-9]/g, '') || 0)
          return numValue >= (field.min ?? 0)
        }
        return Boolean(value?.trim())
      }) ?? true

  const canContinue =
    Boolean(employer && employmentType && incomeNumber >= 0) &&
    !!config && !!contribution.trim() && contributionNumber >= (minContribution ?? 0) &&
    requiredCustomFieldsValid

  const handleContinue = () => {
    setFormData({
      ...formData,
      employer,
      employmentType,
      monthlyIncome,
      customFields: customFieldValues,
    })
    setMonthlyContribution(contributionNumber)
    router.push(`/(member)/discover/${slug}/apply/review`)
  }

  return (
    <DeepSpaceBackground>
      <KeyboardAwareScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24, paddingTop: insets.top }}
        keyboardShouldPersistTaps="handled"
        bottomOffset={24}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View className="px-4 py-2.5 border-b flex-row items-center mb-4" style={{ borderColor: c.border }}>
          <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back" className="w-7 h-7 rounded-full items-center justify-center" style={{ backgroundColor: c.surface }}>
            <Text className="text-xs" style={{ color: c.textMuted }}>←</Text>
          </TouchableOpacity>
          <View className="ml-2.5">
            <Text className="text-sm font-semibold" style={{ color: c.text }}>Apply — {saccoName}</Text>
            <Text className="text-xs" style={{ color: c.textMuted }}>Membership application</Text>
          </View>
        </View>

        {/* Progress bar - step 1 of 3 */}
        <View className="flex-row gap-1 mx-4 mb-1.5">
          <View className="flex-1 h-0.75 rounded" style={{ backgroundColor: c.accent }} />
          <View className="flex-1 h-0.75 rounded" style={{ backgroundColor: c.border }} />
          <View className="flex-1 h-0.75 rounded" style={{ backgroundColor: c.border }} />
        </View>
        <Text className="text-xs mx-4 mb-4" style={{ color: c.textFaint }}>Step 1 of 3 — Application details</Text>

        {/* User info from KYC - read only */}
        <View className="mx-4 mb-4 rounded-xl p-3 flex-row items-start justify-between" style={{ backgroundColor: c.surface, borderLeftWidth: 3, borderLeftColor: c.accent }}>
          <View style={{ flex: 1 }}>
            <Text className="text-xs leading-[19px]" style={{ color: c.text }}>
              Applying as: {personalDetailsHidden ? '••••• •••••' : `${userProfile?.first_name} ${userProfile?.last_name}`}
            </Text>
            <Text className="text-xs mt-1" style={{ color: c.textMuted }}>
              {personalDetailsHidden
                ? 'ID: •••••••• · Phone: ••••••••••'
                : `ID: ${userProfile?.national_id || 'Not verified'} · Phone: ${userProfile?.phone_number || 'Not verified'}`}
            </Text>
          </View>
          <PersonalDetailsToggle size={14} color={c.textMuted} style={{ marginLeft: 8 }} />
        </View>

        {/* Employment fields (standard backend fields) */}
        <View className="mx-4 mb-3">
          <Text className="text-xs font-medium mb-1" style={{ color: c.textMuted }}>Employer / Business</Text>
          <TextInput
            className="rounded-xl p-2.5 text-xs border"
            style={{ backgroundColor: c.surface, color: c.text, borderColor: c.border }}
            value={employer}
            onChangeText={setEmployer}
            placeholder="e.g. Safaricom Ltd"
            placeholderTextColor={c.textFaint}
          />
        </View>

        <View className="mx-4 mb-3">
          <Text className="text-xs font-medium mb-1" style={{ color: c.textMuted }}>Employment type</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row gap-2">
            {employmentOptions.map((option) => (
              <TouchableOpacity
                key={option}
                className="px-3 py-2 rounded-lg border"
                style={employmentType === option ? { backgroundColor: c.accent, borderColor: c.accent } : { backgroundColor: c.surface, borderColor: c.border }}
                onPress={() => setEmploymentType(option)}
              >
                <Text
                  className="text-xs"
                  style={{ color: employmentType === option ? c.onAccent : c.textMuted }}
                >
                  {option}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <View className="mx-4 mb-4">
          <Text className="text-xs font-medium mb-1" style={{ color: c.textMuted }}>Gross monthly income ({currencyCode()})</Text>
          <TextInput
            className="border rounded-xl p-2.5 text-xs"
            style={{ backgroundColor: c.surface, borderColor: c.border, color: c.text }}
            value={monthlyIncome}
            onChangeText={setMonthlyIncome}
            placeholder="85,000"
            placeholderTextColor={c.textFaint}
            keyboardType="numeric"
          />
        </View>

        {/* Dynamic custom fields from sacco config */}
        {config?.membership.additional_fields.map((field: AdditionalField) => (
          <View key={field.key} className="mx-4 mb-3">
            <Text className="text-xs font-medium mb-1" style={{ color: c.textMuted }}>
              {field.label}
              {field.required && <Text style={{ color: c.danger }}> *</Text>}
            </Text>

            {field.type === 'select' && field.options ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row gap-2">
                {field.options.map((option) => (
                  <TouchableOpacity
                    key={option}
                    className="px-3 py-2 rounded-lg border"
                    style={customFieldValues[field.key] === option ? { backgroundColor: c.accent, borderColor: c.accent } : { backgroundColor: c.surface, borderColor: c.border }}
                    onPress={() => handleCustomFieldChange(field.key, option)}
                  >
                    <Text
                      className="text-xs"
                      style={{ color: customFieldValues[field.key] === option ? c.onAccent : c.textMuted }}
                    >
                      {option}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            ) : field.type === 'textarea' ? (
              <TextInput
                className="border rounded-xl p-2.5 text-xs min-h-[80px]"
                style={{ backgroundColor: c.surface, borderColor: c.border, color: c.text }}
                value={customFieldValues[field.key] ?? ''}
                onChangeText={(value) => handleCustomFieldChange(field.key, value)}
                placeholder={field.placeholder ?? ''}
                placeholderTextColor={c.textFaint}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
              />
            ) : field.type === 'file' ? (
              // The backend has no upload path for custom-field file
              // answers and rejects any value submitted for one — show
              // this honestly rather than a text box that can never work.
              <View className="border rounded-xl p-2.5" style={{ backgroundColor: c.surfaceAlt, borderColor: c.border }}>
                <Text className="text-xs" style={{ color: c.textFaint }}>
                  Not supported yet — contact {saccoName} directly for this.
                </Text>
              </View>
            ) : (
              <TextInput
                className="border rounded-xl p-2.5 text-xs"
                style={{ backgroundColor: c.surface, borderColor: c.border, color: c.text }}
                value={customFieldValues[field.key] ?? ''}
                onChangeText={(value) => handleCustomFieldChange(field.key, value)}
                placeholder={field.placeholder ?? ''}
                placeholderTextColor={c.textFaint}
                keyboardType={
                  field.type === 'number' || field.type === 'phone' ? 'numeric' : 'default'
                }
              />
            )}

            {field.hint && <Text className="text-xs mt-1" style={{ color: c.textFaint }}>{field.hint}</Text>}
          </View>
        ))}

        <View className="mx-4 mb-4">
          <Text className="text-xs font-medium mb-1" style={{ color: c.textMuted }}>
            Monthly contribution {minContribution == null ? '' : `(min ${currencyCode()} ` + minContribution.toLocaleString() + ')'}
          </Text>
          <TextInput
            className="border rounded-xl p-2.5 text-xs"
            style={{ backgroundColor: c.surface, borderColor: c.border, color: c.text }}
            value={contribution}
            onChangeText={setContribution}
            placeholder="3,000"
            placeholderTextColor={c.textFaint}
            keyboardType="numeric"
          />
          <Text className="text-xs mt-1.5" style={{ color: c.accent }}>
            {config?.contributions.deduction_day ? 'Monthly contribution day · ' + config.contributions.deduction_day : 'Confirm the payment schedule with your SACCO.'}
          </Text>
        </View>

        {/* Continue button */}
        <TouchableOpacity
          className="mx-4 py-3 rounded-xl items-center"
          style={!canContinue ? { backgroundColor: c.surface } : { backgroundColor: c.accent }}
          onPress={handleContinue}
          disabled={!canContinue}
        >
          <Text className="text-xs font-semibold" style={{ color: !canContinue ? c.textFaint : c.onAccent }}>
            Continue →
          </Text>
        </TouchableOpacity>
      </KeyboardAwareScrollView>
    </DeepSpaceBackground>
  )
}

