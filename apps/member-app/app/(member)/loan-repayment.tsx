import { useMemo, useState } from 'react'
import { ActivityIndicator, RefreshControl, ScrollView, Text, TouchableOpacity, View, Modal } from 'react-native'
import { router } from 'expo-router'
import { useLoans, useRepaymentSchedule } from '../../hooks/useLoans'
import { useMemberships } from '../../hooks/useMembership'
import type { LoanApplication, Membership } from '@saccosphere/schemas'
import { formatBusinessDate } from '@saccosphere/api-client'
import { Icon } from '../../components/ui/Icon'
import { BalanceToggle } from '../../components/ui/BalanceToggle'
import { EmptyState } from '../../components/ui/EmptyState'
import { useMoney } from '../../lib/money'
import { useTheme } from '../../theme/ThemeProvider'
import { currencyCode } from '@saccosphere/config'


export default function LoanRepaymentRoute() {
  const { colors: c } = useTheme()
  const money = useMoney()
  const { data: loans = [], isLoading, isRefetching, refetch } = useLoans()
  const { data: memberships = [] } = useMemberships()
  const [selectedScheduleLoan, setSelectedScheduleLoan] = useState<LoanApplication | null>(null)
  const schedule = useRepaymentSchedule(selectedScheduleLoan?.id)
  const scheduleData = schedule.data?.items ?? []
  const loadingSchedule = schedule.isLoading
  const scheduleError = schedule.isError

  const repayableLoans = useMemo(
    () => loans.filter((loan) => ['active', 'disbursed', 'defaulted'].includes(loan.status)),
    [loans]
  )


  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={c.accent} />
        <Text style={{ color: c.textMuted, fontSize: 13, marginTop: 10 }}>Loading your loans...</Text>
      </View>
    )
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.surfaceAlt }}
      contentContainerStyle={{ padding: 16, paddingBottom: 36 }}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={c.accent} />}
    >
      <View style={{ backgroundColor: c.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: c.border, marginBottom: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
          <Text style={{ color: c.text, fontSize: 20, fontWeight: '700' }}>Pay loan</Text>
          <BalanceToggle />
        </View>
        <Text style={{ color: c.textMuted, fontSize: 13, lineHeight: 19 }}>
          Select a loan to initiate payment or inspect its full reducing-balance amortization repayment schedule.
        </Text>
      </View>

      {repayableLoans.length === 0 ? (
        <View style={{ backgroundColor: c.surface, borderRadius: 16, borderWidth: 1, borderColor: c.border }}>
          <EmptyState
            icon="cash"
            title="No loans to pay"
            description="Active and approved loans from your SACCOs will appear here."
          />
        </View>
      ) : (
        repayableLoans.map((loan) => {
          const membership: Membership | undefined = memberships.find(
            (item) => item.sacco_slug === loan.sacco_slug || item.sacco_name === loan.sacco_name
          )
          const amountDue = loan.next_payment_amount
          return (
            <View
              key={loan.id}
              style={{ backgroundColor: c.surface, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: c.border, marginBottom: 12 }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <View>
                  <Text style={{ color: c.text, fontSize: 15, fontWeight: '700' }}>{loan.sacco_name || membership?.sacco_name}</Text>
                  <Text style={{ color: c.textFaint, fontSize: 12, marginTop: 2 }}>{loan.loan_product_label}</Text>
                </View>
                <View style={{ backgroundColor: 'rgba(16,185,129,0.1)', borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3 }}>
                  <Text style={{ color: c.success, fontSize: 12, fontWeight: '700' }}>{loan.status.replace(/_/g, ' ')}</Text>
                </View>
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 8, borderTopWidth: 0.5, borderTopColor: c.border }}>
                <Text style={{ color: c.textMuted, fontSize: 13 }}>Amount due</Text>
                <Text style={{ color: c.text, fontSize: 14, fontWeight: '700' }}>{amountDue == null ? 'View schedule' : money(amountDue)}</Text>
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 8 }}>
                <Text style={{ color: c.textMuted, fontSize: 13 }}>Outstanding Balance</Text>
                <Text style={{ color: c.text, fontSize: 13, fontWeight: '600' }}>
                  {loan.balance_remaining == null ? 'Unavailable' : money(loan.balance_remaining)}
                </Text>
              </View>

              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setSelectedScheduleLoan(loan)}
                  style={{ flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: c.accent, alignItems: 'center', backgroundColor: 'rgba(109, 40, 217, 0.05)' }}
                >
                  <Text style={{ color: c.accent, fontSize: 13, fontWeight: '700' }}>View Schedule</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() =>
                    router.push({
                      pathname: '/sacco/[slug]/pay',
                      params: {
                        slug: loan.sacco_slug || membership?.sacco_slug || '',
                        type: 'repayment',
                        loanId: loan.id,
                      },
                    })
                  }
                  style={{ flex: 1, paddingVertical: 10, borderRadius: 10, backgroundColor: c.accent, alignItems: 'center' }}
                >
                  <Text style={{ color: c.onAccent, fontSize: 13, fontWeight: '700' }}>Pay via M-Pesa</Text>
                </TouchableOpacity>
              </View>
            </View>
          )
        })
      )}

      {/* Repayment Schedule Drawer Modal */}
      <Modal visible={Boolean(selectedScheduleLoan)} animationType="slide" transparent>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: c.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 18, maxHeight: '85%' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <View>
                <Text style={{ color: c.text, fontSize: 17, fontWeight: '700' }}>Amortization Schedule</Text>
                <Text style={{ color: c.textMuted, fontSize: 13 }}>{selectedScheduleLoan?.loan_product_label || 'Loan'} • {currencyCode()} {(selectedScheduleLoan?.amount_requested ?? 0).toLocaleString()}</Text>
              </View>
              <TouchableOpacity onPress={() => setSelectedScheduleLoan(null)} style={{ padding: 6 }}>
                <Icon name="close" size={18} color={c.textMuted} />
              </TouchableOpacity>
            </View>

            {loadingSchedule ? (
              <View style={{ paddingVertical: 40, alignItems: 'center' }}>
                <ActivityIndicator color={c.accent} size="large" />
                <Text style={{ color: c.textMuted, fontSize: 13, marginTop: 12 }}>Fetching schedule breakdown...</Text>
              </View>
            ) : scheduleError ? (
              <View style={{ paddingVertical: 30, alignItems: 'center' }}>
                <Text style={{ color: c.danger, fontSize: 14, fontWeight: '600', marginBottom: 4 }}>Couldn&apos;t load the schedule</Text>
                <Text style={{ color: c.textMuted, fontSize: 13, textAlign: 'center', marginBottom: 12 }}>Check your connection and try again.</Text>
                <TouchableOpacity
                  onPress={() => void schedule.refetch()}
                  style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: c.accent }}
                >
                  <Text style={{ color: c.accent, fontSize: 13, fontWeight: '700' }}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : scheduleData.length === 0 ? (
              <View style={{ paddingVertical: 30, alignItems: 'center' }}>
                <Text style={{ color: c.textMuted, fontSize: 14 }}>No schedule generated for this loan yet.</Text>
              </View>
            ) : (
              <ScrollView style={{ marginTop: 4 }}>
                {scheduleData.map((item) => {
                  const isPaid = item.status === 'PAID'
                  const isOverdue = item.status === 'OVERDUE'
                  return (
                    <View
                      key={item.instalment_number}
                      style={{
                        backgroundColor: c.surfaceAlt,
                        borderRadius: 12,
                        padding: 12,
                        marginBottom: 10,
                        borderWidth: 1,
                        borderColor: isPaid ? 'rgba(16,185,129,0.3)' : isOverdue ? 'rgba(239,68,68,0.3)' : c.border,
                      }}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <Text style={{ color: c.text, fontSize: 14, fontWeight: '700' }}>Instalment #{item.instalment_number}</Text>
                        <View
                          style={{
                            paddingHorizontal: 8,
                            paddingVertical: 2,
                            borderRadius: 12,
                            backgroundColor: isPaid ? 'rgba(16,185,129,0.15)' : isOverdue ? 'rgba(239,68,68,0.15)' : 'rgba(245,158,11,0.15)',
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: '700',
                              color: isPaid ? c.success : isOverdue ? c.danger : c.warning,
                            }}
                          >
                            {item.status}
                          </Text>
                        </View>
                      </View>

                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                        <Text style={{ color: c.textMuted, fontSize: 12 }}>Due Date</Text>
                        <Text style={{ color: c.text, fontSize: 12, fontWeight: '600' }}>{formatBusinessDate(item.due_date)}</Text>
                      </View>

                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                        <Text style={{ color: c.textMuted, fontSize: 12 }}>Principal / Interest</Text>
                        <Text style={{ color: c.text, fontSize: 12 }}>
                          {item.principal === null ? '—' : money(item.principal)} / {item.interest === null ? '—' : money(item.interest)}
                        </Text>
                      </View>

                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 6, borderTopWidth: 0.5, borderTopColor: c.border }}>
                        <Text style={{ color: c.text, fontSize: 13, fontWeight: '700' }}>Scheduled amount</Text>
                        <Text style={{ color: c.accent, fontSize: 13, fontWeight: '700' }}>{money(item.amount)}</Text>
                      </View>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Text style={{ color: c.textMuted }}>Paid</Text>
                        <Text style={{ color: c.text }}>{money(item.paid_amount)}</Text>
                      </View>
                    </View>
                  )
                })}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </ScrollView>
  )
}
