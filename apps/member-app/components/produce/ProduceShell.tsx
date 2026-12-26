import type { ReactNode } from 'react'
import { ActivityIndicator, RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { router, useLocalSearchParams } from 'expo-router'
import { Icon } from '../ui/Icon'
import { useTheme } from '../../theme/ThemeProvider'
import { useMemberships } from '../../hooks/useMembership'
import { getActiveMemberships } from '../../lib/membership'

/** The active membership behind /sacco/[slug]/..., or null while loading or if not a member. */
export function useSlugMembership() {
  const { slug } = useLocalSearchParams<{ slug?: string }>()
  const memberships = useMemberships()
  const membership = getActiveMemberships(memberships.data).find(m => m.sacco_slug === slug) ?? null
  return { membership, loading: memberships.isLoading }
}

/** Shared page frame for the member's own screens in one SACCO (milk, coffee, overdraft). */
export function ProduceShell({ title, subtitle, loading, error, refreshing, onRefresh, children }: {
  title: string; subtitle?: string; loading: boolean; error?: string | null
  refreshing: boolean; onRefresh: () => void; children?: ReactNode
}) {
  const { colors: c } = useTheme()
  const insets = useSafeAreaInsets()
  return (
    <ScrollView
      contentContainerStyle={{ paddingBottom: insets.bottom + 24, paddingTop: 12 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.success} />}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingBottom: 14, borderBottomWidth: 0.5, borderBottomColor: c.border }}>
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back" style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="arrow-right" size={16} color={c.textMuted} rotate={180} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={{ color: c.text, fontSize: 19, fontWeight: '700' }}>{title}</Text>
          {subtitle ? <Text style={{ color: c.textMuted, fontSize: 12 }}>{subtitle}</Text> : null}
        </View>
      </View>
      <View style={{ paddingHorizontal: 16, paddingTop: 16, gap: 12 }}>
        {loading ? <ActivityIndicator color={c.success} style={{ marginTop: 32 }} />
          : error ? <Text style={{ color: c.textMuted, fontSize: 14, textAlign: 'center', marginTop: 32 }}>{error}</Text>
          : children}
      </View>
    </ScrollView>
  )
}

export function Card({ title, children }: { title?: string; children: ReactNode }) {
  const { colors: c } = useTheme()
  return (
    <View style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 12, padding: 14, gap: 8 }}>
      {title ? <Text style={{ color: c.textMuted, fontSize: 12, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase' }}>{title}</Text> : null}
      {children}
    </View>
  )
}

export function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  const { colors: c } = useTheme()
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <Text style={{ color: c.textMuted, fontSize: 13, flex: 1 }}>{label}</Text>
      <Text style={{ color: c.text, fontSize: 13, fontWeight: strong ? '700' : '500', textAlign: 'right' }}>{value}</Text>
    </View>
  )
}

export function Muted({ children }: { children: ReactNode }) {
  const { colors: c } = useTheme()
  return <Text style={{ color: c.textMuted, fontSize: 13 }}>{children}</Text>
}

export function errorText(error: unknown, fallback: string) {
  const status = (error as { status?: number } | null)?.status
  if (status === 403 || status === 404) return 'This is not available for this SACCO.'
  const message = (error as { message?: unknown } | null)?.message
  return typeof message === 'string' && message ? message : fallback
}

export function shortDate(value: string | null | undefined) {
  if (!value) return '—'
  const d = new Date(value.length === 10 ? value + 'T00:00:00' : value)
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' })
}
