import { useAdminTheme, type AdminAppearance } from './AdminThemeProvider'
import type { AdminContrast, AdminDensity, AdminThemeStyle } from './presets'

const MODES: Array<{ id: AdminAppearance; label: string }> = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'Match device' },
]

const STYLES: Array<{ id: AdminThemeStyle; label: string }> = [
  { id: 'glass', label: 'Glass' },
  { id: 'classic', label: 'Classic' },
]

const CONTRASTS: Array<{ id: AdminContrast; label: string }> = [
  { id: 'standard', label: 'Standard' },
  { id: 'high', label: 'High' },
]

const DENSITIES: Array<{ id: AdminDensity; label: string }> = [
  { id: 'comfortable', label: 'Comfortable' },
  { id: 'compact', label: 'Compact' },
]

function Segmented<T extends string>({ label, options, value, onChange }: {
  label: string
  options: Array<{ id: T; label: string }>
  value: T
  onChange: (id: T) => void
}) {
  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">{label}</p>
      <div role="radiogroup" aria-label={label} className="inline-flex gap-1 rounded-xl border border-[#e5ede9] bg-surface-2 p-1">
        {options.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              value === o.id ? 'bg-white text-ink shadow-sm' : 'text-ink-muted hover:text-ink'}`}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

/**
 * Drop into any Settings page to let the signed-in admin pick their
 * background theme. Selecting one updates AdminThemeProvider's context
 * immediately, so every screen — this one included — reflects it right away.
 */
export function ThemePicker() {
  const {
    themeId, setThemeId, presets, style, setStyle, offersGlass,
    contrast, setContrast, density, setDensity, appearance, setAppearance,
  } = useAdminTheme()

  return (
    <div className="grid gap-4">
    <div className="flex flex-wrap gap-6">
      <Segmented label="Appearance" options={MODES} value={appearance} onChange={setAppearance} />
      {offersGlass && <Segmented label="Style" options={STYLES} value={style} onChange={setStyle} />}
      <Segmented label="Contrast" options={CONTRASTS} value={contrast} onChange={setContrast} />
      <Segmented label="Spacing" options={DENSITIES} value={density} onChange={setDensity} />
    </div>
    <p className="-mt-2 text-xs text-ink-muted">
      {style === 'glass'
        ? 'Glass: frosted cards over a slowly moving backdrop in the colour you pick below.'
        : 'Classic: solid cards on a soft glow in the colour you pick below.'}
      {contrast === 'high' ? ' High contrast: darker text and firmer lines.' : ''}
      {density === 'compact' ? ' Compact: tighter rows so more records fit.' : ''}
    </p>
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
      {presets.map((p) => {
        const active = p.id === themeId
        return (
          <button
            key={p.id}
            type="button"
            onClick={() => setThemeId(p.id)}
            className={`flex items-center gap-3 p-3 rounded-lg border text-left transition-colors ${
              active
                ? 'border-violet-500 ring-2 ring-violet-500/30 bg-violet-50'
                : 'border-[#e5ede9] hover:border-violet-300'
            }`}
          >
            <span
              className="w-8 h-8 rounded-full shrink-0 border border-black/10"
              style={{
                background: style === 'glass'
                  ? `radial-gradient(circle at 30% 30%, ${p.glassTint.blobA[0]}, transparent 70%), linear-gradient(135deg, ${p.glassTint.wash[0]}, ${p.swatch})`
                  : p.glow
                    ? `linear-gradient(135deg, ${p.swatch}, ${p.swatch}CC)`
                    : '#E2E8F0',
              }}
            />
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-ink">{p.label}</span>
              <span className="block text-xs text-ink-muted truncate">{p.description}</span>
            </span>
          </button>
        )
      })}
    </div>
    </div>
  )
}
