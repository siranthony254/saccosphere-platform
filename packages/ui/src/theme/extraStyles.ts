// Styles for the theme options that work with any colour: a colour's own page
// tone and sidebar (Reserve, Ivory), serif headings, High contrast and Compact.
// AdminThemeProvider adds this sheet once and sets the html attributes below.
// Nothing here applies until its attribute is set, so the standard look is
// untouched.
export const EXTRA_STYLE_ID = 'saccosphere-theme-extras'

const LIGHT = ":not([data-admin-mode='dark'])"
const DARK = "[data-admin-mode='dark']"
const HIGH = "[data-admin-contrast='high']"
const COMPACT = "[data-admin-density='compact']"

export const EXTRA_CSS = `
/* A colour's own page tone and sidebar, in the Classic style. */
html[data-admin-style='classic'][data-admin-canvas='on']${LIGHT} .admin-shell,
html[data-admin-style='classic'][data-admin-canvas='on']${LIGHT} .admin-canvas { background: var(--admin-canvas); }
html[data-admin-style='classic'][data-admin-canvas='on']${DARK} body,
html[data-admin-style='classic'][data-admin-canvas='on']${DARK} .admin-shell,
html[data-admin-style='classic'][data-admin-canvas='on']${DARK} .admin-canvas { background: var(--admin-canvas-dark); }
html[data-admin-style='classic'][data-admin-sidebar='on'] .admin-sidebar { background: var(--admin-sidebar); }

/* Ivory: cards take a warm paper white instead of pure white. */
html[data-admin-theme='ivory'][data-admin-style='classic']${LIGHT} main .bg-white:not([role='switch'] ~ *) { background-color: #FFFDF8; }

/* Serif headings (Reserve, Ivory). */
html[data-admin-serif='on'] main :is(h1, h2, .page-title) {
  font-family: 'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, 'Times New Roman', serif;
  letter-spacing: -0.01em;
}

/* High contrast: darker text, firmer lines, clear focus, near-solid glass. */
html${HIGH}${LIGHT} :is(.text-ink-muted, .text-gray-500, .text-gray-600) { color: #334155; }
html${HIGH}${LIGHT} :is(.text-ink-faint, .text-gray-400) { color: #475569; }
html${HIGH}${LIGHT} :is(.text-ink-soft, .text-gray-700) { color: #1e293b; }
html${HIGH}${LIGHT} :is(.border-\\[\\#e5ede9\\], .border-surface-2, .border-surface-3, .border-gray-200),
html${HIGH}${LIGHT} .divide-\\[\\#e5ede9\\] > :not([hidden]) ~ :not([hidden]) { border-color: #94a3b8; }
html${HIGH}${LIGHT} ::placeholder { color: #475569; }
html${HIGH}${DARK} :is(.text-ink-muted, .text-gray-500, .text-gray-600) { color: #cbd5e1; }
html${HIGH}${DARK} :is(.text-ink-faint, .text-gray-400) { color: #94a3b8; }
html${HIGH}${DARK} :is(.text-ink, .text-ink-soft) { color: #f8fafc; }
html${HIGH}${DARK} :is(.border-\\[\\#e5ede9\\], .border-surface-2, .border-surface-3, .border-gray-200),
html${HIGH}${DARK} .divide-\\[\\#e5ede9\\] > :not([hidden]) ~ :not([hidden]) { border-color: rgba(203, 213, 225, 0.42); }
html${HIGH} :focus-visible { outline: 3px solid rgb(var(--accent-600)); outline-offset: 2px; }
html${HIGH}[data-admin-style='glass']${LIGHT} main :is(div, section, article, form):is(.bg-white, .bg-surface)[class*='rounded'],
html${HIGH}[data-admin-style='glass']${LIGHT} .dash-glass .glass-card {
  background: rgba(255, 255, 255, 0.96) !important;
  border-color: #94a3b8 !important;
}
html${HIGH}[data-admin-style='glass']${DARK} main :is(div, section, article, form):is(.bg-white, .bg-surface)[class*='rounded'],
html${HIGH}[data-admin-style='glass']${DARK} .dash-glass .glass-card {
  background: rgb(var(--glass-dark-panel) / 0.97) !important;
  border-color: rgba(203, 213, 225, 0.42) !important;
}

/* Compact: tighter rows and padding so more records fit on screen. */
html${COMPACT} main table :is(th, td) { padding-top: 0.375rem !important; padding-bottom: 0.375rem !important; }
html${COMPACT} main table { font-size: 0.8125rem; }
html${COMPACT} main .p-6 { padding: 1rem; }
html${COMPACT} main .p-5 { padding: 0.875rem; }
html${COMPACT} main .p-4 { padding: 0.75rem; }
html${COMPACT} main .gap-6 { gap: 1rem; }
html${COMPACT} main .gap-5 { gap: 0.875rem; }
html${COMPACT} main .gap-4 { gap: 0.75rem; }
html${COMPACT} main .space-y-6 > :not([hidden]) ~ :not([hidden]) { margin-top: 1rem; }
html${COMPACT} main .space-y-5 > :not([hidden]) ~ :not([hidden]) { margin-top: 0.875rem; }
html${COMPACT} main .space-y-4 > :not([hidden]) ~ :not([hidden]) { margin-top: 0.75rem; }
`
