
import { useState, useEffect, useMemo } from 'react'
import { View, Text, ScrollView, TouchableOpacity, RefreshControl } from 'react-native'
import { router } from 'expo-router'
import { useSaccos } from '../../hooks/useSaccos'
import { useMemberships } from '../../hooks/useMembership'
import { getActiveMemberships } from '../../lib/membership'
import { useRecentlyViewedStore } from '../../store/useRecentlyViewedStore'
import { Icon } from '../ui/Icon'
import { Badge } from '../ui/Badge'
import { DiscoverHero } from '../discover/DiscoverHero'
import { ASSISTANT_CLEARANCE } from '../AssistantButton'
import { Skeleton } from '../ui/Skeleton'
import { EmptyState } from '../ui/EmptyState'
import { useTheme } from '../../theme/ThemeProvider'
import { organisationProfiles, type OrganisationType } from '@saccosphere/schemas'

/** The shared Explore list holds every kind of organisation the platform has
 *  switched on, so its words stay general and each card says what it is. */
const typeOf = (s: { organisation_type?: string }) => (s.organisation_type ?? 'SACCO') as OrganisationType
const typeLabel = (t: string) => organisationProfiles[t as OrganisationType]?.label ?? t


export function SaccosSection() {
  const { colors: c } = useTheme()
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [sector, setSector] = useState('All')
  const [orgType, setOrgType] = useState('All')

  // Debounce search to reduce API calls
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search)
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  const { data: saccos, isLoading, isError, isRefetching, refetch } = useSaccos({
    search: debouncedSearch || undefined,
    sector: sector === 'All' ? undefined : sector,
  })
  const { data: memberships } = useMemberships()
  const activeMemberships = getActiveMemberships(memberships ?? [])
  const memberSaccoSlugs = new Set(activeMemberships.map(m => m.sacco_slug))
  const types = useMemo(() => Array.from(new Set((saccos ?? []).map(typeOf))).sort(), [saccos])
  const onlySaccos = types.length <= 1 && (types[0] ?? 'SACCO') === 'SACCO'
  const visibleSaccos = saccos?.filter(sacco => !memberSaccoSlugs.has(sacco.slug) && (orgType === 'All' || typeOf(sacco) === orgType)) ?? []
  const recentlyViewed = useRecentlyViewedStore((s) => s.items).filter((item) => !memberSaccoSlugs.has(item.slug))

  // Extract unique sectors from loaded SACCOs
  const sectors = useMemo(() => {
    const uniqueSectors = new Set(saccos?.map(s => s.sector).filter(Boolean) ?? [])
    return ['All', ...Array.from(uniqueSectors).sort()]
  }, [saccos])

  return (
      <ScrollView
        contentContainerStyle={{ paddingBottom: ASSISTANT_CLEARANCE }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={c.accent} />}
      >
      <DiscoverHero search={search} onSearchChange={setSearch} />

      {/* Recently viewed */}
      {!search && recentlyViewed.length > 0 && (
        <View style={{ paddingVertical: 12, borderBottomWidth: 0.5, borderBottomColor: c.border }}>
          <Text style={{ color: c.textMuted, fontSize: 13, fontWeight: '600', marginBottom: 10, paddingHorizontal: 16 }}>Recently viewed</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}>
            {recentlyViewed.map((item) => (
              <TouchableOpacity
                key={item.slug}
                style={{ alignItems: 'center', width: 68 }}
                onPress={() => router.push({ pathname: '/(member)/discover/[slug]', params: { slug: item.slug } })}
              >
                <View style={{ width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: item.color || c.accent, marginBottom: 6 }}>
                  <Text style={{ color: '#fff', fontSize: 14, fontWeight: '700' }}>{item.initials}</Text>
                </View>
                <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '600', color: c.textMuted, textAlign: 'center' }}>
                  {item.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Header */}
      <View style={{ paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 0.5, borderBottomColor: c.border }}>
        <Text style={{ color: c.text, fontSize: 20, fontWeight: '700' }}>{onlySaccos ? 'Find a SACCO' : 'Find an organisation to join'}</Text>
        <Text style={{ color: c.textMuted, fontSize: 13, marginTop: 2 }}>{onlySaccos ? `${saccos?.length ?? 0} SACCOs` : `${saccos?.length ?? 0} to choose from · ${types.map(t => organisationProfiles[t]?.plural ?? t).join(', ')}`}</Text>
      </View>

      {/* Member SACCOs section */}
      {activeMemberships.length > 0 && (
        <View style={{ paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 0.5, borderBottomColor: c.border }}>
          <Text style={{ color: c.text, fontSize: 13, fontWeight: '600', marginBottom: 10 }}>{onlySaccos ? 'Your SACCOs' : 'Your memberships'}</Text>
          {activeMemberships.map(membership => (
            <TouchableOpacity
              key={membership.id}
              style={{ backgroundColor: c.surface, borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: c.border }}
              onPress={() => router.push({ pathname: '/sacco/[slug]', params: { slug: membership.sacco_slug } })}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ width: 40, height: 40, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: membership.sacco_color || c.accent }}>
                  <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>{membership.sacco_initials || 'SA'}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: c.text, fontSize: 13, fontWeight: '600' }}>{membership.sacco_name}</Text>
                  <Text style={{ color: c.textMuted, fontSize: 13 }}>Member {membership.member_number}</Text>
                </View>
                <Badge label="Active" variant="success" />
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Organisation type pills, only when more than one type is listed */}
      {types.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 8, gap: 8 }}>
          {['All', ...types].map(t => (
            <TouchableOpacity key={t} accessibilityRole="button" accessibilityState={{ selected: orgType === t }} style={{ paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, borderWidth: 1, backgroundColor: orgType === t ? c.text : c.surface, borderColor: orgType === t ? c.text : c.border }} onPress={() => setOrgType(t)}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: orgType === t ? c.bg : c.textMuted }}>{t === 'All' ? 'All types' : organisationProfiles[t as OrganisationType]?.plural ?? t}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {/* Sector pills */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 12, gap: 8 }}>
        {sectors.map(s => (
          <TouchableOpacity key={s} style={{ paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, borderWidth: 1, backgroundColor: sector === s ? c.accent : c.surface, borderColor: sector === s ? c.accent : c.border }} onPress={() => setSector(s)}>
            <Text style={{ fontSize: 13, fontWeight: '500', color: sector === s ? c.onAccent : c.textMuted }}>{s}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Results */}
      <View style={{ paddingHorizontal: 14 }}>
        {isLoading ? (
          [1,2,3].map(i => <Skeleton key={i} height={160} borderRadius={12} style={{ marginBottom: 12 }} />)
        ) : isError ? (
          <EmptyState
            icon="error"
            title="Could not load the list"
            description="Check your connection and try again."
          >
            <TouchableOpacity onPress={() => refetch()} style={{ alignItems: 'center', paddingVertical: 8 }}>
              <Text style={{ color: c.accent, fontSize: 13, fontWeight: '600' }}>Try again</Text>
            </TouchableOpacity>
          </EmptyState>
        ) : visibleSaccos.length === 0 ? (
          <EmptyState
            icon="search"
            title="Nothing found"
            description={search ? `Nothing matches "${search}". Try a different name, sector, or county.` : 'Try a different filter.'}
          />
        ) : visibleSaccos.map(sacco => (
          <TouchableOpacity
            key={sacco.id}
            style={{ backgroundColor: c.surface, borderRadius: 12, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: c.border }}
            onPress={() => router.push({ pathname: '/(member)/discover/[slug]', params: { slug: sacco.slug } })}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 }}>
              <View style={{ width: 42, height: 42, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: sacco.color }}>
                <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>{sacco.initials}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.text, fontSize: 13, fontWeight: '600' }}>{sacco.name}</Text>
                <Text style={{ color: c.textMuted, fontSize: 13 }}>{onlySaccos ? '' : `${typeLabel(typeOf(sacco))} · `}{sacco.sector} · {sacco.county}</Text>
              </View>
              <Badge
                label={sacco.membership_type === 'open' ? 'Open' : 'Restricted'}
                variant={sacco.membership_type === 'open' ? 'success' : 'warning'}
              />
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-around', backgroundColor: c.surfaceAlt, borderRadius: 8, padding: 10, marginBottom: 12 }}>
              <View style={{ alignItems: 'center' }}>
                <Text style={{ color: c.text, fontSize: 13, fontWeight: '700' }}>{sacco.member_count.toLocaleString()}</Text>
                <Text style={{ color: c.textMuted, fontSize: 13, marginTop: 2 }}>Members</Text>
              </View>
              <View style={{ alignItems: 'center' }}>
                <Text style={{ color: c.text, fontSize: 13, fontWeight: '700' }}>{sacco.default_interest_rate}%</Text>
                <Text style={{ color: c.textMuted, fontSize: 13, marginTop: 2 }}>Rate p.a.</Text>
              </View>

              <View style={{ alignItems: 'center' }}>
                <Text style={{ color: c.text, fontSize: 13, fontWeight: '700' }}>{sacco.loan_multiplier}×</Text>
                <Text style={{ color: c.textMuted, fontSize: 13, marginTop: 2 }}>Loan limit</Text>
              </View>
            </View>
            <View
              style={{ borderRadius: 8, padding: 10, alignItems: 'center', backgroundColor: sacco.membership_type === 'open' ? c.accent : c.surfaceAlt }}
              className="flex-row items-center justify-center gap-2"
            >
              <Text style={{ fontSize: 13, fontWeight: '600', color: sacco.membership_type === 'open' ? c.onAccent : c.textMuted }}>
                {sacco.membership_type === 'open' ? 'Apply to join' : 'Restricted membership'}
              </Text>
              {sacco.membership_type === 'open' && <Icon name="arrow-right" size={14} color={c.onAccent} />}
            </View>
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  )
}
