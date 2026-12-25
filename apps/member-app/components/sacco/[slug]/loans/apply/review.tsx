import { useEffect } from 'react'
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native'
import { useLocalSearchParams, router } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useLoanApplicationStore } from '../../../../../store/useLoanApplicationStore'
import { useSaccoConfig } from '../../../../../hooks/useSaccoConfig'
import { useQuery } from '@tanstack/react-query'
import { api } from '@saccosphere/api-client'
import { DeepSpaceBackground } from '../../../../DeepSpaceBackground'
import { useTheme } from '../../../../../theme/ThemeProvider'
import { currencyCode } from '@saccosphere/config'

export default function LoanReview() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const insets = useSafeAreaInsets()
  const { colors: c } = useTheme()
  const { step1, loanId } = useLoanApplicationStore()
  const { data: config } = useSaccoConfig(slug)

  useEffect(() => {
    if (!step1 || !loanId) {
      router.replace({ pathname: '/sacco/[slug]/loans/apply', params: { slug } })
    }
  }, [step1, loanId, slug])

  const { data: externalGuarantors, isLoading: isExternalLoading } = useQuery({
    queryKey: ['externalGuarantors', loanId],
    queryFn: () => api.loans.getExternalGuarantors(loanId!),
    enabled: !!loanId,
  })

  if (!step1 || !loanId) return null

  const selectedProduct = config?.loan_products.find(p => p.key === step1.loan_product_key)
  const interestRate = selectedProduct?.interest_rate_pct ?? 12
  const monthlyRate = interestRate / 100 / 12
  const n = step1.period_months
  const instalment = monthlyRate > 0
    ? (step1.amount_requested * monthlyRate * Math.pow(1 + monthlyRate, n)) / (Math.pow(1 + monthlyRate, n) - 1)
    : step1.amount_requested / n
  const processingFee = selectedProduct?.processing_fee_pct ?? 0
  const processingFeeAmount = (step1.amount_requested * processingFee) / 100

  const handleConfirm = () => {
    router.replace({ pathname: '/sacco/[slug]/loans/apply/success', params: { slug, ref: loanId } })
  }

  return (
    <DeepSpaceBackground>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40, paddingTop: insets.top }}
      >
        <View className="flex-row items-center mb-6">
          <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back" className="mr-3">
            <Text className="text-lg" style={{ color: c.textMuted }}>←</Text>
          </TouchableOpacity>
          <View>
            <Text className="text-xl font-bold" style={{ color: c.text }}>Final Review</Text>
            <Text className="text-[12px] font-bold uppercase tracking-wider" style={{ color: c.textFaint }}>Step 3 of 3 - Verify details</Text>
          </View>
        </View>

        <View className="flex-row gap-2 mb-6">
          <View className="flex-1 h-1 rounded-full" style={{ backgroundColor: c.accent }} />
          <View className="flex-1 h-1 rounded-full" style={{ backgroundColor: c.accent }} />
          <View className="flex-1 h-1 rounded-full" style={{ backgroundColor: c.accent }} />
        </View>

        <View className="border rounded-2xl p-5 mb-4" style={{ backgroundColor: c.surface, borderColor: c.border }}>
          <Text className="text-sm font-bold mb-3" style={{ color: c.text }}>Loan Summary</Text>
          {[
            { label: 'Loan type', value: selectedProduct?.label ?? step1.loan_product_key },
            { label: 'Amount', value: `${currencyCode()} ${step1.amount_requested.toLocaleString()}` },
            { label: 'Period', value: `${step1.period_months} months` },
            { label: `Interest rate`, value: `${interestRate}% p.a.` },
            { label: 'Monthly payment', value: `${currencyCode()} ${instalment.toLocaleString('en-KE', { maximumFractionDigits: 0 })}`, highlight: true },
            { label: 'Total repayable', value: `${currencyCode()} ${(instalment * n).toLocaleString('en-KE', { maximumFractionDigits: 0 })}` },
            { label: 'Processing fee', value: processingFee > 0 ? `${currencyCode()} ${processingFeeAmount.toLocaleString('en-KE', { maximumFractionDigits: 0 })}` : 'Waived' },
            { label: 'Disbursement to', value: step1.disbursement_method === 'mpesa' ? 'M-Pesa' : step1.disbursement_method },
          ].map((row, i, arr) => (
            <View
              key={row.label}
              className="flex-row justify-between items-center py-2.5"
              style={i !== arr.length - 1 ? { borderBottomWidth: 1, borderBottomColor: c.border } : undefined}
            >
              <Text className="text-xs" style={{ color: c.textMuted }}>{row.label}</Text>
              <Text className={`text-xs font-bold ${row.highlight ? 'text-mint-400' : ''}`} style={!row.highlight ? { color: c.text } : undefined}>{row.value}</Text>
            </View>
          ))}
        </View>

        <View className="border rounded-2xl p-5 mb-6" style={{ backgroundColor: c.surface, borderColor: c.border }}>
          <Text className="text-sm font-bold mb-3" style={{ color: c.text }}>Guarantors</Text>
          {isExternalLoading ? (
            <ActivityIndicator color={c.accent} />
          ) : (
            externalGuarantors && externalGuarantors.length > 0 ? (
              externalGuarantors.map((g: any, index: number) => (
                <View key={index} className="flex-row justify-between items-center py-2.5 border-b last:border-b-0" style={{ borderColor: c.border }}>
                  <Text className="text-xs" style={{ color: c.textMuted }}>{g.full_name || g.guarantor_name}</Text>
                  <Text className="text-[12px] font-bold uppercase" style={{ color: c.accent }}>External</Text>
                </View>
              ))
            ) : (
              <Text className="text-xs leading-[20px]" style={{ color: c.textFaint }}>
                Guarantor requests will be sent upon confirmation. They must approve before the loan is disbursed.
              </Text>
            )
          )}
        </View>

        <View className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-4 mb-8">
          <Text className="text-amber-200 text-xs leading-[20px]">
            By confirming, you finalise this application. Your SACCO will review it after all guarantors have confirmed.
          </Text>
        </View>

        <TouchableOpacity className="rounded-2xl p-4 items-center" style={{ backgroundColor: c.accent }} onPress={handleConfirm}>
          <Text className="text-sm font-bold uppercase tracking-wider" style={{ color: c.onAccent }}>Confirm & Submit application</Text>
        </TouchableOpacity>

        <TouchableOpacity className="mt-6 items-center" onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back">
          <Text className="text-[12px] font-bold uppercase tracking-widest" style={{ color: c.textFaint }}>Back to Guarantors</Text>
        </TouchableOpacity>
      </ScrollView>
    </DeepSpaceBackground>
  )
}

