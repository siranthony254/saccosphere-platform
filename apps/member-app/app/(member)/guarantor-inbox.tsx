import { View, Text, ScrollView, TouchableOpacity, RefreshControl, ActivityIndicator } from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { useGuarantorStatement, usePendingConsents } from '../../hooks/useGuarantors'
import { Icon } from '../../components/ui/Icon'
import { EmptyState } from '../../components/ui/EmptyState'
import { useTheme } from '../../theme/ThemeProvider'
import { currencyCode } from '@saccosphere/config'

type Pledge = {
  id: string
  loan_id: string
  borrower_name: string
  sacco_name: string
  status: string
  guarantee_amount: number
  released_amount: number
  current_exposure: number
  requested_at: string | null
  responded_at: string | null
}

const STATUS_STYLE: Record<string, { bg: string; label: string }> = {
  PENDING: { bg: 'rgba(245,158,11,0.15)', label: 'Awaiting your response' },
  APPROVED: { bg: 'rgba(16,185,129,0.15)', label: 'Active' },
  SUBSTITUTED: { bg: 'rgba(148,163,184,0.15)', label: 'Substituted' },
  RELEASED: { bg: 'rgba(148,163,184,0.15)', label: 'Released' },
  DECLINED: { bg: 'rgba(239,68,68,0.15)', label: 'Declined' },
  EXPIRED: { bg: 'rgba(148,163,184,0.15)', label: 'Expired' },
}

export default function GuarantorInbox() {
  const { colors: c } = useTheme()
  const insets = useSafeAreaInsets()
  const requests = usePendingConsents()
  const { data, isLoading, isError, refetch, isRefetching } = useGuarantorStatement()

  const pledges: Pledge[] = data?.pledges ?? []
  const pending = requests.data?.guarantee_requests ?? []
  const changes = requests.data?.reconsent_requests ?? []
  const resolved = pledges.filter((p) => p.status !== 'PENDING')

  const openRequest = (p: typeof pending[number]) => {
    router.push({
      pathname: '/(member)/guarantor-respond',
      params: {
        loanId: p.loan_id,
        guarantorId: p.id,
        borrowerName: p.borrower_name,
        saccoName: p.sacco_name,
        amount: String(p.guarantee_amount),
      },
    } as any)
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: 'transparent' }} edges={['bottom', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
        refreshControl={<RefreshControl refreshing={isRefetching || requests.isRefetching} onRefresh={() => {refetch(); requests.refetch()}} tintColor={c.success} />}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 0.5, borderBottomColor: c.border }}>
          <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back"><Icon name="arrow-right" size={24} color={c.text} rotate={180} /></TouchableOpacity>
          <Text style={{ color: c.text, fontSize: 20, fontWeight: '700' }}>My Guarantees</Text>
        </View>

        <View style={{ padding: 16 }}>
          {isLoading || requests.isLoading ? (
            <ActivityIndicator color={c.accent} style={{ marginTop: 40 }} />
          ) : (
            <>
              {data ? (
                <View style={{ backgroundColor: c.surface, borderRadius: 16, padding: 16, marginBottom: 20, borderWidth: 1, borderColor: c.border, gap: 10 }}>
                  <Text style={{ color: c.textMuted, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1 }}>Your guarantee capacity</Text>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ color: c.textMuted, fontSize: 13 }}>Total savings</Text>
                    <Text style={{ color: c.text, fontSize: 13, fontWeight: '600' }}>{currencyCode()} {data.total_savings.toLocaleString()}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ color: c.textMuted, fontSize: 13 }}>Currently guaranteeing</Text>
                    <Text style={{ color: c.text, fontSize: 13, fontWeight: '600' }}>{currencyCode()} {data.active_guarantees.toLocaleString()}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ color: c.textMuted, fontSize: 13 }}>Available capacity</Text>
                    <Text style={{ color: c.success, fontSize: 13, fontWeight: '700' }}>{currencyCode()} {data.available_capacity.toLocaleString()}</Text>
                  </View>
                </View>
              ) : null}

              {isError && <Text style={{color:c.text}}>Could not load guarantee history.</Text>}
              {requests.isError && <Text style={{color:c.text}}>Could not refresh pending requests. Pull down to retry.</Text>}
              {changes.map(row => (
                <View key={row.id} style={{padding:16,borderRadius:16,marginBottom:12,backgroundColor:c.surface,gap:8}}>
                  <Text style={{color:c.text,fontWeight:'700'}}>Changed loan · {row.borrower_name}</Text>
                  <Text style={{color:c.text}}>{row.sacco_name} · Guarantee {currencyCode()} {row.guarantee_amount.toLocaleString()}</Text>
                  <Text style={{color:c.textMuted}}>Before · {currencyCode()} {row.before.amount.toLocaleString()} · {row.before.interest_rate}% · {row.before.term_months} months</Text>
                  <Text style={{color:c.text}}>Proposed · {currencyCode()} {row.after.amount.toLocaleString()} · {row.after.interest_rate}% · {row.after.term_months} months</Text>
                  <TouchableOpacity accessibilityRole="button" onPress={() => router.push({
                    pathname:'/(member)/guarantor-reconsent',
                    params:{restructureId:row.restructure_id,guarantorId:row.guarantor_id,borrowerName:row.borrower_name,saccoName:row.sacco_name},
                  })}><Text style={{color:c.accent,fontWeight:'700',paddingVertical:10}}>Review and respond</Text></TouchableOpacity>
                </View>
              ))}
              {pending.length > 0 ? (
                <>
                  <Text style={{ color: c.text, fontSize: 14, fontWeight: '700', marginBottom: 10 }}>Needs your response</Text>
                  {pending.map((p) => (
                    <View key={p.id} style={{ backgroundColor: c.surface, borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: c.border }}>
                      <View style={{ flexDirection: 'row', gap: 12, marginBottom: 12 }}>
                        <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(109, 40, 217, 0.15)', alignItems: 'center', justifyContent: 'center' }}>
                          <Icon name="guarantor" size={20} color={c.accent} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={{ color: c.text, fontSize: 15, fontWeight: '700', marginBottom: 2 }}>{p.borrower_name}</Text>
                          <Text style={{ color: c.textMuted, fontSize: 13 }}>{p.sacco_name} · Guarantee {currencyCode()} {p.guarantee_amount.toLocaleString()}</Text>
                          <Text style={{color:c.textMuted}}>Loan {currencyCode()} {p.loan_amount.toLocaleString()} · {p.interest_rate}% · {p.term_months} months</Text>
                        </View>
                      </View>
                      <TouchableOpacity
                        onPress={() => openRequest(p)}
                        style={{ backgroundColor: c.accent, borderRadius: 10, paddingVertical: 10, alignItems: 'center' }}
                      >
                        <Text style={{ color: c.onAccent, fontSize: 13, fontWeight: '700' }}>Review Request</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </>
              ) : null}

              {resolved.length > 0 ? (
                <>
                  <Text style={{ color: c.text, fontSize: 14, fontWeight: '700', marginTop: pending.length > 0 ? 8 : 0, marginBottom: 10 }}>All guarantees</Text>
                  {resolved.map((p) => {
                    const style = STATUS_STYLE[p.status] ?? STATUS_STYLE.EXPIRED
                    return (
                      <View key={p.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, borderRadius: 12, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, marginBottom: 8 }}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ color: c.text, fontSize: 14, fontWeight: '600' }}>{p.borrower_name}</Text>
                          <Text style={{ color: c.textMuted, fontSize: 12 }}>{p.sacco_name}</Text>
                        </View>
                        <View style={{ alignItems: 'flex-end' }}>
                          <Text style={{ color: c.text, fontSize: 13, fontWeight: '700' }}>{currencyCode()} {p.current_exposure.toLocaleString()}</Text>
                          <View style={{ backgroundColor: style.bg, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, marginTop: 4 }}>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: c.text }}>{style.label}</Text>
                          </View>
                        </View>
                      </View>
                    )
                  })}
                </>
              ) : null}

              {!isError && !requests.isError && !pending.length && !resolved.length && !changes.length ? (
                <EmptyState
                  icon="guarantor"
                  title="No guarantees yet"
                  description="When your friends or colleagues ask you to guarantee their loans, they'll appear here."
                />
              ) : null}
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}
