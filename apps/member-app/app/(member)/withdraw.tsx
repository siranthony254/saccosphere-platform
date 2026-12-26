import { useMemo, useState } from 'react'
import { ActivityIndicator, Alert, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { router, useLocalSearchParams } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { api, withdrawalState, withdrawalStop } from '@saccosphere/api-client'
import { useMembershipBySacco } from '../../hooks/useMembership'
import { useOrgWords } from '../../hooks/useOrgWords'
import { useSaccoCapabilities, withdrawBlockedReason } from '../../hooks/useSaccoCapabilities'
import { useFeePreview, useWithdrawSavings, useWithdrawalStatus } from '../../hooks/usePayment'
import { useCurrentUser } from '../../store/useAuthStore'
import { useTheme } from '../../theme/ThemeProvider'
import { currencyCode } from '@saccosphere/config'

// error_code values the withdrawal endpoint can return (payments/withdrawals.py)
// that deserve a specific message instead of the generic server one.
const WITHDRAWAL_ERROR_MESSAGES: Record<string, string> = {
  WITHDRAWABLE_SAVINGS_NOT_ALLOWED: "This SACCO isn't licensed for withdrawable (FOSA) savings yet.",
  B2C_CREDENTIALS_NOT_VALIDATED: "This SACCO's M-Pesa payout setup hasn't been verified by platform support yet.",
  B2C_CREDENTIALS_NOT_VERIFIED: "This SACCO's M-Pesa payout setup hasn't been verified by platform support yet.",
  B2C_FLOAT_FLOOR_NOT_SET: 'This SACCO has no payout float configured yet. Contact platform support.',
  B2C_FLOAT_BELOW_FLOOR: "This SACCO's M-Pesa float is temporarily low — try again shortly or contact your SACCO.",
  B2C_TRANSACTION_LIMIT_EXCEEDED: 'That amount is above the per-transaction withdrawal limit.',
  B2C_DAILY_LIMIT_EXCEEDED: "You've reached today's withdrawal limit.",
  B2C_MONTHLY_LIMIT_EXCEEDED: "You've reached this month's withdrawal limit.",
  B2C_WALLET_DAILY_LIMIT_EXCEEDED: "This SACCO's daily payout limit has been reached — try again tomorrow.",
  B2C_MINIMUM_BALANCE_VIOLATION: "That would take your account below the SACCO's minimum balance.",
  // P29: BOSA deposits are never withdrawable while a member, platform-wide
  // (not just for healthcare-sector SACCOs) — kept as defense-in-depth even
  // though the account picker below already filters to FOSA-only.
  BOSA_WITHDRAWAL_NOT_ALLOWED: 'BOSA savings are locked while you remain a member — they transfer or refund only on exit.',
}

export default function WithdrawScreen() {
  const { colors: c } = useTheme()
  const insets = useSafeAreaInsets()
  const { slug } = useLocalSearchParams<{ slug?: string }>()
  const { data: membership } = useMembershipBySacco(slug ?? '')
  const user = useCurrentUser()
  const { capabilities } = useSaccoCapabilities(membership?.sacco_id)
  const { say } = useOrgWords(membership?.sacco_id)
  const blockedReason = withdrawBlockedReason(capabilities)

  const savingsQuery = useQuery({
    queryKey: ['savings', slug, membership?.sacco_id],
    queryFn: () => api.savings.list({ sacco: membership?.sacco_id ?? slug ?? '', status: 'active' }),
    enabled: Boolean(membership?.sacco_id || slug),
    staleTime: 60_000,
  })

  // P29: BOSA is never withdrawable while a member (platform-wide, not just
  // for healthcare-sector SACCOs) — only FOSA accounts belong in this picker.
  const savings = (savingsQuery.data ?? []).filter((s: any) => String(s.savings_type).toUpperCase() === 'FOSA')
  const [savingId, setSavingId] = useState<string | null>(null)
  const selectedSaving = useMemo(
    () => savings.find((s: any) => s.id === savingId) ?? savings[0] ?? null,
    [savings, savingId]
  )
  const [amount, setAmount] = useState('')
  const phone = user?.phone_number ?? user?.phone ?? ''
  const [stop, setStop] = useState<string | null>(null)

  const numericAmount = /^\d+(?:\.\d{1,2})?$/.test(amount.trim()) ? Number(amount) : 0
  const { data: fee, isError: feeError } = useFeePreview({ type: 'withdrawal', amount: numericAmount, sacco_id: membership?.sacco_id })
  const withdraw = useWithdrawSavings()

  const [otpSent, setOtpSent] = useState(false)
  const [otpCode, setOtpCode] = useState('')

  const [result, setResult] = useState<Awaited<ReturnType<typeof api.payments.withdrawSavings>> | null>(null)
  const statusQuery = useWithdrawalStatus(result?.transactionId || null)

  const available = selectedSaving?.available_balance ?? null
  const quoteReady = !!fee && !feeError && fee.gross_amount === numericAmount

  const doSubmit = (verificationCode?: string) => {
    if (!membership?.sacco_id || !selectedSaving?.id) return
    withdraw.mutate(
      {
        sacco_id: membership.sacco_id,
        saving_id: selectedSaving.id,
        amount: numericAmount,
        verification_code: verificationCode,
      },
      {
        onSuccess: setResult,
        onError: (err: any) => {
          const warning = withdrawalStop(err?.status)
          if (warning) {
            setStop(warning)
            return
          }
          const code = err?.code
          const message = say((code && WITHDRAWAL_ERROR_MESSAGES[code]) || err?.message || 'Please try again.')
          const correlation = err?.correlationId ? `\n\nReference: ${err.correlationId}` : ''
          Alert.alert('Withdrawal failed', message + correlation)
        },
      }
    )
  }

  const submit = () => {
    if (!membership?.sacco_id || !selectedSaving?.id) {
      Alert.alert('Not ready', 'We could not resolve your savings account. Pull to refresh and try again.')
      return
    }
    if (numericAmount < 10) {
      Alert.alert('Amount too low', `Enter an amount of at least ${currencyCode()} 10.`)
      return
    }
    if (numericAmount > (available ?? Number(selectedSaving?.amount ?? 0))) {
      Alert.alert('Insufficient savings', 'The amount exceeds your account balance.')
      return
    }
    if (!phone || phone.replace(/[^0-9]/g, '').length < 9) {
      Alert.alert('Registered number unavailable', 'Check your SACCO profile before withdrawing.')
      return
    }
    if (!quoteReady || stop || withdraw.isPending) return
    if ((otpSent || otpCode) && !/^\d{6}$/.test(otpCode.trim())) {
      Alert.alert('Verification', 'Enter your six-digit code.')
      return
    }
    doSubmit(otpCode.trim() || undefined)
  }

  const requestStepUpOtp = async () => {
    try {
      await api.auth.requestStepUpOtp()
      setOtpSent(true)
    } catch (err: any) {
      Alert.alert('Could not send code', err?.message || 'Try again in a moment.')
    }
  }


  // ─── Status screen (shown after a successful submit, while resolving) ───
  if (result) {
    const s = statusQuery.data
    const state = withdrawalState(result.kind, s?.status, statusQuery.isError)
    const stillWorking = !!result.transactionId && !['completed', 'failed', 'reversed'].includes(state)
    const [headline, body] = {
      completed: ['Withdrawal complete', s?.net_amount == null ? 'Your withdrawal is complete.' : currencyCode() + ' ' + s.net_amount.toLocaleString() + ' sent to your registered M-Pesa number.'],
      failed: ['Withdrawal failed', s?.failure_reason || 'Check your account activity before trying again.'],
      reversed: ['Withdrawal reversed', 'Review your account activity for the reversal.'],
      pending_approval: ['Awaiting SACCO approval', result.kind === 'pending_approval' ? result.detail : 'Your request is awaiting a decision.'],
      duplicate: ['Withdrawal already submitted', 'Check your activity before trying again.'],
      initiated: ['Withdrawal in progress', 'Awaiting payment confirmation.'],
      unknown: ['Withdrawal status unconfirmed', 'Check your activity or contact your SACCO before trying again.'],
    }[state]!

    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: 'transparent' }} edges={['bottom', 'left', 'right']}>
        <View style={{ flex: 1, padding: 24, justifyContent: 'center', alignItems: 'center', gap: 16 }}>
          {stillWorking ? <ActivityIndicator color={c.accent} size="large" /> : null}
          <Text style={{ color: c.text, fontSize: 18, fontWeight: '800', textAlign: 'center' }}>{headline}</Text>
          <Text style={{ color: c.textMuted, fontSize: 14, textAlign: 'center' }}>{body}</Text>
          {(
            <TouchableOpacity
              onPress={() => router.back()}
              style={{ backgroundColor: c.accent, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 28, marginTop: 8 }}
            >
              <Text style={{ color: c.onAccent, fontSize: 15, fontWeight: '800' }}>{stillWorking ? 'Back to account' : 'Done'}</Text>
            </TouchableOpacity>
          )}
        </View>
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: 'transparent' }} edges={['bottom', 'left', 'right']}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 0.5, borderBottomColor: c.border }}>
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back" style={{ marginBottom: 12 }}>
          <Text style={{ color: c.accent, fontSize: 13, fontWeight: '600' }}>← Back</Text>
        </TouchableOpacity>
        <Text style={{ color: c.text, fontSize: 20, fontWeight: '700' }}>Withdraw savings</Text>
        <Text style={{ color: c.textMuted, fontSize: 12, marginTop: 2 }}>{membership?.sacco_name ?? slug}</Text>
      </View>

      {savingsQuery.isLoading ? (
        <View style={{ padding: 40, alignItems: 'center' }}><ActivityIndicator color={c.accent} /></View>
      ) : savingsQuery.isError ? (
        <Text style={{ color: c.danger, padding: 24 }}>Unable to load your savings accounts.</Text>
      ) : blockedReason ? (
        <View style={{ padding: 24 }}>
          <Text accessibilityRole="alert" style={{ color: c.textMuted, fontSize: 14 }}>{blockedReason}</Text>
        </View>
      ) : savings.length === 0 ? (
        <View style={{ padding: 24 }}>
          <Text style={{ color: c.textMuted, fontSize: 14 }}>No withdrawable savings account was found for this SACCO.</Text>
        </View>
      ) : (
        <KeyboardAwareScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32 }}
          keyboardShouldPersistTaps="handled"
          bottomOffset={24}
          showsVerticalScrollIndicator={false}
        >
          {savings.length > 1 ? (
            <>
              <Text style={{ color: c.textMuted, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>From account</Text>
              <View style={{ gap: 8, marginBottom: 20 }}>
                {savings.map((s: any) => {
                  const on = (selectedSaving?.id ?? savings[0]?.id) === s.id
                  return (
                    <TouchableOpacity
                      key={s.id}
                      onPress={() => setSavingId(s.id)}
                      style={{ flexDirection: 'row', justifyContent: 'space-between', padding: 14, borderRadius: 12, borderWidth: 1, borderColor: on ? c.success : c.border, backgroundColor: on ? 'rgba(16,185,129,0.12)' : c.surface }}
                    >
                      <Text style={{ color: c.text, fontSize: 14, fontWeight: '600' }}>{s.savings_type}</Text>
                      <Text style={{ color: c.textMuted, fontSize: 13 }}>{currencyCode()} {Number(s.amount ?? 0).toLocaleString()}</Text>
                    </TouchableOpacity>
                  )
                })}
              </View>
            </>
          ) : null}

          <Text style={{ color: c.textMuted, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>Amount ({currencyCode()})</Text>
          <TextInput
            value={amount}
            onChangeText={setAmount}
            keyboardType="number-pad"
            placeholder="0"
            placeholderTextColor={c.textFaint}
            style={{ color: c.text, fontSize: 34, fontWeight: '800', borderBottomWidth: 2, borderBottomColor: c.accent, paddingBottom: 10, marginBottom: 8 }}
          />
          <Text style={{ color: c.textMuted, fontSize: 12, marginBottom: 20 }}>{available === null ? 'Available balance will be checked by your SACCO.' : `Available ${currencyCode()} ` + available.toLocaleString()}</Text>

          <Text style={{ color: c.textMuted, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>Registered M-Pesa number</Text>
          <Text style={{ color: c.text, marginBottom: 14 }}>{phone || 'Unavailable'}</Text>
          <Text style={{ color: c.textMuted }}>If your SACCO requires verification, enter your authenticator or SMS code before submitting.</Text>
          <TouchableOpacity onPress={requestStepUpOtp} disabled={!!stop || withdraw.isPending}>
            <Text style={{ color: c.accent, paddingVertical: 10 }}>{otpSent ? 'Resend SMS code' : 'Request SMS code'}</Text>
          </TouchableOpacity>
          <TextInput value={otpCode} onChangeText={setOtpCode} secureTextEntry keyboardType="number-pad"
            placeholder="Verification code" maxLength={6} placeholderTextColor={c.textFaint}
            style={{ color: c.text, backgroundColor: c.surface, padding: 12, marginBottom: 16 }} />
          {stop && <Text accessibilityRole="alert" style={{ color: c.danger, marginBottom: 12 }}>{stop}</Text>}

          {numericAmount >= 10 && !quoteReady && <Text style={{ color: c.textMuted }}>{feeError ? 'Fee preview unavailable. Please try again later.' : 'Checking withdrawal fees…'}</Text>}
          {numericAmount >= 10 && quoteReady && fee ? (
            <View style={{ backgroundColor: c.surface, borderRadius: 12, borderWidth: 1, borderColor: c.border, padding: 14, marginBottom: 20 }}>
              <FeeRow label="Withdrawal amount" value={`${currencyCode()} ${numericAmount.toLocaleString()}`} />
              <FeeRow label="Platform fee" value={`${currencyCode()} ${fee.platform_fee.toLocaleString()}`} />
              {fee.safaricom_charge > 0 && <FeeRow label="M-Pesa charge" value={currencyCode() + ' ' + fee.safaricom_charge.toLocaleString()} />}
              <FeeRow label="You receive" value={`${currencyCode()} ${fee.net_amount.toLocaleString()}`} bold />
            </View>
          ) : null}

          <TouchableOpacity
            onPress={submit}
            disabled={withdraw.isPending || !!stop || !quoteReady}
            style={{ backgroundColor: c.accent, borderRadius: 14, padding: 16, alignItems: 'center', opacity: withdraw.isPending || stop || !quoteReady ? 0.6 : 1 }}
          >
            {withdraw.isPending ? <ActivityIndicator color={c.onAccent} /> : <Text style={{ color: c.onAccent, fontSize: 15, fontWeight: '800' }}>Withdraw to M-Pesa</Text>}
          </TouchableOpacity>
        </KeyboardAwareScrollView>
      )}
    </SafeAreaView>
  )
}

function FeeRow({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  const { colors: c } = useTheme()
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}>
      <Text style={{ color: c.textMuted, fontSize: 13 }}>{label}</Text>
      <Text style={{ color: bold ? c.success : c.text, fontSize: 13, fontWeight: bold ? '800' : '600' }}>{value}</Text>
    </View>
  )
}
