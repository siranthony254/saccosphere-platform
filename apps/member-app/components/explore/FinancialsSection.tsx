import { useState } from 'react'
import { Alert, ScrollView, Text, View } from 'react-native'
import { router } from 'expo-router'
import { useMemberships } from '../../hooks/useMembership'
import { getActiveMemberships } from '../../lib/membership'
import { useTheme } from '../../theme/ThemeProvider'
import { ASSISTANT_CLEARANCE } from '../AssistantButton'
import SaccoSelectModal from '../SaccoSelectModal'
import { MenuSection } from '../ui/MenuSection'

export function FinancialsSection() {
  const { colors: c } = useTheme()
  const { data: memberships = [] } = useMemberships()
  const activeMemberships = getActiveMemberships(memberships)
  const [comparePickerVisible, setComparePickerVisible] = useState(false)

  const openCompare = (slug: string) => router.push({ pathname: '/sacco/[slug]/compare', params: { slug } })

  // Every page below explains itself when the member has no active SACCO, so
  // the rows stay tappable.
  return (
    <>
      <ScrollView contentContainerStyle={{ paddingBottom: ASSISTANT_CLEARANCE }}>
        <View style={{ paddingHorizontal: 16, paddingVertical: 12 }}>
          <Text style={{ color: c.text, fontSize: 20, fontWeight: '700' }}>Financials</Text>
          <Text style={{ color: c.textMuted, fontSize: 13, marginTop: 2 }}>Payments, loans, credit and protection for your money.</Text>
        </View>

        <MenuSection
          title="Payments"
          items={[
            { label: 'How to pay via paybill', helper: 'Pay directly from the M-Pesa menu, without opening the app', icon: 'receive', action: () => router.push('/(member)/how-to-pay') },
            { label: 'Standing orders', helper: 'Automatic M-Pesa payments into savings or a loan, on a schedule', icon: 'calendar', action: () => router.push('/(member)/standing-orders') },
          ]}
        />
        <MenuSection
          title="Loans & credit"
          items={[
            {
              label: 'Compare loans',
              helper: 'Compare loan interest rates across SACCOs',
              icon: 'loan',
              action: () => {
                if (activeMemberships.length === 0) Alert.alert('No SACCOs linked', 'Link a SACCO first to compare loans.')
                else if (activeMemberships.length === 1) openCompare(activeMemberships[0].sacco_slug)
                else setComparePickerVisible(true)
              },
            },
            { label: 'My guarantees', helper: 'Review requests and see your guarantee capacity', icon: 'guarantor', action: () => router.push('/(member)/guarantor-inbox') },
            { label: 'Repayment passport', helper: 'Share your repayment history with another SACCO, or revoke it', icon: 'file', action: () => router.push('/(member)/repayment-passport') },
          ]}
        />
        <MenuSection
          title="Credit score"
          items={[
            { label: 'Credit score explanation', helper: 'Ask your SACCO to explain or review a credit score', icon: 'chart', action: () => router.push('/(member)/credit-score') },
            { label: 'Dispute a CRB listing', helper: 'Raise a dispute about a credit reference bureau report', icon: 'warning', action: () => router.push('/(member)/listing-dispute') },
          ]}
        />
        <MenuSection
          title="Protection & unclaimed funds"
          items={[
            { label: 'Deposit protection', helper: 'See how much of your savings is covered per SACCO', icon: 'security', action: () => router.push('/(member)/deposit-protection') },
            { label: 'Unclaimed funds (UFAA)', helper: 'How to claim money surrendered to the Unclaimed Financial Assets Authority', icon: 'cash', action: () => router.push('/(member)/ufaa-guidance') },
          ]}
        />
      </ScrollView>

      <SaccoSelectModal
        visible={comparePickerVisible}
        onClose={() => setComparePickerVisible(false)}
        onSelect={openCompare}
        title="Compare Loans"
        subtitle="Select a SACCO to view interest rates and multipliers"
      />
    </>
  )
}
