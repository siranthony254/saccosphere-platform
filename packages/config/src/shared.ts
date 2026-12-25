/**
 * Shared config constants that do not depend on a runtime environment API.
 */
import { formatMoney } from './currency'

export * from './currency'

// Was reimplemented independently 6 times across sacco-admin/super-admin
// (ApprovalsList x2, Checkoff, Collections, ExitsAndClaims, LedgerManagement),
// each slightly different - some missing maximumFractionDigits (so a value
// with floating-point residue could render 3 decimal places instead of 2),
// each with its own null-placeholder text. One implementation for money
// display, since a rounding fix here now only needs to land once.
//
// F-22: now shows the active SACCO's currency (see ./currency). The name is
// kept so existing screens keep working; prefer `formatMoney` in new code.
export function formatKES(value: number | null | undefined, placeholder = '—'): string {
  return formatMoney(value, placeholder)
}

// Top-level `error_code` values the backend actually emits
// (config/exception_handler.py ERROR_CODE_BY_STATUS + exceptions that set
// their own error_code). The previous list (AUTH_TOKEN_EXPIRED,
// KYC_NOT_VERIFIED, LOAN_LIMIT_EXCEEDED, ...) named codes the backend never
// sends, so any branch on them could never match. Endpoint-specific codes
// (e.g. withdrawal B2C_* codes) stay local to the screens that handle them.
export const ErrorCode = {
  // Generic (exception_handler.ERROR_CODE_BY_STATUS)
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED',
  PERMISSION_DENIED: 'PERMISSION_DENIED',
  NOT_FOUND: 'NOT_FOUND',
  METHOD_NOT_ALLOWED: 'METHOD_NOT_ALLOWED',
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
  SERVER_ERROR: 'SERVER_ERROR',

  // Tenant / access (P24, P40)
  SECTOR_MODULE_DISABLED: 'SECTOR_MODULE_DISABLED',
  ACTIVE_SACCO_INVALID: 'ACTIVE_SACCO_INVALID',
  ACTIVE_SACCO_REQUIRED: 'ACTIVE_SACCO_REQUIRED',
  ADMIN_PERMISSION_DENIED: 'ADMIN_PERMISSION_DENIED',

  // Client-side only (never sent by the backend)
  NETWORK_ERROR: 'NETWORK_ERROR',
  STAFF_ACCOUNT_MFA_REQUIRED: 'STAFF_ACCOUNT_MFA_REQUIRED',
} as const

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode]

// Centralized React Query key factory so invalidation is consistent.
export const QueryKeys = {
  // Member app
  dashboard: () => ['dashboard'] as const,
  saccos: (filters?: object) => ['saccos', filters] as const,
  saccoConfig: (slug: string) => ['sacco-config', slug] as const,
  membership: (id: string) => ['membership', id] as const,
  memberships: () => ['memberships'] as const,
  transactions: (filters?: object) => ['transactions', filters] as const,
  loans: (filters?: object) => ['loans', filters] as const,
  loanDetail: (id: string) => ['loan', id] as const,
  loanComparison: (amount: number, months: number) =>
    ['loan-comparison', amount, months] as const,
  notifications: () => ['notifications'] as const,
  applications: () => ['applications'] as const,
  kyc: () => ['kyc'] as const,
  savings: (params?: object) => ['savings', params] as const,
  profile: () => ['profile'] as const,
  kycStatus: () => ['kyc-status'] as const,
  paymentStatus: (reference: string) => ['payment-status', reference] as const,
  guarantorSearch: (loanId: string, query: string) => ['guarantor-search', loanId, query] as const,

  // SACCO admin
  saccoAdminDashboard: () => ['sacco-admin-dashboard'] as const,
  adminMembers: (filters?: object) => ['admin-members', filters] as const,
  adminMember: (id: string) => ['admin-member', id] as const,
  adminLoans: (filters?: object) => ['admin-loans', filters] as const,
  adminApplications: (filters?: object) => ['admin-applications', filters] as const,
  adminContributions: (filters?: object) => ['admin-contributions', filters] as const,

  // Super admin
  platformOverview: () => ['platform-overview'] as const,
  allSaccos: (filters?: object) => ['all-saccos', filters] as const,
  superSaccoDetail: (id: string) => ['super-sacco', id] as const,
  allMembers: (filters?: object) => ['all-members', filters] as const,
  platformTransactions: (filters?: object) => ['platform-transactions', filters] as const,
  revenue: (period?: string) => ['revenue', period] as const,
} as const

export const PLATFORM_NAME = 'SaccoSphere'
export const SUPPORT_EMAIL = 'support@saccosphere.co.ke'
/** Shown only until the details super admins manage have loaded. */
export const SUPPORT_PHONE = '+254 712 526 489'

// Stale times (ms), how long React Query considers data fresh.
export const STALE_TIMES = {
  dashboard: 60_000,
  saccoConfig: 300_000,
  saccos: 300_000,
  transactions: 30_000,
  adminDashboard: 30_000,
  platformOverview: 60_000,
  notifications: 0,
  profile: 60_000,
  kycStatus: 30_000,
  paymentStatus: 15_000,
} as const

