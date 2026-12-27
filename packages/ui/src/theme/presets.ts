// Background + accent theme presets for the admin web apps (super-admin,
// sacco-admin). Each preset supplies:
//   - a full 50-700 accent color scale, applied app-wide via CSS custom
//     properties (see AdminThemeProvider) so every `accent-*` Tailwind
//     class (buttons, active nav links, focus rings, links) follows the
//     selected theme, not just the background.
//   - a pair of soft ambient glow colours rendered behind the content area
//     by <AdminBackground/> — `null` means flat, no glow/texture (the
//     original plain look, kept as an explicit opt-out).
//
// Deliberately excluded from this system: semantic status colors (mint for
// success, red for danger, amber for warning, blue for info). Those carry
// meaning independent of brand identity - an "Approve" button stays green
// regardless of which theme is selected.

export type AdminThemeId =
  | 'indigo' | 'mint' | 'violet' | 'sunset' | 'minimal' | 'teal' | 'reserve' | 'ivory'
  /** Built at run time from the SACCO's own brand colour (see brand.ts). */
  | 'brand'

/** Classic: solid cards on a soft glow. Glass: frosted cards over a slowly
 *  moving backdrop tinted in the chosen colour. Any colour works with either. */
export type AdminThemeStyle = 'classic' | 'glass'

/** Colours for the Glass style, per colour preset. Applied as CSS variables
 *  (see AdminThemeProvider and glassStyles.ts). */
export interface AdminGlassTint {
  /** Three stops of the light backdrop gradient, and the page colour behind it. */
  wash: [string, string, string]
  body: string
  /** The two drifting colour clouds: inner and outer colour of each. */
  blobA: [string, string]
  blobB: [string, string]
  /** Floating sidebar (stays dark so its white text reads). */
  sidebar: string
  /** "r g b" of the soft shadow under cards. */
  shadow: string
  /** The same backdrop in dark mode, plus the "r g b" of its smoked cards. */
  dark: { wash: [string, string, string]; body: string; panel: string }
}

export interface AdminColorScale {
  50: string
  100: string
  200: string
  300: string
  400: string
  500: string
  600: string
  700: string
}

export interface AdminThemePreset {
  id: AdminThemeId
  label: string
  description: string
  glow: { primary: string; secondary: string } | null
  swatch: string
  accent: AdminColorScale
  /** How this colour looks in the Glass style. */
  glassTint: AdminGlassTint
  /** Classic style only: a page colour of its own instead of the cool grey,
   *  for light and dark mode. */
  canvas?: { light: string; dark: string }
  /** Classic style only: a sidebar colour instead of the standard navy. */
  sidebar?: string
  /** Page and section headings in a serif face, for a quieter, formal look. */
  serifHeadings?: boolean
}

export const ADMIN_THEME_PRESETS: AdminThemePreset[] = [
  {
    id: 'indigo',
    label: 'Indigo',
    description: 'Super Admin default',
    glow: { primary: 'rgba(99,102,241,0.16)', secondary: 'rgba(139,92,246,0.10)' },
    swatch: '#6366F1',
    accent: {
      50: '#EEF2FF',
      100: '#E0E7FF',
      200: '#C7D2FE',
      300: '#A5B4FC',
      400: '#818CF8',
      500: '#6366F1',
      600: '#4F46E5',
      700: '#4338CA',
    },
    glassTint: {
      wash: ['#eff0fe', '#e4e7fb', '#e7eefa'],
      body: '#eaecfc',
      blobA: ['rgba(129, 140, 248, 0.5)', 'rgba(99, 102, 241, 0.22)'],
      blobB: ['rgba(56, 189, 248, 0.26)', 'rgba(139, 92, 246, 0.24)'],
      sidebar: 'rgba(30, 27, 75, 0.8)',
      shadow: '67 56 202',
      dark: { wash: ['#0a0b20', '#0f1030', '#0b1226'], body: '#08091c', panel: '20 22 50' },
    },
  },
  {
    id: 'mint',
    label: 'Mint',
    description: 'SACCO Admin default',
    glow: { primary: 'rgba(16,185,129,0.16)', secondary: 'rgba(5,150,105,0.10)' },
    swatch: '#10B981',
    accent: {
      50: '#ECFDF5',
      100: '#D1FAE5',
      200: '#A7F3D0',
      300: '#6EE7B7',
      400: '#34D399',
      500: '#10B981',
      600: '#047857',
      700: '#064E3B',
    },
    glassTint: {
      wash: ['#effcf6', '#e1f6ec', '#e5f4ef'],
      body: '#e4f7ee',
      blobA: ['rgba(52, 211, 153, 0.5)', 'rgba(16, 185, 129, 0.25)'],
      blobB: ['rgba(45, 212, 191, 0.28)', 'rgba(5, 150, 105, 0.22)'],
      sidebar: 'rgba(6, 46, 35, 0.8)',
      shadow: '4 120 87',
      dark: { wash: ['#041610', '#06201a', '#071a17'], body: '#03130e', panel: '12 32 26' },
    },
  },
  {
    id: 'violet',
    label: 'Violet',
    description: 'SaccoSphere brand accent',
    glow: { primary: 'rgba(139,92,246,0.16)', secondary: 'rgba(109,40,217,0.10)' },
    swatch: '#8B5CF6',
    accent: {
      50: '#EDE9FE',
      100: '#C4B5FD',
      200: '#A78BFA',
      300: '#8B5CF6',
      400: '#7C3AED',
      500: '#6D28D9',
      600: '#5018B8',
      700: '#3B0E8C',
    },
    glassTint: {
      wash: ['#f5f1fe', '#ece5fc', '#efe8fa'],
      body: '#efe9fd',
      blobA: ['rgba(167, 139, 250, 0.5)', 'rgba(139, 92, 246, 0.24)'],
      blobB: ['rgba(236, 72, 153, 0.2)', 'rgba(124, 58, 237, 0.24)'],
      sidebar: 'rgba(46, 16, 101, 0.8)',
      shadow: '91 33 182',
      dark: { wash: ['#0f0820', '#160c2e', '#120a26'], body: '#0c061a', panel: '30 18 54' },
    },
  },
  {
    id: 'sunset',
    label: 'Sunset',
    description: 'Warm amber & rose',
    glow: { primary: 'rgba(249,115,22,0.14)', secondary: 'rgba(244,63,94,0.10)' },
    swatch: '#F97316',
    accent: {
      50: '#FFF7ED',
      100: '#FFEDD5',
      200: '#FED7AA',
      300: '#FDBA74',
      400: '#FB923C',
      500: '#F97316',
      600: '#EA580C',
      700: '#C2410C',
    },
    glassTint: {
      wash: ['#fff6ee', '#fdeee4', '#fdecef'],
      body: '#fdf0e6',
      blobA: ['rgba(251, 146, 60, 0.45)', 'rgba(249, 115, 22, 0.2)'],
      blobB: ['rgba(244, 63, 94, 0.24)', 'rgba(251, 191, 36, 0.2)'],
      sidebar: 'rgba(67, 20, 7, 0.8)',
      shadow: '194 65 12',
      dark: { wash: ['#1a0c06', '#22100a', '#1f0b10'], body: '#150905', panel: '44 22 14' },
    },
  },
  {
    id: 'minimal',
    label: 'Minimal',
    description: 'Quiet slate; flat in Classic',
    glow: null,
    swatch: '#64748B',
    accent: {
      50: '#F8FAFC',
      100: '#F1F5F9',
      200: '#E2E8F0',
      300: '#CBD5E1',
      400: '#94A3B8',
      500: '#64748B',
      600: '#475569',
      700: '#334155',
    },
    glassTint: {
      wash: ['#f4f6f9', '#eceff4', '#eef1f5'],
      body: '#eef1f5',
      blobA: ['rgba(148, 163, 184, 0.4)', 'rgba(100, 116, 139, 0.18)'],
      blobB: ['rgba(203, 213, 225, 0.45)', 'rgba(148, 163, 184, 0.2)'],
      sidebar: 'rgba(15, 23, 42, 0.82)',
      shadow: '51 65 85',
      dark: { wash: ['#0b0f17', '#101622', '#0d121c'], body: '#090c13', panel: '22 28 40' },
    },
  },
  {
    id: 'teal',
    label: 'Teal',
    description: 'Green-teal, the first Glass colour',
    glow: { primary: 'rgba(20,184,166,0.18)', secondary: 'rgba(16,185,129,0.12)' },
    swatch: '#14B8A6',
    accent: {
      50: '#F0FDFA',
      100: '#CCFBF1',
      200: '#99F6E4',
      300: '#5EEAD4',
      400: '#2DD4BF',
      500: '#0D9488',
      600: '#0F766E',
      700: '#115E59',
    },
    glassTint: {
      wash: ['#effcf7', '#e0f5f1', '#e3f1f8'],
      body: '#e6f7f2',
      blobA: ['rgba(45, 212, 191, 0.55)', 'rgba(16, 185, 129, 0.25)'],
      blobB: ['rgba(14, 165, 233, 0.32)', 'rgba(20, 184, 166, 0.28)'],
      sidebar: 'rgba(4, 47, 46, 0.78)',
      shadow: '15 118 110',
      dark: { wash: ['#04161a', '#062027', '#071a26'], body: '#04141a', panel: '13 28 38' },
    },
  },
  {
    id: 'reserve',
    label: 'Reserve',
    description: 'Evergreen and gold, like the member app',
    glow: { primary: 'rgba(212,184,120,0.18)', secondary: 'rgba(14,90,67,0.12)' },
    swatch: '#0E5A43',
    accent: {
      50: '#FBF6EA',
      100: '#F4EAD0',
      200: '#E9D6A6',
      300: '#D4B878',
      400: '#BE9A52',
      500: '#A07D38',
      600: '#85672B',
      700: '#6A5121',
    },
    glassTint: {
      wash: ['#f7f4ea', '#eef1e8', '#f3eee0'],
      body: '#f2efe4',
      blobA: ['rgba(212, 184, 120, 0.45)', 'rgba(190, 154, 82, 0.18)'],
      blobB: ['rgba(14, 90, 67, 0.28)', 'rgba(31, 138, 106, 0.18)'],
      sidebar: 'rgba(4, 16, 13, 0.86)',
      shadow: '14 90 67',
      dark: { wash: ['#04100d', '#071a15', '#0b1611'], body: '#030c0a', panel: '12 28 23' },
    },
    canvas: { light: '#F4F1E8', dark: '#04100D' },
    sidebar: '#04100D',
    serifHeadings: true,
  },
  {
    id: 'ivory',
    label: 'Ivory',
    description: 'Warm paper tones for long reading',
    glow: { primary: 'rgba(14,90,67,0.08)', secondary: 'rgba(212,184,120,0.10)' },
    swatch: '#E9E2D0',
    accent: {
      50: '#EDF5F1',
      100: '#D3E8DE',
      200: '#A8D1BF',
      300: '#6FB295',
      400: '#2F8A66',
      500: '#13714F',
      600: '#0E5A43',
      700: '#0A4533',
    },
    glassTint: {
      wash: ['#faf8f2', '#f5f1e6', '#f7f3ea'],
      body: '#f6f3ec',
      blobA: ['rgba(233, 214, 166, 0.45)', 'rgba(212, 184, 120, 0.16)'],
      blobB: ['rgba(168, 209, 191, 0.35)', 'rgba(14, 90, 67, 0.1)'],
      sidebar: 'rgba(38, 33, 24, 0.86)',
      shadow: '92 74 40',
      dark: { wash: ['#14120d', '#1a1711', '#16140f'], body: '#100e0a', panel: '34 30 22' },
    },
    canvas: { light: '#F6F3EC', dark: '#14120D' },
    sidebar: '#262118',
    serifHeadings: true,
  },
]

export const DEFAULT_ADMIN_THEME: AdminThemeId = 'indigo'

/** Both portals open in the Glass style until someone picks Classic. */
export const DEFAULT_ADMIN_STYLE: AdminThemeStyle = 'glass'

/** Standard, or stronger text and borders for bright rooms and tired eyes. */
export type AdminContrast = 'standard' | 'high'
/** Comfortable spacing, or tighter rows so more records fit on screen. */
export type AdminDensity = 'comfortable' | 'compact'
