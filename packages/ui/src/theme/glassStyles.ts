// Styles for the Glass style, shared by both admin portals. AdminThemeProvider
// adds them to the page once when an app offers it (its `glass` prop). Every
// rule is scoped to <html data-admin-style="glass">, so Classic is untouched.
// Colours come from --glass-* variables that the provider sets from the chosen
// colour preset's glassTint, so Glass works in every colour.
export const GLASS_STYLE_ID = 'saccosphere-glass-theme'

export const GLASS_CSS = `/* ------------------------------------------------------------------------
   Glass style (Settings > Theme > Style). Everything below only applies
   while <html data-admin-style="glass">, which AdminThemeProvider sets.
   CSS only; every moving part stops for people who ask their device for
   less motion. Shared by both admin portals.
   ------------------------------------------------------------------------ */
[data-admin-style='glass'] body {
  background: var(--glass-body);
}

/* A slowly drifting backdrop in the chosen colour behind the whole portal. It moves
   by transform only, which the browser can do cheaply. */
[data-admin-style='glass'] .admin-shell {
  position: relative;
  isolation: isolate;
  background: linear-gradient(135deg, var(--glass-wash-1) 0%, var(--glass-wash-2) 45%, var(--glass-wash-3) 100%);
}

[data-admin-style='glass'] .admin-shell::before,
[data-admin-style='glass'] .admin-shell::after {
  content: '';
  position: absolute;
  z-index: -1;
  pointer-events: none;
  border-radius: 9999px;
  filter: blur(70px);
  will-change: transform;
}

[data-admin-style='glass'] .admin-shell::before {
  width: 60vw;
  height: 60vw;
  top: -22vw;
  left: -8vw;
  background: radial-gradient(circle at 40% 40%, var(--glass-blob-a1), var(--glass-blob-a2) 55%, transparent 70%);
  animation: glass-drift-a 38s ease-in-out infinite alternate;
}

[data-admin-style='glass'] .admin-shell::after {
  width: 55vw;
  height: 55vw;
  bottom: -24vw;
  right: -10vw;
  background: radial-gradient(circle at 60% 60%, var(--glass-blob-b1), var(--glass-blob-b2) 50%, transparent 70%);
  animation: glass-drift-b 46s ease-in-out infinite alternate;
}

@keyframes glass-drift-a {
  from { transform: translate3d(0, 0, 0) scale(1); }
  to { transform: translate3d(18vw, 12vh, 0) scale(1.15); }
}

@keyframes glass-drift-b {
  from { transform: translate3d(0, 0, 0) scale(1.05); }
  to { transform: translate3d(-16vw, -14vh, 0) scale(0.95); }
}

/* Floating dark-glass sidebar: keeps its white text readable. */
[data-admin-style='glass'] .admin-sidebar {
  margin: 10px 0 10px 10px;
  border-radius: 18px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: var(--glass-sidebar);
  backdrop-filter: blur(18px) saturate(140%);
  -webkit-backdrop-filter: blur(18px) saturate(140%);
  box-shadow: 0 12px 32px -12px rgb(var(--glass-shadow) / 0.45);
}

/* Top bar becomes a floating pill. */
[data-admin-style='glass'] .admin-topbar > div {
  margin: 10px 12px 0;
  border: 1px solid rgba(255, 255, 255, 0.7);
  border-radius: 9999px;
  background: rgba(255, 255, 255, 0.55);
  box-shadow: 0 6px 20px -10px rgb(var(--glass-shadow) / 0.35);
}

/* Cards on every page: a white box with a border and rounded corners.
   Form fields, buttons and pop-up dialogs keep their solid look. */
[data-admin-style='glass'] main :is(div, section, article, form):is(.bg-white, .bg-surface)[class*='rounded']:is(.border, [class*='border-']):not(.shadow-xl):not(.fixed *):not(.glass-card):not(:has(table)) {
  background: rgba(255, 255, 255, 0.62);
  border-color: rgba(255, 255, 255, 0.75);
  backdrop-filter: blur(16px) saturate(150%);
  -webkit-backdrop-filter: blur(16px) saturate(150%);
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.8) inset, 0 10px 30px -14px rgb(var(--glass-shadow) / 0.3);
}

/* Anything holding a table sits on a near-solid panel so rows stay easy
   to read over the moving backdrop. */
[data-admin-style='glass'] main :is(.bg-white, .bg-surface):has(table),
[data-admin-style='glass'] main table.bg-white {
  background: rgba(255, 255, 255, 0.92);
}

/* Each page eases in when you open it. */
[data-admin-style='glass'] .page-enter {
  animation: glass-rise 420ms cubic-bezier(0.2, 0.7, 0.2, 1) both;
}

/* Frosted cards on the Dashboard: rounder, and they lift on hover. */
[data-admin-style='glass'] .dash-glass .glass-card {
  background: rgba(255, 255, 255, 0.62);
  border-color: rgba(255, 255, 255, 0.75);
  border-radius: 16px;
  backdrop-filter: blur(16px) saturate(150%);
  -webkit-backdrop-filter: blur(16px) saturate(150%);
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.8) inset, 0 10px 30px -14px rgb(var(--glass-shadow) / 0.35);
  transition: transform 180ms ease, box-shadow 180ms ease;
}

[data-admin-style='glass'] .dash-glass .glass-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.85) inset, 0 16px 36px -14px rgb(var(--glass-shadow) / 0.45);
}

/* Tables and long figures sit on a near-solid panel so they stay easy to
   read over the moving backdrop. */
[data-admin-style='glass'] .dash-glass .glass-solid,
[data-admin-style='glass'] .dash-glass .glass-card:has(table) {
  background: rgba(255, 255, 255, 0.92);
}

/* Sections ease in one after another when the Dashboard opens. */
[data-admin-style='glass'] .dash-glass > * {
  animation: glass-rise 520ms cubic-bezier(0.2, 0.7, 0.2, 1) both;
}
[data-admin-style='glass'] .dash-glass > *:nth-child(2) { animation-delay: 60ms; }
[data-admin-style='glass'] .dash-glass > *:nth-child(3) { animation-delay: 120ms; }
[data-admin-style='glass'] .dash-glass > *:nth-child(4) { animation-delay: 180ms; }
[data-admin-style='glass'] .dash-glass > *:nth-child(5) { animation-delay: 240ms; }
[data-admin-style='glass'] .dash-glass > *:nth-child(6) { animation-delay: 300ms; }
[data-admin-style='glass'] .dash-glass > *:nth-child(n + 7) { animation-delay: 360ms; }

@keyframes glass-rise {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: none; }
}

/* Pulsing "Live" dot, in every theme. */
.live-dot {
  position: relative;
}
.live-dot::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 9999px;
  background: currentColor;
  color: rgb(5 150 105);
  animation: glass-ping 1.8s cubic-bezier(0, 0, 0.2, 1) infinite;
}

@keyframes glass-ping {
  75%, 100% { transform: scale(3); opacity: 0; }
}

/* Pop-up messages turn to frosted glass too. */
[data-admin-style='glass'] .admin-toast {
  background: rgb(255 255 255 / 0.74) !important;
  -webkit-backdrop-filter: blur(16px) saturate(1.4);
  backdrop-filter: blur(16px) saturate(1.4);
}

@media (prefers-reduced-motion: reduce) {
  [data-admin-style='glass'] .admin-shell::before,
  [data-admin-style='glass'] .admin-shell::after,
  [data-admin-style='glass'] .dash-glass > *,
  [data-admin-style='glass'] .page-enter,
  .live-dot::after {
    animation: none;
  }
  [data-admin-style='glass'] .dash-glass .glass-card,
  [data-admin-style='glass'] .dash-glass .glass-card:hover {
    transition: none;
    transform: none;
  }
}
`
