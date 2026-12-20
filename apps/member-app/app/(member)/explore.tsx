import { useRef } from 'react'
import { Text, TouchableOpacity, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { FinancialsSection } from '../../components/explore/FinancialsSection'
import { SaccosSection } from '../../components/explore/SaccosSection'
import { ServicesSection } from '../../components/explore/ServicesSection'
import { EXPLORE_SECTIONS, toExploreSection, type ExploreSection } from '../../lib/navigation'
import { useTheme } from '../../theme/ThemeProvider'

const LABELS: Record<ExploreSection, string> = { saccos: 'SACCOs', services: 'Services', financials: 'Financials' }
const SCREENS: Record<ExploreSection, () => React.ReactNode> = {
  saccos: SaccosSection,
  services: ServicesSection,
  financials: FinancialsSection,
}

export default function ExploreScreen() {
  const { colors: c } = useTheme()
  const params = useLocalSearchParams<{ section?: string }>()
  const active = toExploreSection(params.section)
  // A section loads on first visit, then stays mounted so a search or scroll
  // position survives switching between them.
  const visited = useRef(new Set<ExploreSection>())
  visited.current.add(active)

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 14, paddingVertical: 10, backgroundColor: c.bg, borderBottomWidth: 0.5, borderBottomColor: c.border }}>
        <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: c.surface, borderRadius: 12, borderWidth: 1, borderColor: c.border, padding: 4 }}>
          {EXPLORE_SECTIONS.map((section) => {
            const selected = section === active
            return (
              <TouchableOpacity
                key={section}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                onPress={() => router.setParams({ section })}
                style={{ flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 9, backgroundColor: selected ? c.accent : 'transparent' }}
              >
                <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '700', color: selected ? c.onAccent : c.textMuted }}>{LABELS[section]}</Text>
              </TouchableOpacity>
            )
          })}
        </View>
      </View>

      {EXPLORE_SECTIONS.filter((section) => visited.current.has(section)).map((section) => {
        const Section = SCREENS[section]
        return (
          <View key={section} style={{ flex: 1, display: section === active ? 'flex' : 'none' }}>
            <Section />
          </View>
        )
      })}
    </View>
  )
}
