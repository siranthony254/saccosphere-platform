import { useLocalSearchParams } from 'expo-router'
import { useMemberships } from '../../hooks/useMembership'
import { getActiveMemberships } from '../../lib/membership'
import { useMemberFeatures } from '../../hooks/useSaccoCapabilities'
import { ActivityIndicator, RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { api } from '@saccosphere/api-client'
import { Icon } from '../../components/ui/Icon'
import { Badge } from '../../components/ui/Badge'
import { useMoney } from '../../lib/money'
import { BalanceToggle } from '../../components/ui/BalanceToggle'
import { useTheme } from '../../theme/ThemeProvider'


function formatDate(value: string | null) {
  if (!value) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function MemberDividendsScreen() {
  const { slug } = useLocalSearchParams<{slug?: string}>()
  const { eligible } = useMemberFeatures(getActiveMemberships(useMemberships().data))
  const ids = eligible('DIVIDENDS').filter(m => !slug || m.sacco_slug === slug).map(m => m.sacco_id)
  const { colors: c } = useTheme()
  const money = useMoney()
  const insets = useSafeAreaInsets()

  const { data: dividendPayouts = [], isLoading, isError, refetch, isRefetching } = useQuery({
    queryKey: ['memberDividendPayouts', ids],
    queryFn: () => api.member.getDividendPayouts(ids),
    enabled: ids.length > 0,
  })

  const paid = dividendPayouts.filter(row => row.status === 'PAID')
  const totalNetDividends = paid.reduce((sum, d) => sum + Math.round(d.net_amount! * 100), 0) / 100
  const unavailable = isLoading || isError || !ids.length

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: 'transparent' }} edges={['bottom', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 24, paddingTop: insets.top + 12 }}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={c.success} />}
      >
        {/* Header */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 14, borderBottomWidth: 0.5, borderBottomColor: c.border }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back" style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="arrow-right" size={16} color={c.textMuted} rotate={180} />
            </TouchableOpacity>
            <View>
              <Text style={{ color: c.text, fontSize: 19, fontWeight: '700' }}>Annual Dividends</Text>
              <Text style={{ color: c.textMuted, fontSize: 12 }}>Declared dividends and payments</Text>
            </View>
          </View>
        </View>

        {/* Metrics */}
        <View style={{ paddingHorizontal: 16, paddingTop: 16 }}>
          <View style={{ backgroundColor: 'rgba(109, 40, 217, 0.2)', borderWidth: 1, borderColor: 'rgba(109, 40, 217, 0.4)', borderRadius: 16, padding: 16, marginBottom: 14 }}>
            <Text style={{ color: c.textMuted, fontSize: 12, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 4 }}>
              Total Dividends Received
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Text style={{ color: c.text, fontSize: 26, fontWeight: '800' }}>
                {unavailable ? '—' : money(totalNetDividends)}
              </Text>
              <BalanceToggle />
            </View>
            <View className="flex-row items-center gap-1.5 mt-2">
              <Icon name="check" size={14} color={c.success} />
              <Text style={{ color: c.success, fontSize: 12, fontWeight: '600' }}>
                Paid dividends only
              </Text>
            </View>
          </View>

          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 18 }}>
            <View style={{ flex: 1, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 12, padding: 12 }}>
              <Text style={{ color: c.textMuted, fontSize: 12, fontWeight: '600', textTransform: 'uppercase' }}>
                Payments
              </Text>
              <Text style={{ color: c.text, fontSize: 15, fontWeight: '700', marginTop: 3 }}>
                {unavailable ? '—' : paid.length}
              </Text>
            </View>

            <View style={{ flex: 1, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 12, padding: 12 }}>
              <Text style={{ color: c.textMuted, fontSize: 12, fontWeight: '600', textTransform: 'uppercase' }}>
                Last period end
              </Text>
              <Text style={{ color: c.text, fontSize: 15, fontWeight: '700', marginTop: 3 }}>
                {formatDate(dividendPayouts[0]?.period_end ?? null)}
              </Text>
            </View>
          </View>

          {/* History */}
          <Text style={{ color: c.text, fontSize: 15, fontWeight: '700', marginBottom: 10 }}>
            Dividend Payments
          </Text>

          {isError ? <Text accessibilityRole="alert" style={{color:c.text}}>Could not load dividend records. Pull down to retry.</Text> : isLoading ? (
            <View style={{ paddingVertical: 40, alignItems: 'center' }}>
              <ActivityIndicator color={c.accent} size="large" />
              <Text style={{ color: c.textMuted, fontSize: 13, marginTop: 10 }}>Loading dividend payments...</Text>
            </View>
          ) : dividendPayouts.length === 0 ? (
            <View style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 14, padding: 24, alignItems: 'center' }}>
              <View className="mb-3 w-12 h-12 rounded-full items-center justify-center" style={{ backgroundColor: c.surfaceAlt }}>
                <Icon name="dividend" size={24} color={c.textMuted} />
              </View>
              <Text style={{ color: c.text, fontSize: 15, fontWeight: '700', marginBottom: 4 }}>No dividends yet</Text>
              <Text style={{ color: c.textMuted, fontSize: 13, textAlign: 'center', lineHeight: 19 }}>
                Declared dividends will appear here.
              </Text>
            </View>
          ) : (
            dividendPayouts.map((item) => (
              <View
                key={item.id}
                style={{
                  backgroundColor: c.surface,
                  borderWidth: 1,
                  borderColor: 'rgba(16, 185, 129, 0.3)',
                  borderRadius: 14,
                  padding: 14,
                  marginBottom: 10,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Icon name="dividend" size={20} color={c.success} />
                    <View>
                      <Text style={{ color: c.text, fontSize: 15, fontWeight: '700' }}>
                        Financial Year {item.financial_year}
                      </Text>
                      <Text style={{ color: c.textMuted, fontSize: 12 }}>{item.sacco_name}</Text>
                    </View>
                  </View>
                  <Badge label={item.status} variant={item.status === 'PAID' ? 'success' : 'neutral'} />
                </View>

                <View style={{ borderTopWidth: 0.5, borderTopColor: c.border, paddingTop: 8, gap: 4 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ color: c.textMuted, fontSize: 12 }}>Period end</Text>
                    <Text style={{ color: c.text, fontSize: 12, fontWeight: '600' }}>{formatDate(item.period_end)}</Text>
                  </View>
                  <Text style={{color:c.textMuted}}>{item.savings_type} · {item.destination_label ?? 'Destination pending'}</Text>
                  <Text style={{color:c.text}}>Gross {money(item.gross_amount)}</Text>
                  <Text style={{color:c.text}}>Withholding tax {item.withholding_tax_amount == null ? 'Pending' : money(item.withholding_tax_amount)}</Text>
                  <Text style={{color:c.text}}>Arrears offset {item.arrears_offset_amount == null ? 'Pending' : money(item.arrears_offset_amount)}</Text>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 6, borderTopWidth: 0.5, borderTopColor: c.border }}>
                    <Text style={{ color: c.text, fontSize: 13, fontWeight: '700' }}>Net amount</Text>
                    <Text style={{ color: c.success, fontSize: 14, fontWeight: '800' }}>{item.net_amount == null ? 'Pending' : money(item.net_amount)}</Text>
                  </View>
                </View>
              </View>
            ))
          )}

          <Text style={{ color: c.textMuted, fontSize: 12, textAlign: 'center', lineHeight: 17, marginTop: 12 }}>
            Pending amounts are excluded from the total until payment.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}
