import { useState } from 'react'
import { ScrollView, Text, TouchableOpacity, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { router, useLocalSearchParams } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { legalDocs } from '@saccosphere/api-client'
import { availableApis } from '@saccosphere/schemas'
import { Icon } from '../../components/ui/Icon'
import { LegalText } from '../../components/ui/LegalText'
import { Skeleton } from '../../components/ui/Skeleton'
import { useTheme } from '../../theme/ThemeProvider'

const day = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('en-KE', { day: 'numeric', month: 'long', year: 'numeric' })

/** Terms of use and the privacy notice (F-43). The same text as on the website; no sign-in needed to read it. */
export default function LegalScreen() {
  const { kind } = useLocalSearchParams<{ kind?: string }>()
  return kind ? <Document kind={kind} /> : <List />
}

function Header({ title, subtitle, back }: { title: string; subtitle?: string; back?: () => void }) {
  const { colors: c } = useTheme()
  const insets = useSafeAreaInsets()
  return <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: 14, backgroundColor: c.bg,
    borderBottomWidth: 0.5, borderBottomColor: c.border }}>
    {back ? <TouchableOpacity onPress={back} accessibilityRole="button" accessibilityLabel="Back" style={{ marginBottom: 8 }}>
      <Icon name="arrow-right" rotate={180} size={20} color={c.text} />
    </TouchableOpacity> : null}
    <Text style={{ color: c.text, fontSize: 22, fontFamily: 'Fraunces_700Bold' }}>{title}</Text>
    {subtitle ? <Text style={{ color: c.textMuted, fontSize: 13, marginTop: 3 }}>{subtitle}</Text> : null}
  </View>
}

function List() {
  const { colors: c } = useTheme()
  const list = useQuery({ queryKey: ['legal-public'], queryFn: legalDocs.publicList, enabled: availableApis.legalDocs, retry: false })
  return <View style={{ flex: 1 }}>
    <Header title="Terms and privacy" subtitle="How the app works for you, and how your data is looked after" />
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      {!availableApis.legalDocs ? <Text style={{ color: c.textMuted }}>These documents are not available yet. Ask your SACCO for a copy.</Text> : null}
      {list.isLoading ? <View style={{ gap: 12 }}><Skeleton height={86} borderRadius={16} /><Skeleton height={86} borderRadius={16} /></View> : null}
      {list.error ? <Text style={{ color: c.danger }}>Could not load the documents. Check your connection and try again.</Text> : null}
      {list.data?.filter(doc => doc.audience === 'MEMBER').map(doc => <TouchableOpacity key={doc.kind} accessibilityRole="button"
        onPress={() => router.push({ pathname: '/legal', params: { kind: doc.kind } })}
        style={{ backgroundColor: c.surface, borderRadius: 16, borderWidth: 1, borderColor: c.border, padding: 16,
          flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: c.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={doc.kind === 'PRIVACY_NOTICE' ? 'lock' : 'file'} size={20} color={c.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: c.text, fontSize: 15, fontWeight: '700' }}>{doc.title}</Text>
          <Text style={{ color: c.textMuted, fontSize: 12, marginTop: 3 }}>
            {doc.coming ? `Updated version from ${day(doc.coming.effective_from)}` : doc.in_force ? `In force since ${day(doc.in_force.effective_from)}` : ''}
          </Text>
        </View>
        {doc.coming ? <View style={{ backgroundColor: c.accent, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}>
          <Text style={{ color: c.onAccent, fontSize: 10, fontWeight: '800', letterSpacing: 0.5 }}>UPDATED</Text></View> : null}
        <Icon name="arrow-right" size={16} color={c.textFaint} />
      </TouchableOpacity>)}
      <Text style={{ color: c.textFaint, fontSize: 12, lineHeight: 18, marginTop: 6 }}>
        Your savings, loans and rights as a member are set by your SACCO&apos;s by-laws and policies. Questions? Use Support in the app.
      </Text>
    </ScrollView>
  </View>
}

function Document({ kind }: { kind: string }) {
  const { colors: c } = useTheme()
  const detail = useQuery({ queryKey: ['legal-public', kind], queryFn: () => legalDocs.publicDetail(kind), enabled: availableApis.legalDocs, retry: false })
  const doc = detail.data
  const [showComing, setShowComing] = useState(false)
  const version = (showComing || !doc?.in_force ? doc?.coming : doc?.in_force) ?? doc?.in_force
  return <View style={{ flex: 1 }}>
    <Header title={doc?.title ?? 'Loading…'} back={() => router.back()}
      subtitle={version ? `${version === doc?.coming ? 'Takes effect' : 'In force since'} ${day(version.effective_from)}` : undefined} />
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48, gap: 14 }}>
      {detail.isLoading ? <View style={{ gap: 10 }}>{[90, 70, 95, 60].map((w, i) => <Skeleton key={i} width={`${w}%`} height={14} />)}</View> : null}
      {detail.error ? <Text style={{ color: c.danger }}>Could not load this document. Please try again.</Text> : null}
      {doc?.coming && doc.in_force ? <View style={{ flexDirection: 'row', gap: 8 }}>
        {[false, true].map(coming => <TouchableOpacity key={String(coming)} onPress={() => setShowComing(coming)} accessibilityRole="button"
          accessibilityState={{ selected: showComing === coming }}
          style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1,
            borderColor: showComing === coming ? c.accent : c.border, backgroundColor: showComing === coming ? c.accentSoft : 'transparent' }}>
          <Text style={{ color: showComing === coming ? c.accent : c.textMuted, fontSize: 13, fontWeight: '600' }}>
            {coming ? `From ${day(doc.coming!.effective_from)}` : 'In force now'}</Text>
        </TouchableOpacity>)}
      </View> : null}
      {version?.legal_review_pending ? <View accessibilityRole="alert" style={{ flexDirection: 'row', gap: 10, padding: 12, borderRadius: 12,
        backgroundColor: 'rgba(220, 38, 38, 0.1)', borderWidth: 1, borderColor: 'rgba(220, 38, 38, 0.35)' }}>
        <Icon name="warning" size={18} color={c.danger} />
        <Text style={{ color: c.danger, flex: 1, fontSize: 13, lineHeight: 19 }}>This is a working draft. It has not yet been reviewed by a lawyer and may change before it is final.</Text>
      </View> : null}
      {version && version === doc?.coming ? <View style={{ padding: 12, borderRadius: 12, backgroundColor: c.accentSoft }}>
        <Text style={{ color: c.text, fontSize: 13, lineHeight: 19 }}><Text style={{ fontWeight: '700' }}>What changed: </Text>{version.summary}</Text>
      </View> : null}
      {version?.body ? <LegalText body={version.body} /> : null}
    </ScrollView>
  </View>
}
