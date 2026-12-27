import type { ReactNode } from 'react'
import { Text, View } from 'react-native'
import { useTheme } from '../../theme/ThemeProvider'

/**
 * A platform document from its plain text, the same rules as the admin
 * portals: "## " heading, "- " bullet (two-space lines continue it), blank
 * line = new paragraph, **bold**, and "[To confirm: …]" in red.
 */
export function LegalText({ body }: { body: string }) {
  const { colors: c } = useTheme()
  const blocks: ReactNode[] = []
  let paragraph: string[] = []
  let bullets: string[] = []
  const text = { color: c.text, fontSize: 15, lineHeight: 23 }
  const flushParagraph = () => {
    if (paragraph.length) blocks.push(<Text key={blocks.length} style={text}>{inline(paragraph.join(' '), c.danger)}</Text>)
    paragraph = []
  }
  const flushBullets = () => {
    if (bullets.length) blocks.push(<View key={blocks.length} style={{ gap: 8 }}>
      {bullets.map((b, i) => <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: c.accent, marginTop: 9 }} />
        <Text style={[text, { flex: 1 }]}>{inline(b, c.danger)}</Text>
      </View>)}
    </View>)
    bullets = []
  }
  for (const raw of body.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trimEnd()
    if (!line.trim()) { flushParagraph(); flushBullets(); continue }
    if (line.startsWith('## ')) {
      flushParagraph(); flushBullets()
      blocks.push(<Text key={blocks.length} accessibilityRole="header"
        style={{ color: c.text, fontSize: 17, fontWeight: '700', marginTop: 10, fontFamily: 'Fraunces_700Bold' }}>{line.slice(3)}</Text>)
    } else if (line.startsWith('- ')) {
      flushParagraph(); bullets.push(line.slice(2))
    } else if (line.startsWith('  ') && bullets.length) {
      bullets[bullets.length - 1] += ' ' + line.trim()
    } else {
      flushBullets(); paragraph.push(line.trim())
    }
  }
  flushParagraph(); flushBullets()
  return <View style={{ gap: 12 }}>{blocks}</View>
}

function inline(value: string, danger: string): ReactNode[] {
  const parts: ReactNode[] = []
  let last = 0
  for (const match of value.matchAll(/(\*\*[^*]+\*\*|\[To confirm:[^\]]*\])/g)) {
    const at = match.index ?? 0
    if (at > last) parts.push(value.slice(last, at))
    const piece = match[0]
    parts.push(piece.startsWith('**')
      ? <Text key={at} style={{ fontWeight: '700' }}>{piece.slice(2, -2)}</Text>
      : <Text key={at} style={{ color: danger, fontWeight: '600' }}>{piece}</Text>)
    last = at + piece.length
  }
  if (last < value.length) parts.push(value.slice(last))
  return parts
}
