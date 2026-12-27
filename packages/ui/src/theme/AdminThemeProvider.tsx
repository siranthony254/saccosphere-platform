import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { DARK_CSS, DARK_STYLE_ID } from './darkStyles'
import { GLASS_CSS, GLASS_STYLE_ID } from './glassStyles'
import { EXTRA_CSS, EXTRA_STYLE_ID } from './extraStyles'
import { brandPreset } from './brand'
import {
  ADMIN_THEME_PRESETS,
  DEFAULT_ADMIN_STYLE,
  DEFAULT_ADMIN_THEME,
  type AdminThemeId,
  type AdminThemePreset,
  type AdminContrast,
  type AdminDensity,
  type AdminThemeStyle,
} from './presets'

const STORAGE_KEY = 'saccosphere_admin_theme'
const MODE_KEY = 'saccosphere_admin_mode'
const STYLE_KEY = 'saccosphere_admin_style'
const CONTRAST_KEY = 'saccosphere_admin_contrast'
const DENSITY_KEY = 'saccosphere_admin_density'

function readStored<T extends string>(key: string, allowed: T[], fallback: T): T {
  if (typeof window === 'undefined') return fallback
  try {
    const stored = window.localStorage.getItem(key) as T | null
    if (stored && allowed.includes(stored)) return stored
  } catch {
    /* private mode / storage disabled */
  }
  return fallback
}

function store(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    /* ignore */
  }
}
/** Before Glass worked with every colour it was a theme of its own, saved as
 *  'glass'. Anyone who chose it keeps the same look: Teal in the Glass style. */
const OLD_GLASS_ID = 'glass'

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
  /** Classic or Glass. Always 'classic' in an app that does not offer Glass. */
  style: AdminThemeStyle
  setStyle: (style: AdminThemeStyle) => void
  /** Whether this app offers the Glass style at all. */
  offersGlass: boolean
  contrast: AdminContrast
  setContrast: (contrast: AdminContrast) => void
  density: AdminDensity
  setDensity: (density: AdminDensity) => void
  /** The SACCO admin passes its SACCO's brand colour here; it adds the
   *  "Our SACCO" colour to the choices. */
  setBrandColor: (hex: string | null) => void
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
    if (stored === OLD_GLASS_ID) return 'teal'
    // 'brand' waits for the SACCO's colour to load, so it is kept as chosen.
    if (stored && (stored === 'brand' || presets.some((p) => p.id === stored))) {
      return stored as AdminThemeId
    }
  } catch {
    /* private mode / storage disabled */
  }
  return fallback
}

function readStoredStyle(): AdminThemeStyle {
  if (typeof window === 'undefined') return DEFAULT_ADMIN_STYLE
  try {
    const stored = window.localStorage.getItem(STYLE_KEY)
    if (stored === 'classic' || stored === 'glass') return stored
    if (window.localStorage.getItem(STORAGE_KEY) === OLD_GLASS_ID) return 'glass'
  } catch {
    /* private mode / storage disabled */
  }
  return DEFAULT_ADMIN_STYLE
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
  /** Offer the frosted Glass style (in every colour). When offered, it is
   *  what the app opens in until someone picks Classic. */
  glass?: boolean
}) {
  const [brandColor, setBrandColor] = useState<string | null>(null)
  const brand = useMemo(() => brandPreset(brandColor), [brandColor])
  const presets = useMemo(() => (brand ? [...ADMIN_THEME_PRESETS, brand] : ADMIN_THEME_PRESETS), [brand])
  const [themeId, setThemeIdState] = useState<AdminThemeId>(() => readStoredThemeId(defaultThemeId, ADMIN_THEME_PRESETS))
  const [contrast, setContrastState] = useState<AdminContrast>(() => readStored(CONTRAST_KEY, ['standard', 'high'], 'standard'))
  const [density, setDensityState] = useState<AdminDensity>(() => readStored(DENSITY_KEY, ['comfortable', 'compact'], 'comfortable'))
  const setContrast = (next: AdminContrast) => { setContrastState(next); store(CONTRAST_KEY, next) }
  const setDensity = (next: AdminDensity) => { setDensityState(next); store(DENSITY_KEY, next) }

  const setThemeId = (id: AdminThemeId) => {
    setThemeIdState(id)
    try {
      window.localStorage.setItem(STORAGE_KEY, id)
    } catch {
      /* ignore */
    }
  }

  const [storedStyle, setStyleState] = useState<AdminThemeStyle>(readStoredStyle)
  const style: AdminThemeStyle = glass ? storedStyle : 'classic'
  const setStyle = (next: AdminThemeStyle) => {
    setStyleState(next)
    try {
      window.localStorage.setItem(STYLE_KEY, next)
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
    () =>
      presets.find((p) => p.id === themeId) ??
      presets.find((p) => p.id === defaultThemeId) ??
      presets[0],
    [themeId, presets, defaultThemeId]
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
    // The Glass style's colours for this preset (see glassStyles.ts).
    const t = preset.glassTint
    const vars: Record<string, string> = {
      'wash-1': t.wash[0], 'wash-2': t.wash[1], 'wash-3': t.wash[2], body: t.body,
      'blob-a1': t.blobA[0], 'blob-a2': t.blobA[1], 'blob-b1': t.blobB[0], 'blob-b2': t.blobB[1],
      sidebar: t.sidebar, shadow: t.shadow,
      'dark-1': t.dark.wash[0], 'dark-2': t.dark.wash[1], 'dark-3': t.dark.wash[2],
      'dark-body': t.dark.body, 'dark-panel': t.dark.panel,
    }
    for (const [name, value] of Object.entries(vars)) root.style.setProperty(`--glass-${name}`, value)
    root.dataset.adminTheme = preset.id
    // A colour's own page tone, sidebar and headings (Reserve, Ivory).
    if (preset.canvas) {
      root.style.setProperty('--admin-canvas', preset.canvas.light)
      root.style.setProperty('--admin-canvas-dark', preset.canvas.dark)
    }
    if (preset.sidebar) root.style.setProperty('--admin-sidebar', preset.sidebar)
    root.dataset.adminCanvas = preset.canvas ? 'on' : 'off'
    root.dataset.adminSidebar = preset.sidebar ? 'on' : 'off'
    root.dataset.adminSerif = preset.serifHeadings ? 'on' : 'off'
  }, [preset])

  useLayoutEffect(() => {
    if (!document.getElementById(EXTRA_STYLE_ID)) {
      const style = document.createElement('style')
      style.id = EXTRA_STYLE_ID
      style.textContent = EXTRA_CSS
      document.head.appendChild(style)
    }
    document.documentElement.dataset.adminContrast = contrast
    document.documentElement.dataset.adminDensity = density
  }, [contrast, density])

  // Lets app CSS restyle whole areas for the Glass style.
  useLayoutEffect(() => {
    document.documentElement.dataset.adminStyle = style
  }, [style])

  // Add the glass styles once, only in apps that offer the theme.
  useLayoutEffect(() => {
    if (!glass || document.getElementById(GLASS_STYLE_ID)) return
    const style = document.createElement('style')
    style.id = GLASS_STYLE_ID
    style.textContent = GLASS_CSS
    document.head.appendChild(style)
  }, [glass])

  const value = useMemo(
    () => ({
      themeId, preset, setThemeId, presets, style, setStyle, offersGlass: glass,
      contrast, setContrast, density, setDensity, setBrandColor,
      appearance, setAppearance, dark,
    }),
    [themeId, preset, presets, style, glass, contrast, density, appearance, dark]
  )

  return <AdminThemeContext.Provider value={value}>{children}</AdminThemeContext.Provider>
}

export function useAdminTheme(): AdminThemeContextValue {
  const ctx = useContext(AdminThemeContext)
  if (!ctx) throw new Error('useAdminTheme must be used within an AdminThemeProvider')
  return ctx
}
