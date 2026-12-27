// @saccosphere/ui — shared web components (React)
// Member app uses NativeWind variants, imported directly from the app.
// Admin portals import from here.

export { Icon, type IconName, type IconProps } from './Icon'
export { InfoTip, type InfoTipProps } from './InfoTip'
export { AdminThemeProvider, useAdminTheme, type AdminAppearance } from './theme/AdminThemeProvider'
export { AdminBackground } from './theme/AdminBackground'
export { ADMIN_TOAST_OPTIONS } from './theme/toastOptions'
export { ThemePicker } from './theme/ThemePicker'
export { brandPreset } from './theme/brand'
export { RingGauge, ProgressBar, type RingTone } from './RingGauge'
export { Switch } from './Switch'
export { useCountUp } from './useCountUp'
export { PillTabs, type PillTab } from './PillTabs'
export { Skeleton, SkeletonRows, EmptyState, LoadingBlock } from './Placeholders'
export {
  ADMIN_THEME_PRESETS,
  DEFAULT_ADMIN_STYLE,
  DEFAULT_ADMIN_THEME,
  type AdminContrast,
  type AdminDensity,
  type AdminGlassTint,
  type AdminThemeId,
  type AdminThemePreset,
  type AdminThemeStyle,
} from './theme/presets'

export { SupportContactForm } from './SupportContactForm'
export { SupportInbox, inboxError, type InboxStatus } from './SupportInbox'
export { BillingQuote } from './BillingQuote'
export { InvoiceCharges, invoiceTypeLabel } from './InvoiceCharges'
export {
  RuleBookView, RuleChangeHistory, RedWarning, ruleValue,
  type RuleBookRule, type RuleBookGroup, type RuleChangeBody, type RuleChangeResult, type RuleChangeRow,
} from './RuleBook'

// Admin portal navigation: areas, shortcuts, search, related pages.
export {
  groupItems, matchItem, sectionOf, searchItems, relatedItems,
  type NavItem, type NavGroup, type NavSection,
} from './nav/model'
export { useNavMemory, type NavMemory } from './nav/memory'
export {
  GroupedNav, NavTopBar, CommandPalette, usePaletteShortcut, RelatedLinks, AreaOverview, FirstVisitGuide,
  type NavTone,
} from './nav/components'
export { LegalText, LegalReviewWarning, hasOpenPoints } from './LegalText'
