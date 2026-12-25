import { availableApis } from '@saccosphere/schemas'
import { branches } from '@saccosphere/api-client'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { View, Text, TouchableOpacity, ScrollView, Alert, ActivityIndicator } from 'react-native'
import { useLocalSearchParams, router } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useMembershipApplicationStore } from '../../../../../store/useMembershipApplicationStore'
import { useSubmitMembershipApplication } from '../../../../../hooks/useMembershipApplication'
import { useSaccoConfig } from '../../../../../hooks/useSaccoConfig'
import { useProfile } from '../../../../../hooks/useProfile'
import { DeepSpaceBackground } from '../../../../../components/DeepSpaceBackground'
import { useTheme } from '../../../../../theme/ThemeProvider'
import { hapticSuccess } from '../../../../../lib/haptics'
import { currencyCode } from '@saccosphere/config'

export default function ApplyReviewScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const insets = useSafeAreaInsets()
  const { colors: c } = useTheme()
  const { formData, monthlyContribution, saccoSlug, applicationId, setSubmissionResult } = useMembershipApplicationStore()
  const { data: config, isLoading: isLoadingConfig } = useSaccoConfig(slug ?? '')
  const { data: userProfile } = useProfile()
  const { mutateAsync: submitApplication } = useSubmitMembershipApplication()
  const [branchId, setBranchId] = useState('')
  const branchQuery = useQuery({
    queryKey:['public-branches',saccoSlug], queryFn:()=>branches.publicList(saccoSlug!), enabled:availableApis.branches && !!saccoSlug, retry:false,
  })
  const county = String(formData.county ?? (userProfile as {county?:string})?.county ?? '').trim().toLowerCase()
  const choices = [...(availableApis.branches ? branchQuery.data ?? [] : [])].sort((a,b)=>
    Number(b.county.toLowerCase()===county)-Number(a.county.toLowerCase()===county) || a.name.localeCompare(b.name))
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Already submitted (e.g. member came back to this screen after
  // continuing to the documents step) — submitting again would just hit
  // the backend's "You have already applied to this SACCO" guard.
  const alreadySubmitted = Boolean(applicationId)

  if (isLoadingConfig) {
    return (
      <DeepSpaceBackground>
        <View className="flex-1 items-center justify-center px-8">
          <ActivityIndicator color={c.accent} />
          <Text className="text-xs mt-3" style={{ color: c.textMuted }}>Loading application details...</Text>
        </View>
      </DeepSpaceBackground>
    )
  }

  const saccoName = slug?.toUpperCase() ?? 'SACCO'
  const applicantName =
    `${userProfile?.first_name ?? ''} ${userProfile?.last_name ?? ''}`.trim() || 'Applicant'
  const employment = `${formData.employer ?? 'Employer'} · ${formData.employmentType ?? 'Employment'}`
  const contributionString = `${currencyCode()} ${monthlyContribution.toLocaleString()}`
  const registrationFee = config?.membership.registration_fee_kes
  const shareCapital = config?.membership.min_share_capital_kes
  const minContribution = config?.membership.min_monthly_contribution_kes
  const canSubmit = Boolean(
    saccoSlug &&
    (userProfile?.first_name || userProfile?.last_name) &&
    !!config && monthlyContribution >= (minContribution ?? 0)
  )

  const goToDocuments = () => router.replace(`/(member)/discover/${slug}/apply/documents`)

  const handleSubmit = async () => {
    if (alreadySubmitted) {
      goToDocuments()
      return
    }
    if (!canSubmit || !saccoSlug) return
    setIsSubmitting(true)

    try {
      const result = await submitApplication({
        sacco_slug: saccoSlug,
        branch_id: choices.length > 1 && choices.some(b=>b.id===branchId) ? branchId : undefined,
        form_data: formData,
      })
      setSubmissionResult({ membershipId: result.id, applicationId: result.application_id })
      hapticSuccess()
      goToDocuments()
    } catch (error: unknown) {
      Alert.alert(
        'Submission failed',
        (error as { message?: string })?.message ??
          'Unable to submit application. Please try again.'
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <DeepSpaceBackground>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24, paddingTop: insets.top }}
      >
        {/* Header */}
        <View className="px-4 py-2.5 border-b flex-row items-center mb-4" style={{ borderColor: c.border }}>
          <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back" className="w-7 h-7 rounded-full items-center justify-center" style={{ backgroundColor: c.surface }}>
            <Text className="text-xs" style={{ color: c.textMuted }}>←</Text>
          </TouchableOpacity>
          <View className="ml-2.5">
            <Text className="text-sm font-semibold" style={{ color: c.text }}>Apply — {saccoName}</Text>
            <Text className="text-xs" style={{ color: c.textMuted }}>Step 2 of 3 — Review</Text>
          </View>
        </View>

        {/* Progress bar - step 2 of 3 */}
        <View className="flex-row gap-1 mx-4 mb-1.5">
          <View className="flex-1 h-0.75 rounded" style={{ backgroundColor: c.accent }} />
          <View className="flex-1 h-0.75 rounded" style={{ backgroundColor: c.accent }} />
          <View className="flex-1 h-0.75 rounded" style={{ backgroundColor: c.border }} />
        </View>
        <Text className="text-xs mx-4 mb-4" style={{ color: c.textFaint }}>Step 2 of 3 — Review & confirm</Text>

        {/* Application summary */}
        <View className="mx-4 border rounded-xl p-3.5 mb-2.5" style={{ backgroundColor: c.surface, borderColor: c.border }}>
          <Text className="text-xs font-semibold mb-2" style={{ color: c.text }}>Application summary</Text>
          {[
            { label: 'SACCO', value: saccoName },
            { label: 'Applicant', value: applicantName },
            { label: 'Employment', value: employment },
            { label: 'Monthly contribution', value: contributionString },
            { label: 'Registration fee', value: registrationFee == null ? 'Confirm with SACCO' : `${currencyCode()} ${registrationFee.toLocaleString()} · Due after approval` },
            { label: 'Minimum share capital', value: shareCapital == null ? 'Confirm with SACCO' : `${currencyCode()} ${shareCapital.toLocaleString()}` },
          ].map((row) => (
            <View
              key={row.label}
              className="flex-row justify-between py-2 border-b last:border-b-0"
              style={{ borderColor: c.border }}
            >
              <Text className="text-xs" style={{ color: c.textMuted }}>{row.label}</Text>
              <Text className="text-xs font-semibold" style={{ color: c.text }}>{row.value}</Text>
            </View>
          ))}
        </View>

        {/* What happens next */}
        <View className="mx-4 border rounded-xl p-3.5 mb-2.5" style={{ backgroundColor: c.surface, borderColor: c.border }}>
          <Text className="text-xs font-semibold mb-1.5" style={{ color: c.text }}>Next: documents</Text>
          <Text className="text-xs leading-[19px]" style={{ color: c.textMuted }}>
            After you submit, you&apos;ll confirm your identity documents and can attach any extra ones{' '}
            {saccoName} asks for (like a payslip or bank statement).
          </Text>
        </View>

        {/* Warning alert */}
        <View className="mx-4 rounded-xl p-3 mb-4" style={{ backgroundColor: 'rgba(245, 158, 11, 0.15)', borderWidth: 1, borderColor: 'rgba(245, 158, 11, 0.3)' }}>
          <Text className="text-xs leading-[19px] text-amber-500">
            By submitting you agree to {saccoName}&apos;s{' '}
            <Text className="font-semibold text-amber-400">bylaws and membership terms</Text>. Your monthly
            contribution will begin after approval.
          </Text>
        </View>

        {/* Submit button */}
        {!alreadySubmitted && choices.length > 1 && <View style={{padding:16}}>
          <Text style={{color:c.text,fontWeight:'700'}}>Home branch</Text>
          {[...choices,{id:'',name:'Not sure',county:''}].map(b=><TouchableOpacity key={b.id} accessibilityRole="radio"
            accessibilityState={{checked:branchId===b.id}} disabled={isSubmitting} onPress={()=>setBranchId(b.id)}>
            <Text style={{color:branchId===b.id?c.accent:c.text,paddingVertical:10}}>
              {branchId===b.id?'● ':'○ '}{b.name}{b.county?' · '+b.county:''}
            </Text>
          </TouchableOpacity>)}
        </View>}
        <TouchableOpacity
          className="mx-4 py-3 rounded-xl items-center"
          style={!canSubmit && !alreadySubmitted ? { backgroundColor: c.surface } : { backgroundColor: c.accent }}
          onPress={handleSubmit}
          disabled={(!canSubmit && !alreadySubmitted) || isSubmitting}
        >
          {isSubmitting ? (
            <ActivityIndicator color={c.onAccent} />
          ) : (
            <Text
              className="text-xs font-semibold"
              style={{ color: !canSubmit && !alreadySubmitted ? c.textFaint : c.onAccent }}
            >
              {alreadySubmitted ? 'Continue to documents →' : 'Submit application'}
            </Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </DeepSpaceBackground>
  )
}
