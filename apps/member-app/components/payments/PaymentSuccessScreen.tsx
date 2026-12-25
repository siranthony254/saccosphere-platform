import { useEffect } from 'react'
import { View, Text, TouchableOpacity, ScrollView } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { DeepSpaceBackground } from '../DeepSpaceBackground'
import { Icon } from '../ui/Icon'
import { useTheme } from '../../theme/ThemeProvider'
import { hapticSuccess } from '../../lib/haptics'
import { currencyCode } from '@saccosphere/config'


interface PaymentSuccessScreenProps {
  amount: number
  saccoName: string
  purpose: 'SAVING_DEPOSIT' | 'LOAN_REPAYMENT'
  checkout: string
  gross: number
  saccosphereRef?: string
  newBalance?: number
  onBackToDashboard: () => void
  onViewReceipt?: () => void
}

export default function PaymentSuccessScreen({
  amount,
  saccoName,
  purpose,
  checkout,
  gross,
  saccosphereRef,
  newBalance,
  onBackToDashboard,
  onViewReceipt,
}: PaymentSuccessScreenProps) {
  const { colors: c } = useTheme()
  const insets = useSafeAreaInsets()
  const purposeLabel = purpose === 'LOAN_REPAYMENT' ? 'Loan repayment' : 'Contribution'
  const isContribution = purpose === 'SAVING_DEPOSIT'

  useEffect(() => {
    hapticSuccess()
  }, [])

  return (
    <DeepSpaceBackground>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: 'center',
          alignItems: 'center',
          padding: 24,
          paddingTop: insets.top + 20,
          paddingBottom: insets.bottom + 20,
        }}
      >
        {/* Success ring */}
        <View
          style={{
            width: 80,
            height: 80,
            borderRadius: 40,
            backgroundColor: 'rgba(16, 185, 129, 0.1)',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 20,
            borderWidth: 1,
            borderColor: 'rgba(16, 185, 129, 0.2)',
          }}
        >
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: c.success,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon name="check" size={22} color="#ffffff" />
          </View>
        </View>

        {/* Title */}
        <Text style={{ fontSize: 22, fontWeight: '800', color: c.text, marginBottom: 8 }}>
          Payment Successful
        </Text>
        <Text
          style={{
            fontSize: 15,
            color: c.textMuted,
            textAlign: 'center',
            lineHeight: 23,
            marginBottom: 32,
            paddingHorizontal: 10,
          }}
        >
          {currencyCode()} {amount.toLocaleString()} {isContribution ? 'contributed to' : 'repaid to'} {saccoName}.{' '}
          {newBalance !== undefined && `Your new balance is ${currencyCode()} ${newBalance.toLocaleString()}.`}
        </Text>

        {/* Details card */}
        <View
          style={{
            backgroundColor: c.surface,
            borderRadius: 20,
            padding: 20,
            width: '100%',
            marginBottom: 20,
            borderWidth: 1,
            borderColor: c.border,
          }}
        >
          <SuccessRow label="Amount credited" value={currencyCode() + ' ' + amount.toLocaleString()} valueColor={c.success} />
          <SuccessRow label="Total charged" value={currencyCode() + ' ' + gross.toLocaleString()} />
          <SuccessRow label="M-Pesa checkout ID" value={checkout} monospace />
          {saccosphereRef && <SuccessRow label="Transaction ID" value={saccosphereRef} monospace />}
          {newBalance !== undefined && (
            <SuccessRow label={`New ${saccoName} Balance`} value={`${currencyCode()} ${newBalance.toLocaleString()}`} valueColor={c.success} />
          )}
        </View>

        {/* Info Alert */}
        <View
          style={{
            backgroundColor: 'rgba(16, 185, 129, 0.1)',
            borderLeftWidth: 4,
            borderLeftColor: c.success,
            borderRadius: 12,
            padding: 14,
            width: '100%',
            marginBottom: 32,
          }}
        >
          <Text style={{ fontSize: 13, color: c.success, lineHeight: 19, fontWeight: '500' }}>
            Your {purposeLabel.toLowerCase()} has been confirmed. Keep the checkout ID for follow-up.
          </Text>
        </View>

        {/* Actions */}
        <TouchableOpacity
          onPress={onBackToDashboard}
          activeOpacity={0.8}
          style={{
            backgroundColor: c.accent,
            borderRadius: 16,
            paddingVertical: 16,
            alignItems: 'center',
            width: '100%',
            marginBottom: 12,
          }}
        >
          <Text style={{ color: c.onAccent, fontSize: 15, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1 }}>Back to Dashboard</Text>
        </TouchableOpacity>

        {onViewReceipt && (
          <TouchableOpacity
            onPress={onViewReceipt}
            style={{ alignItems: 'center', paddingVertical: 10 }}
          >
            <Text style={{ color: c.textFaint, fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1.5 }}>View transaction</Text>
          </TouchableOpacity>
        )}

      </ScrollView>
    </DeepSpaceBackground>
  )
}

function SuccessRow({
  label,
  value,
  valueColor,
  monospace,
}: {
  label: string
  value: string
  valueColor?: string
  monospace?: boolean
}) {
  const { colors: c } = useTheme()
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: c.border,
      }}
    >
      <Text style={{ fontSize: 13, color: c.textMuted }}>{label}</Text>
      <Text
        style={[
          { fontSize: 13, fontWeight: '700', color: valueColor || c.text },
          monospace && { fontFamily: 'monospace', fontSize: 12, letterSpacing: 0.5 },
        ]}
      >
        {value}
      </Text>
    </View>
  )
}

