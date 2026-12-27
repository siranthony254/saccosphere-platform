// Dark appearance for both admin portals (Settings > Theme > Appearance).
// AdminThemeProvider adds this once and sets <html data-admin-mode="dark">
// while it applies. Every rule is scoped to that attribute, so the light look
// is untouched. It works on top of any colour theme: accent colours still come
// from the --accent-* variables.
//
// Screens use a small set of colour classes (bg-white, text-ink, the
// #e5ede9 hairline, the pale status tints). Rather than touch hundreds of
// screens, this sheet maps those classes to dark equivalents.
export const DARK_STYLE_ID = 'saccosphere-dark-mode'

const D = "[data-admin-mode='dark']"

export const DARK_CSS = `
${D} { color-scheme: dark; }
${D} body { background: #0a101c; }

/* Surfaces */
${D} .admin-shell { background: #0a101c; color: #e2e8f0; }
${D} .bg-white:not([role='switch'] ~ *), ${D} .bg-surface { background-color: #111a2b; }
${D} .bg-white\\/70 { background-color: rgba(17, 26, 43, 0.7); }
${D} .bg-surface-2, ${D} .bg-gray-50 { background-color: #0e1625; }
${D} .bg-surface-3, ${D} .bg-gray-100 { background-color: #1a2538; }
${D} .hover\\:bg-surface:hover, ${D} .hover\\:bg-surface-1:hover, ${D} .hover\\:bg-surface-2:hover,
${D} .hover\\:bg-gray-50:hover, ${D} .hover\\:bg-gray-100:hover, ${D} .hover\\:bg-gray-200:hover { background-color: #1e2a3f; }
${D} .bg-ink-faint { background-color: #334155; }

/* Text */
${D} .text-ink, ${D} .hover\\:text-ink:hover { color: #e5e9f0; }
${D} .text-ink-soft, ${D} .text-gray-700, ${D} .text-gray-800, ${D} .text-gray-900 { color: #cbd5e1; }
${D} .text-ink-muted, ${D} .text-gray-500, ${D} .text-gray-600 { color: #94a3b8; }
${D} .text-ink-faint, ${D} .text-gray-400 { color: #64748b; }

/* Lines. :where() keeps this below any coloured border class. */
:where(${D}) *, :where(${D}) ::before, :where(${D}) ::after { border-color: rgba(148, 163, 184, 0.16); }
${D} .border-\\[\\#e5ede9\\], ${D} .divide-\\[\\#e5ede9\\] > :not([hidden]) ~ :not([hidden]), ${D} .border-surface-2, ${D} .border-surface-3,
${D} .border-surface-4, ${D} .border-gray-200, ${D} .border-gray-300 { border-color: rgba(148, 163, 184, 0.16); }
${D} .border-ink-faint { border-color: rgba(148, 163, 184, 0.3); }

/* Form fields */
${D} input:not([type='checkbox']):not([type='radio']):not([type='range']), ${D} select, ${D} textarea {
  background-color: #0e1625; color: #e5e9f0;
}
${D} ::placeholder { color: #64748b; }

/* Pale status tints become a low glow of the same hue; their text brightens. */
${D} .bg-red-50, ${D} .hover\\:bg-red-100:hover { background-color: rgba(248, 113, 113, 0.12); }
${D} .bg-amber-50 { background-color: rgba(251, 191, 36, 0.11); }
${D} .bg-mint-50, ${D} .bg-emerald-50, ${D} .bg-green-50 { background-color: rgba(52, 211, 153, 0.11); }
${D} .bg-blue-50, ${D} .bg-sky-50 { background-color: rgba(96, 165, 250, 0.12); }
${D} .bg-indigo-50 { background-color: rgba(129, 140, 248, 0.13); }
${D} .bg-violet-50, ${D} .bg-violet-100 { background-color: rgb(var(--accent-400) / 0.14); }
${D} .text-red-600, ${D} .text-red-700, ${D} .text-red-800, ${D} .text-red-900 { color: #fca5a5; }
${D} .text-amber-600, ${D} .text-amber-700, ${D} .text-amber-800, ${D} .text-amber-900 { color: #fcd34d; }
${D} .text-mint-600, ${D} .text-mint-700, ${D} .text-mint-800, ${D} .text-emerald-700,
${D} .text-emerald-800, ${D} .text-green-700 { color: #6ee7b7; }
${D} .text-blue-700, ${D} .text-blue-800, ${D} .text-sky-900 { color: #93c5fd; }
${D} .text-indigo-700, ${D} .text-indigo-900 { color: #a5b4fc; }
${D} .text-violet-600, ${D} .text-violet-700 { color: rgb(var(--accent-300)); }
${D} .border-red-200, ${D} .border-red-300 { border-color: rgba(248, 113, 113, 0.32); }
${D} .border-amber-200, ${D} .border-amber-300 { border-color: rgba(251, 191, 36, 0.3); }
${D} .border-mint-200, ${D} .border-emerald-200 { border-color: rgba(52, 211, 153, 0.3); }
${D} .border-blue-200, ${D} .border-indigo-200 { border-color: rgba(129, 140, 248, 0.3); }
${D} .border-violet-200, ${D} .border-violet-300 { border-color: rgb(var(--accent-400) / 0.35); }

/* Rarer tints: the -100 shades, half-strength washes and their hovers. */
${D} .bg-gray-200, ${D} .bg-gray-300 { background-color: #243047; }
${D} .bg-red-100, ${D} .bg-red-50\\/50 { background-color: rgba(248, 113, 113, 0.16); }
${D} .bg-amber-100, ${D} .bg-amber-50\\/50, ${D} .bg-orange-50,
${D} .hover\\:bg-amber-50:hover, ${D} .hover\\:bg-amber-100:hover { background-color: rgba(251, 191, 36, 0.15); }
${D} .bg-emerald-100 { background-color: rgba(52, 211, 153, 0.15); }
${D} .bg-sky-100 { background-color: rgba(96, 165, 250, 0.16); }
${D} .bg-indigo-100, ${D} .hover\\:bg-indigo-100:hover { background-color: rgba(129, 140, 248, 0.17); }
${D} .bg-violet-25, ${D} .bg-violet-50\\/30, ${D} .hover\\:bg-violet-50\\/30:hover,
${D} .hover\\:bg-violet-50\\/50:hover { background-color: rgb(var(--accent-400) / 0.08); }
${D} .hover\\:bg-violet-50:hover, ${D} .hover\\:bg-violet-100:hover,
${D} .hover\\:bg-violet-200:hover { background-color: rgb(var(--accent-400) / 0.2); }
${D} .text-emerald-900 { color: #6ee7b7; }
${D} .text-blue-600 { color: #93c5fd; }
${D} .text-violet-800, ${D} .text-violet-900 { color: rgb(var(--accent-200)); }
${D} .border-red-100 { border-color: rgba(248, 113, 113, 0.24); }
${D} .border-green-300 { border-color: rgba(52, 211, 153, 0.3); }
${D} .border-blue-100, ${D} .border-sky-200 { border-color: rgba(96, 165, 250, 0.28); }
${D} .border-violet-100, ${D} .hover\\:border-violet-300:hover { border-color: rgb(var(--accent-400) / 0.3); }
${D} [class*='divide-surface'] > :not([hidden]) ~ :not([hidden]) { border-color: rgba(148, 163, 184, 0.16); }

/* Empty-state picture: a dark sheet instead of a white one. */
${D} .empty-art-paper { fill: #1a2538; }
${D} .empty-art-tint { fill: rgb(var(--accent-400) / 0.22); }

/* Pop-up messages and shadows */
${D} .admin-toast { background: rgba(17, 26, 43, 0.92) !important; color: #e5e9f0 !important; }
${D} .shadow-sm, ${D} .shadow, ${D} .shadow-md { box-shadow: 0 1px 2px rgba(0, 0, 0, 0.4); }

/* Glass style in the dark: a deep backdrop in the chosen colour, smoked-glass cards. */
${D}[data-admin-style='glass'] body { background: var(--glass-dark-body); }
${D}[data-admin-style='glass'] .admin-shell { background: linear-gradient(135deg, var(--glass-dark-1) 0%, var(--glass-dark-2) 50%, var(--glass-dark-3) 100%); }
${D}[data-admin-style='glass'] .admin-topbar > div { background: rgb(var(--glass-dark-panel) / 0.6); border-color: rgba(255, 255, 255, 0.08); }
${D}[data-admin-style='glass'] main :is(div, section, article, form):is(.bg-white, .bg-surface)[class*='rounded']:is(.border, [class*='border-']):not(.shadow-xl):not(.fixed *):not(.glass-card):not(:has(table)),
${D}[data-admin-style='glass'] .dash-glass .glass-card {
  background: rgb(var(--glass-dark-panel) / 0.6);
  border-color: rgba(255, 255, 255, 0.08);
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.05) inset, 0 10px 30px -14px rgba(0, 0, 0, 0.6);
}
${D}[data-admin-style='glass'] main :is(.bg-white, .bg-surface):has(table),
${D}[data-admin-style='glass'] main table.bg-white { background: rgb(var(--glass-dark-panel) / 0.94); }
`
