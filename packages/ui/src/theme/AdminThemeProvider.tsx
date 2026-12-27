import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { DARK_CSS, DARK_STYLE_ID } from './darkStyles'
import { GLASS_CSS, GLASS_STYLE_ID } from './glassStyles'
import { ADMIN_THEME_PRESETS, DEFAULT_ADMIN_THEME, type AdminThemeId, type AdminThemePreset } from './presets'

const STORAGE_KEY = 'saccosphere_admin_theme'
const MODE_KEY = 'saccosphere_admin_mode'

/** Light or dark, or follow the device's own setting. */
export type AdminAppearance = 'light' | 'dark' | 'system'
const APPEARANCES: AdminAppearance[] = ['light', 'dark', 'system']

function readStoredAppearance(): AdminAppearance {
  if (typeof window === 'undefined') return 'light'
  try {
    const stored = window.localStorage.getItem(MODE_KEY) as AdminAppearance | null
    if (stored && APPEARANCES.includes(stored)) return stored
  } catch {
    /* private mode / storage disabled */
  }
  return 'light'
}

function deviceIsDark(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-color-scheme: dark)').matches
}

interface AdminThemeContextValue {
  themeId: AdminThemeId
  preset: AdminThemePreset
  setThemeId: (id: AdminThemeId) => void
  presets: AdminThemePreset[]
  appearance: AdminAppearance
  setAppearance: (mode: AdminAppearance) => void
  /** What is showing now, after following the device if asked to. */
  dark: boolean
}

const AdminThemeContext = createContext<AdminThemeContextValue | null>(null)

// Stored as an "r g b" triplet (Tailwind's documented pattern for CSS
// variable colors - see tailwind.config.js's `withOpacity` helper) rather
// than the hex string, so existing opacity-modifier classes like
// bg-violet-50/30 keep working: Tailwind can't extract channels out of an
// opaque `var(--x)` hex value at build time, only combine a pre-split
// triplet with an alpha value at runtime.
function hexToRgbTriplet(hex: string): string {
  const clean = hex.replace('#', '')
  const r = parseInt(clean.substring(0, 2), 16)
  const g = parseInt(clean.substring(2, 4), 16)
  const b = parseInt(clean.substring(4, 6), 16)
  return `${r} ${g} ${b}`
}

function readStoredThemeId(fallback: AdminThemeId, presets: AdminThemePreset[]): AdminThemeId {
  if (typeof window === 'undefined') return fallback
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (stored && presets.some((p) => p.id === stored)) {
      return stored as AdminThemeId
    }
  } catch {
    /* private mode / storage disabled */
  }
  return fallback
}

/**
 * App-wide background theme for the admin portals. Mount once at the root
 * (main.tsx) — <AdminBackground/> inside AppShell reads it via context, so a
 * change in Settings is visible on every screen instantly with no per-page
 * wiring, the same way the member-app's single AppBackground works.
 */
export function AdminThemeProvider({
  children,
  defaultThemeId = DEFAULT_ADMIN_THEME,
  glass = false,
}: {
  children: ReactNode
  defaultThemeId?: AdminThemeId
  /** Offer the frosted-glass preset. Only set this in an app whose CSS
   *  carries the `[data-admin-theme="glass"]` styles. */
  glass?: boolean
}) {
  const presets = useMemo(
    () => ADMIN_THEME_PRESETS.filter((p) => glass || !p.glass),
    [glass]
  )
  const [themeId, setThemeIdState] = useState<AdminThemeId>(() => readStoredThemeId(defaultThemeId, presets))

  const setThemeId = (id: AdminThemeId) => {
    setThemeIdState(id)
    try {
      window.localStorage.setItem(STORAGE_KEY, id)
    } catch {
      /* ignore */
    }
  }

  const [appearance, setAppearanceState] = useState<AdminAppearance>(readStoredAppearance)
  const [systemDark, setSystemDark] = useState(deviceIsDark)
  const setAppearance = (mode: AdminAppearance) => {
    setAppearanceState(mode)
    try {
      window.localStorage.setItem(MODE_KEY, mode)
    } catch {
      /* ignore */
    }
  }
  useEffect(() => {
    if (appearance !== 'system' || !window.matchMedia) return
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const update = () => setSystemDark(query.matches)
    update()
    query.addEventListener?.('change', update)
    return () => query.removeEventListener?.('change', update)
  }, [appearance])
  const dark = appearance === 'dark' || (appearance === 'system' && systemDark)

  // Dark styles are added once and only act while data-admin-mode="dark".
  useLayoutEffect(() => {
    if (!document.getElementById(DARK_STYLE_ID)) {
      const style = document.createElement('style')
      style.id = DARK_STYLE_ID
      style.textContent = DARK_CSS
      document.head.appendChild(style)
    }
    document.documentElement.dataset.adminMode = dark ? 'dark' : 'light'
  }, [dark])

  const preset = useMemo(
    () => presets.find((p) => p.id === themeId) ?? presets[0],
    [themeId, presets]
  )

  // Every `accent-*` Tailwind class (see both apps' tailwind.config.js)
  // resolves to one of these custom properties, so switching themes
  // re-colors every button/active-nav-link/focus-ring/link app-wide with
  // no per-component wiring - only the CSS variables change.
  useLayoutEffect(() => {
    const root = document.documentElement
    for (const [shade, value] of Object.entries(preset.accent)) {
      root.style.setProperty(`--accent-${shade}`, hexToRgbTriplet(value))
    }
    // Lets app CSS restyle whole areas for one theme (the glass look).
    root.dataset.adminTheme = preset.id
  }, [preset])

  // Add the glass styles once, only in apps that offer the theme.
  useLayoutEffect(() => {
    if (!glass || document.getElementById(GLASS_STYLE_ID)) return
    const style = document.createElement('style')
    style.id = GLASS_STYLE_ID
    style.textContent = GLASS_CSS
    document.head.appendChild(style)
  }, [glass])

  const value = useMemo(
    () => ({ themeId, preset, setThemeId, presets, appearance, setAppearance, dark }),
    [themeId, preset, presets, appearance, dark]
  )

  return <AdminThemeContext.Provider value={value}>{children}</AdminThemeContext.Provider>
}

export function useAdminTheme(): AdminThemeContextValue {
  const ctx = useContext(AdminThemeContext)
  if (!ctx) throw new Error('useAdminTheme must be used within an AdminThemeProvider')
  return ctx
}
