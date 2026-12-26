import { useMemo, useState } from 'react'
import { ActivityIndicator, Alert, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import { router, useLocalSearchParams } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useQuery } from '@tanstack/react-query'
import { api } from '@saccosphere/api-client'
import { useLoans, useRepaymentSchedule } from '../../../hooks/useLoans'
import { useInitiatePayment, useFeePreview } from '../../../hooks/usePayment'
import { useMembershipBySacco } from '../../../hooks/useMembership'
import { useSaccoConfig } from '../../../hooks/useSaccoConfig'
import { useCurrentUser } from '../../../store/useAuthStore'
import PaymentMethodSelector from '../../payments/PaymentMethodSelector'
import PaymentSuccessScreen from '../../payments/PaymentSuccessScreen'
import PaymentProcessingScreen from '../../payments/PaymentProcessingScreen'
import { DeepSpaceBackground } from '../../DeepSpaceBackground'
import { useTheme } from '../../../theme/ThemeProvider'
import { currencyCode } from '@saccosphere/config'
import { useSlugOrgWords } from '../../../hooks/useOrgWords'


export default function PayScreen() {
  const { colors: c } = useTheme()
  const { slug, type, loanId, step } = useLocalSearchParams<{ slug: string; type?: string; loanId?: string; step?: string }>()
  const { say } = useSlugOrgWords(slug)
  const insets = useSafeAreaInsets()
  const isRepayment = type === 'repayment'
  const { data: membership, isLoading: membershipLoading } = useMembershipBySacco(slug)
  const { data: config } = useSaccoConfig(slug)
  const { data: loans = [], isLoading: loadingLoans } = useLoans({ sacco: slug })
  const savingsQuery = useQuery({
    queryKey: ['savings', slug, membership?.sacco_id],
    queryFn: () => api.savings.list({ sacco: membership?.sacco_id ?? slug, status: 'active' }),
    enabled: Boolean(membership?.sacco_id || slug),
    staleTime: 60_000,
    gcTime: 300_000,
  })
  const { mutate: initiatePayment, isPending } = useInitiatePayment()
  const user = useCurrentUser()
  const selectedLoan = useMemo(() => loans.find((loan) => loan.id === loanId) ?? null, [loanId, loans])
  const schedule = useRepaymentSchedule(isRepayment && selectedLoan && ['active','disbursed','defaulted'].includes(selectedLoan.status)
    ? selectedLoan.id : undefined)
  const next = schedule.data?.next
  const defaultAmount = isRepayment ? next?.amount : membership?.monthly_contribution
  const [enteredAmount, setAmount] = useState<string | null>(null)
  const amount = enteredAmount ?? (defaultAmount ? String(defaultAmount) : '')
  const [methodStep, setMethodStep] = useState<'amount' | 'method' | 'bank' | 'processing' | 'success'>(
    step === 'method' && !isRepayment ? 'method' : 'amount'
  )
  const [receipt, setReceipt] = useState<{ checkout: string; transaction?: string; amount: number; gross: number } | null>(null)
  const [unconfirmed, setUnconfirmed] = useState(false)
  const [checkoutRequestId, setCheckoutRequestId] = useState<string | null>(null)

  const numericAmount = /^\d+(?:\.\d{1,2})?$/.test(amount.trim()) ? Number(amount) : 0
  const validRepayment = !isRepayment || (!!next && !schedule.isError && numericAmount <= (schedule.data?.remaining ?? 0))
  // Real, backend-computed fee (SaccoInvoiceFeeCalculator) - null (not a
  // guessed flat rate) until it loads, so nothing shows a fee/total that
  // could differ from what the member is actually charged.
  const { data: feePreview } = useFeePreview({ type: isRepayment ? 'repayment' : 'deposit', amount: numericAmount })
  const platformFee = feePreview ? feePreview.platform_fee : null
  const grossCharge = feePreview ? Math.round(feePreview.gross_amount) : null
  const saccoName = membership?.sacco_name ?? selectedLoan?.sacco_name ?? slug
  const registeredPhoneNumber = user?.phone_number ?? user?.phone ?? ''
  const [phoneNumber, setPhoneNumber] = useState(registeredPhoneNumber)
  const primarySaving = savingsQuery.data?.[0]
  // The only way a Saving account gets created is a SACCO admin explicitly
  // opening one (there's no self-service or auto-open-on-approval path) -
  // a member approved but not yet given an account has no saving_id to pay
  // into at all, which the backend requires for every deposit.
  const hasNoSavingsAccount = !isRepayment && !savingsQuery.isLoading && !primarySaving
  const acceptedMethods = config?.payments?.accepted_methods ?? ['mpesa', 'bank_transfer']
  const acceptsMpesa = acceptedMethods.some(m => String(m).toLowerCase() === 'mpesa')
  const acceptsBank = acceptedMethods.some(m => String(m).toLowerCase() === 'bank_transfer')

  const title = isRepayment ? 'Pay loan' : 'Contribute'
  const subtitle = isRepayment
    ? `Pay ${selectedLoan?.loan_product_label ?? 'your loan'} at ${saccoName}`
    : `Add savings to ${saccoName}`

  const handleMpesa = () => {
    if (!acceptsMpesa) {
      Alert.alert('M-Pesa unavailable', `${saccoName} is not accepting M-Pesa payments right now.`)
      return
    }
    if (!membership?.sacco_id) {
      Alert.alert('Loading', say('Please wait while we load your SACCO details.'))
      return
    }
    if (!phoneNumber) {
      Alert.alert('Phone number missing', 'Add a phone number to your profile before paying with M-Pesa.')
      return
    }
    if (!validRepayment || !feePreview) return Alert.alert('Check payment details', 'Review the repayment schedule and fees first.')
    if (!numericAmount || numericAmount < 10) {
      Alert.alert('Enter amount', `The amount must be at least ${currencyCode()} 10.`)
      return
    }
    setMethodStep('processing')
  }

  const confirmStkPush = () => {
    if (!membership?.sacco_id || !validRepayment || !feePreview || unconfirmed || isPending || checkoutRequestId) return
    initiatePayment(
      {
        phone_number: phoneNumber,
        amount: numericAmount,
        purpose: isRepayment ? 'LOAN_REPAYMENT' : 'SAVING_DEPOSIT',
        sacco_id: membership.sacco_id,
        saving_id: isRepayment ? undefined : primarySaving?.id,
        loan_id: isRepayment ? selectedLoan?.id : undefined,
        instalment_number: isRepayment ? next?.number : undefined,
      },
      {
        onSuccess: (response) => {
          if (!response.checkout_request_id) {
            setUnconfirmed(true)
            return
          }
          setCheckoutRequestId(response.checkout_request_id)
          setReceipt({
            checkout: response.checkout_request_id,
            transaction: response.transaction_id,
            amount: numericAmount,
            gross: feePreview.gross_amount,
          })
        },
        onError: (err) => {
          const status = (err as { status?: number }).status
          if (!status || status >= 500 || [408, 409, 422].includes(status)) {
            setUnconfirmed(true)
            return
          }
          const correlationId = (err as { correlationId?: string })?.correlationId
          Alert.alert(
            'Payment failed',
            correlationId ? `${err.message}\n\nReference: ${correlationId}` : err.message
          )
        },
      }
    )
  }

  const handlePaymentComplete = (success: boolean, checkout?: string, errorMessage?: string) => {
    if (success) {
      if (!checkout || receipt?.checkout !== checkout) return
      setMethodStep('success')
    } else {
      Alert.alert('Payment Cancelled / Failed', errorMessage ?? 'The payment was not completed. Please try again.')
      setMethodStep('method')
      setCheckoutRequestId(null)
    }
  }

  const handleCancelPayment = () => {
    if (isPending) return
    if (checkoutRequestId || unconfirmed) return router.replace('/(member)')
    setMethodStep('method')
  }

  if (unconfirmed) return (
    <DeepSpaceBackground>
      <View style={{ flex: 1, justifyContent: 'center', padding: 24 }}>
        <Text style={{ color: c.text }}>{say('Payment status unconfirmed. Check your activity or contact your SACCO before trying again.')}</Text>
        <TouchableOpacity onPress={handleCancelPayment}><Text style={{ color: c.accent, paddingVertical: 18 }}>Back to account</Text></TouchableOpacity>
      </View>
    </DeepSpaceBackground>
  )

  if (membershipLoading || (isRepayment && (loadingLoans || schedule.isLoading)) || (!isRepayment && savingsQuery.isLoading)) {
    return (
      <DeepSpaceBackground>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={c.accent} />
          <Text style={{ color: c.textFaint, fontSize: 13, marginTop: 10 }}>Loading payment details...</Text>
        </View>
      </DeepSpaceBackground>
    )
  }

  if (isRepayment && methodStep === 'amount' && (!next || schedule.isError)) {
    return (
      <DeepSpaceBackground>
        <View style={{ flex: 1, justifyContent: 'center', padding: 24 }}>
          <Text style={{ color: c.text }}>{!schedule.isError && schedule.data?.items.length ? 'No payable instalments remain.' : 'The repayment schedule is unavailable. Check your loan details before paying.'}</Text>
          <TouchableOpacity onPress={() => router.back()}><Text style={{ color: c.accent, paddingVertical: 14 }}>Go back</Text></TouchableOpacity>
        </View>
      </DeepSpaceBackground>
    )
  }

  if (hasNoSavingsAccount) {
    return (
      <DeepSpaceBackground>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <Text style={{ color: c.text, fontSize: 16, fontWeight: '700', marginBottom: 8, textAlign: 'center' }}>
            No savings account yet
          </Text>
          <Text style={{ color: c.textMuted, fontSize: 14, textAlign: 'center', lineHeight: 21, marginBottom: 24 }}>
            {saccoName} hasn&apos;t opened a savings account for you yet, so there&apos;s nothing to contribute
            into. Contact them to get one set up.
          </Text>
          <TouchableOpacity
            style={{ backgroundColor: c.accent, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 32 }}
            onPress={() => router.back()}
          >
            <Text style={{ color: c.onAccent, fontSize: 15, fontWeight: '700' }}>Go back</Text>
          </TouchableOpacity>
        </View>
      </DeepSpaceBackground>
    )
  }

  if (methodStep === 'success' && receipt) {
    return (
      <PaymentSuccessScreen
        amount={receipt.amount}
        gross={receipt.gross}
        saccoName={saccoName}
        purpose={isRepayment ? 'LOAN_REPAYMENT' : 'SAVING_DEPOSIT'}
        checkout={receipt.checkout}
        saccosphereRef={receipt.transaction}
        onBackToDashboard={() => router.replace('/(member)')}
        onViewReceipt={receipt.transaction ? () => router.push({ pathname: '/(member)/transaction-detail', params: { id: receipt.transaction } }) : undefined}
      />
    )
  }

  if (methodStep === 'method') {
    return (
      <PaymentMethodSelector
        title={title}
        subtitle={subtitle}
        saccoName={saccoName}
        amount={String(numericAmount)}
        mpesaFee={platformFee ?? 0}
        bankFee={0}
        mpesaDisabled={!acceptsMpesa}
        bankDisabled={!acceptsBank}
        onSelectMpesa={handleMpesa}
        onSelectBank={() => setMethodStep('bank')}
        onCancel={() => setMethodStep('amount')}
      />
    )
  }

  if (methodStep === 'processing') {
    return (
      <PaymentProcessingScreen
        checkoutRequestId={checkoutRequestId}
        amount={numericAmount}
        platformFee={platformFee}
        grossAmount={grossCharge}
        saccoName={saccoName}
        purpose={isRepayment ? 'LOAN_REPAYMENT' : 'SAVING_DEPOSIT'}
        phoneNumber={phoneNumber}
        onPhoneNumberChange={setPhoneNumber}
        onConfirmStkPush={confirmStkPush}
        onComplete={handlePaymentComplete}
        onCancel={handleCancelPayment}
      />
    )
  }

  if (methodStep === 'bank') {
    return (
      <DeepSpaceBackground>
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ padding: 20, paddingTop: insets.top, paddingBottom: insets.bottom + 20 }}
        >
          <Text style={{ color: c.text, fontSize: 22, fontWeight: '700', marginBottom: 6 }}>Bank transfer</Text>
          <Text style={{ color: c.textMuted, fontSize: 14, lineHeight: 21, marginBottom: 24 }}>
            {say('Use your SACCO bank instructions to complete this payment. The app will reflect the payment after the SACCO posts it.')}
          </Text>
          <View style={{ backgroundColor: c.surface, borderRadius: 20, borderWidth: 1, borderColor: c.border, padding: 16, marginBottom: 24 }}>
            <BankRow label={say("SACCO")} value={saccoName} />
            <BankRow label="Payment type" value={isRepayment ? 'Loan repayment' : 'Contribution'} />
            <BankRow label="Amount" value={`${currencyCode()} ${numericAmount.toLocaleString()}`} />
            {isRepayment && selectedLoan ? <BankRow label="Loan Reference" value={selectedLoan.ref} /> : null}
          </View>
          <TouchableOpacity
            style={{ backgroundColor: c.accent, borderRadius: 16, paddingVertical: 14, alignItems: 'center' }}
            onPress={() => setMethodStep('method')}
          >
            <Text style={{ color: c.onAccent, fontSize: 15, fontWeight: '700' }}>Back to methods</Text>
          </TouchableOpacity>
        </ScrollView>
      </DeepSpaceBackground>
    )
  }

  return (
    <DeepSpaceBackground>
      <KeyboardAwareScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 20, paddingTop: insets.top, paddingBottom: insets.bottom + 40 }}
        keyboardShouldPersistTaps="handled"
        bottomOffset={24}
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-row items-center mb-6">
          <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back" className="mr-3">
            <Text className="text-lg" style={{ color: c.textMuted }}>←</Text>
          </TouchableOpacity>
          <View>
            <Text className="text-xl font-bold" style={{ color: c.text }}>{title}</Text>
            <Text className="text-[12px] font-bold uppercase tracking-wider" style={{ color: c.textFaint }}>{subtitle}</Text>
          </View>
        </View>

        <Text className="text-[12px] font-bold uppercase mb-3 ml-1" style={{ color: c.textMuted }}>Enter Amount ({currencyCode()})</Text>
        <TextInput
          style={{ color: c.text, fontSize: 42, fontWeight: '800', borderBottomWidth: 2, borderBottomColor: c.accent, paddingBottom: 12, marginBottom: 32 }}
          value={amount}
          onChangeText={setAmount}
          placeholder="0"
          placeholderTextColor={c.textFaint}
          keyboardType="number-pad"
        />

        <View style={{ backgroundColor: c.surface, borderRadius: 20, padding: 16, marginBottom: 32, borderWidth: 1, borderColor: c.border }}>
          <BankRow label={say("SACCO")} value={saccoName} />
          {isRepayment && next && <BankRow label={'Instalment ' + next.number + ' · ' + next.date} value={currencyCode() + ' ' + next.amount.toLocaleString()} />}
          {isRepayment && !validRepayment && <Text style={{ color: c.danger }}>Amount exceeds remaining payable instalments.</Text>}
          <BankRow label="Purpose" value={isRepayment ? 'Loan Repayment' : 'Saving Contribution'} />
          <BankRow label="Accepted Methods" value={acceptedMethods.map(m => m === 'mpesa' ? 'M-Pesa' : m === 'bank_transfer' ? 'Bank' : m).join(', ')} />
          {numericAmount >= 10 ? (
            <>
              <BankRow label="Platform fee" value={platformFee !== null ? `${currencyCode()} ${platformFee.toLocaleString()}` : 'Calculating…'} />
              <BankRow label="You pay" value={grossCharge !== null ? `${currencyCode()} ${grossCharge.toLocaleString()}` : 'Calculating…'} />
              <BankRow label={isRepayment ? 'Applied to loan' : 'Credited to savings'} value={`${currencyCode()} ${numericAmount.toLocaleString()}`} />
            </>
          ) : null}
        </View>

        <TouchableOpacity
          style={{ backgroundColor: c.accent, borderRadius: 16, paddingVertical: 16, alignItems: 'center', opacity: numericAmount ? 1 : 0.5 }}
          disabled={!numericAmount || !validRepayment || !feePreview}
          onPress={() => setMethodStep('method')}
        >
          <Text style={{ color: c.onAccent, fontSize: 15, fontWeight: '800' }}>CONTINUE TO PAYMENT →</Text>
        </TouchableOpacity>

        {!isRepayment ? (
          <TouchableOpacity
            style={{ alignItems: 'center', paddingVertical: 16 }}
            onPress={() => router.push('/(member)/how-to-pay' as any)}
          >
            <Text style={{ color: c.accent, fontSize: 13, fontWeight: '600' }}>Prefer to pay from the M-Pesa menu? See how →</Text>
          </TouchableOpacity>
        ) : null}
      </KeyboardAwareScrollView>
    </DeepSpaceBackground>
  )
}

function BankRow({ label, value }: { label: string; value: string }) {
  const { colors: c } = useTheme()
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.border }}>
      <Text style={{ color: c.textMuted, fontSize: 13 }}>{label}</Text>
      <Text style={{ color: c.text, fontSize: 13, fontWeight: '700', flexShrink: 1, textAlign: 'right' }}>{value}</Text>
    </View>
  )
}

