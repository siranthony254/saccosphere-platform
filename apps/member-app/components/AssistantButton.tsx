import { useEffect, useState } from 'react'
import { Keyboard, Platform, TouchableOpacity } from 'react-native'
import { router, usePathname } from 'expo-router'
import { Icon } from './ui/Icon'
import { isMainTabPath } from '../lib/navigation'
import { useTheme } from '../theme/ThemeProvider'

const SIZE = 56
const GAP = 14

/** Space the main tabs leave at the end of their content so the button never covers it. */
export const ASSISTANT_CLEARANCE = SIZE + GAP * 2

/** Floating SACCO Assistant button, shown on the four main tabs only. */
export function AssistantButton({ tabBarHeight }: { tabBarHeight: number }) {
  const { colors: c } = useTheme()
  const pathname = usePathname()
  const [typing, setTyping] = useState(false)

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setTyping(true))
    const hide = Keyboard.addListener('keyboardDidHide', () => setTyping(false))
    return () => { show.remove(); hide.remove() }
  }, [])

  if (typing || !isMainTabPath(pathname)) return null

  return (
    <TouchableOpacity
      onPress={() => router.push('/(member)/assistant')}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel="Open SACCO Assistant"
      style={{
        position: 'absolute',
        right: GAP,
        bottom: tabBarHeight + GAP,
        width: SIZE,
        height: SIZE,
        borderRadius: SIZE / 2,
        backgroundColor: c.accent,
        alignItems: 'center',
        justifyContent: 'center',
        elevation: 8,
        ...Platform.select({
          web: { boxShadow: '0px 4px 14px rgba(0,0,0,0.3)' },
          default: { shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } },
        }),
      }}
    >
      <Icon name="assistant" size={28} color={c.onAccent} />
    </TouchableOpacity>
  )
}
