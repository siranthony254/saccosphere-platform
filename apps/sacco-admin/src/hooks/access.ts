import { featureState, type CapabilityExtras } from '@saccosphere/schemas'

const pageFeatures: Record<string, string> = {
  '/dividends': 'DIVIDENDS', '/governance': 'GOVERNANCE', '/checkoff': 'CHECKOFF',
  '/loans': 'LOANS', '/collections': 'LOANS', '/insider-lending': 'LOANS', '/disbursements': 'LOANS',
  '/external-guarantors': 'GUARANTORS', '/exits': 'MEMBER_EXIT', '/dormancy': 'SAVINGS',
  '/reports/sasra': 'SASRA_RETURNS',
}

export function pageEnabled(data: CapabilityExtras | undefined, path: string) {
  const key = path.toLowerCase().replace(/\/+$/, '')
  const code = pageFeatures[key] ?? pageFeatures['/' + key.split('/')[1]]
  return !code || featureState(data, code).enabled
}

const legacyPages: Record<string, string> = {
    '/approvals': 'APPROVAL_PENDING_VIEW',
    '/applications': 'MEMBERSHIP_APPLICATION_REVIEW',
    '/loans': 'LOAN_APPROVAL_QUEUE_VIEW',
    '/collections': 'COLLECTIONS_QUEUE_VIEW',
    '/exits': 'MEMBER_EXIT_REFUND_QUEUE_VIEW',
    '/checkoff': 'CHECKOFF_DASHBOARD_VIEW',
    '/sms': 'BULK_SMS_CAMPAIGN_LIST_VIEW',
    '/bill-manager': 'BILL_MANAGER_INVOICE_LIST_VIEW',
    '/insider-lending': 'INSIDER_LOAN_REPORT_VIEW',
    '/aml': 'AML_ALERT_LIST_VIEW',
    '/analytics/liquidity-npl': 'NPL_DASHBOARD_VIEW',
    '/kyc': 'KYC_QUEUE_VIEW',
    '/roles': 'ADMIN_ACCESS_MANAGE',
    '/import': 'MEMBER_IMPORT_CREATE',
    '/external-guarantors': 'GUARANTOR_EXTERNAL_REVIEW_LIST',
  }

type Grant = { code: string; screen?: string | null }
export function canOpen(path: string, permissions?: string[], hints: Grant[] = []) {
  const key = path.toLowerCase().replace(/\/+$/, '')
  if (!key) return true
  const parent = '/' + key.split('/')[1]
  if (parent === '/branches') return !!permissions?.includes('BRANCH_VIEW')
  if (parent === '/ai-settings') return !!permissions?.includes('AI_SETTINGS_VIEW')
  if (parent === '/agents') return !!permissions?.includes('AGENT_VIEW')
  const mapped = hints.filter(p => p.screen && '/' + p.screen.toLowerCase().replace(/^\/+|\/+$/g,'') === key)
  if (mapped.length) return mapped.some(p => permissions?.includes(p.code))
  if (hints.some(p => p.screen) && parent !== key) return canOpen(parent, permissions, hints)
  if (hints.some(p=>p.screen)) return key === '/dashboard'
  const code = legacyPages[key] ?? legacyPages[parent]
  if (code) return !!permissions?.includes(code)
  return true
}

export function canSeeCard(permissions: string[] | undefined, card: string, modern: boolean) {
  return !modern || !!permissions?.includes('DASHBOARD_' + card + '_VIEW')
}
