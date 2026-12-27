// Builds a full colour preset from one brand colour (the SACCO's own, from its
// profile), so a SACCO admin can run the portal in their SACCO's colour. The
// button shade is darkened until white text on it is readable (WCAG AA, 4.5:1),
// whatever colour the SACCO chose.
import type { AdminThemePreset } from './presets'

type Rgb = [number, number, number]

function parseHex(hex: string): Rgb | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const h = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1]
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb
}

const toHex = (c: Rgb) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase()
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t) as Rgb
const WHITE: Rgb = [255, 255, 255]
const BLACK: Rgb = [0, 0, 0]
const rgba = (c: Rgb, a: number) => `rgba(${c.map(Math.round).join(', ')}, ${a})`
const triplet = (c: Rgb) => c.map(Math.round).join(' ')

function luminance(c: Rgb): number {
  const [r, g, b] = c.map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrastWithWhite = (c: Rgb) => 1.05 / (luminance(c) + 0.05)

/** A preset in the given brand colour, or null when the colour is not a hex value. */
export function brandPreset(hex: string | null | undefined): AdminThemePreset | null {
  const base = hex ? parseHex(hex) : null
  if (!base) return null
  // Darken until white text reads on the button shade (600) and its hover (700).
  let button = base
  for (let i = 0; i < 20 && contrastWithWhite(button) < 4.5; i++) button = mix(button, BLACK, 0.08)
  const strong = mix(button, BLACK, 0.2)
  return {
    id: 'brand',
    label: 'Our SACCO',
    description: "Your SACCO's own colour",
    glow: { primary: rgba(base, 0.16), secondary: rgba(button, 0.1) },
    swatch: toHex(base),
    accent: {
      50: toHex(mix(base, WHITE, 0.92)),
      100: toHex(mix(base, WHITE, 0.82)),
      200: toHex(mix(base, WHITE, 0.64)),
      300: toHex(mix(base, WHITE, 0.42)),
      400: toHex(mix(base, WHITE, 0.18)),
      500: toHex(mix(base, button, 0.5)),
      600: toHex(button),
      700: toHex(strong),
    },
    glassTint: {
      wash: [toHex(mix(base, WHITE, 0.94)), toHex(mix(base, WHITE, 0.9)), toHex(mix(base, WHITE, 0.93))],
      body: toHex(mix(base, WHITE, 0.92)),
      blobA: [rgba(base, 0.45), rgba(button, 0.2)],
      blobB: [rgba(mix(base, WHITE, 0.4), 0.3), rgba(base, 0.18)],
      sidebar: rgba(mix(button, BLACK, 0.7), 0.84),
      shadow: triplet(button),
      dark: {
        wash: [toHex(mix(base, BLACK, 0.9)), toHex(mix(base, BLACK, 0.85)), toHex(mix(base, BLACK, 0.88))],
        body: toHex(mix(base, BLACK, 0.92)),
        panel: triplet(mix(base, BLACK, 0.8)),
      },
    },
  }
}
