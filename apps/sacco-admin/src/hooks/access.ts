import { availableApis } from '@saccosphere/schemas'
import { featureState, type CapabilityExtras } from '@saccosphere/schemas'

const pageFeatures: Record<string, string> = {
  '/dividends': 'DIVIDENDS', '/governance': 'GOVERNANCE', '/checkoff': 'CHECKOFF',
  '/loans': 'LOANS', '/collections': 'LOANS', '/insider-lending': 'LOANS', '/disbursements': 'LOANS',
  '/external-guarantors': 'GUARANTORS', '/exits': 'MEMBER_EXIT', '/dormancy': 'SAVINGS',
  '/reports/sasra': 'SASRA_RETURNS', '/ask': 'INTELLIGENCE_ADMIN_AI', '/cash-counter': 'TELLER', '/salaries': 'SALARY_PROCESSING',
}

export function pageEnabled(data: CapabilityExtras | undefined, path: string) {
  const key = path.toLowerCase().replace(/\/+$/, '')
  const code = pageFeatures[key] ?? pageFeatures['/' + key.split('/')[1]]
  return !code || featureState(data, code).enabled
}

// Catalogue screen hints are group names, not routes. Ordinary staff cannot
// fetch the catalogue, so check the read permission of each underlying view.
const pages: Record<string, string[]> = {
  '/approvals':['APPROVAL_PENDING_VIEW','APPROVAL_HISTORY_VIEW'],
  '/members':['MEMBER_LIST_VIEW'], '/members/add':['MEMBER_IMPORT_CREATE'],
  '/applications':['MEMBERSHIP_APPLICATION_REVIEW'], '/loans':['LOAN_APPROVAL_QUEUE_VIEW'],
  '/collections':['COLLECTIONS_QUEUE_VIEW'], '/exits':['MEMBER_EXIT_REFUND_QUEUE_VIEW','DECEASED_CLAIM_VIEW'],
  '/checkoff':['CHECKOFF_DASHBOARD_VIEW','CHECKOFF_REMITTANCE_VIEW','CHECKOFF_REMITTANCE_IMPORT'], '/sms':['BULK_SMS_CAMPAIGN_LIST_VIEW'],
  '/bill-manager':['BILL_MANAGER_INVOICE_LIST_VIEW'], '/insider-lending':['INSIDER_LOAN_REPORT_VIEW'],
  '/aml':['AML_ALERT_LIST_VIEW','AML_CASE_LIST_VIEW','AML_METRICS_VIEW'],
  '/analytics/liquidity-npl':['NPL_DASHBOARD_VIEW','DASHBOARD_LIQUIDITY_VIEW'],
  '/kyc':['KYC_QUEUE_VIEW'], '/roles':['ADMIN_ACCESS_MANAGE'], '/import':['MEMBER_IMPORT_CREATE'],
  '/statement-import':['MEMBER_IMPORT_STATUS_VIEW'], '/external-guarantors':['GUARANTOR_EXTERNAL_REVIEW_LIST'],
  '/member-requests':['SUPPORT_REQUEST_VIEW'], '/contact-saccosphere':['SUPPORT_TICKET_VIEW'],
  '/settings':['SACCO_SETTINGS_VIEW'], '/billing':['PLATFORM_INVOICE_VIEW'],
  '/reports':['SACCO_REPORTS_VIEW'], '/reports/sasra':['SASRA_LEGACY_RETURN_GENERATE','SASRA_AUDITOR_PACK_EXPORT'],
  '/disbursements':['DASHBOARD_LOANS_VIEW','B2C_DISBURSEMENT_HISTORY_VIEW'],
  '/contributions':['DASHBOARD_SAVINGS_VIEW'], '/dividends':['DIVIDEND_PAYOUT_LIST','DIVIDEND_BATCH_STATUS_VIEW','DIVIDEND_CALCULATE'],
  '/ledger':['GL_TRIAL_BALANCE_VIEW','GL_ACCOUNT_STATEMENT_VIEW','GL_ACCOUNT_LIST_VIEW','GL_MANUAL_JOURNAL_VIEW','SAVINGS_ADJUSTMENT_CREATE'],
  '/dormancy':['SAVINGS_DORMANCY_VIEW'], '/suspense':['SUSPENSE_VIEW'],
  '/returns':['REGULATORY_RETURN_TEMPLATE_LIST_VIEW','REGULATORY_RETURN_INSTANCE_LIST_VIEW','AGENCY_AGENT_LIST','COMPLAINT_LIST_VIEW'],
  '/governance':['MEETING_VIEW','MEETING_MANAGE','ELECTION_MANAGE','ELECTION_RESULTS_VIEW'],
  '/credit-bureau':['CREDIT_SCORE_EXPLANATION_RESOLVE','CRB_SUBMISSION_BATCH_LIST','CRB_LISTING_DISPUTE_LIST','REPAYMENT_PASSPORT_VERIFY'],
  '/lending':['LENDING_ASSET_VIEW','INCOME_VERIFICATION_VIEW','LOAN_TRANCHE_VIEW','LENDING_DATA_TAPE_EXPORT'],
  '/branches':['BRANCH_VIEW'], '/agents':['AGENT_VIEW'], '/ai-settings':['AI_SETTINGS_VIEW'], '/ask':['ADMIN_AI_ASK'], '/settings/rules':['RULEBOOK_VIEW'], '/settings/approvals':['APPROVAL_POLICY_VIEW'],
  '/reports/archive':['REPORT_ARCHIVE_VIEW'], '/agriculture/dairy':['AGRICULTURE_DAIRY_VIEW'], '/agriculture/coffee':['AGRICULTURE_COFFEE_VIEW'],
  '/cash-counter':['TELLER_TRANSACT','TELLER_VIEW'], '/salaries':['SALARY_RUN_VIEW'],
  '/bank-statements':['BANK_STATEMENT_VIEW'], '/settings/add-ons':['INTELLIGENCE_VIEW'],
  '/legal':['SUPPORT_TICKET_VIEW'],
}
const sectors = ['agriculture','transport','education','healthcare','government','technology','finance','retail','treasury','welfare']

export function canOpen(path:string, permissions?:string[]) {
  const key = path.toLowerCase().replace(/\/+$/, '')
  if (key === '/branches' && !availableApis.branches) return false
  if (key === '/agents' && !availableApis.agents) return false
  if (key === '/ai-settings' && !availableApis.aiSettings) return false
  if (key === '/ask' && !availableApis.adminAsk) return false
  if (key === '/settings/rules' && !availableApis.rulebook) return false
  if (key === '/settings/approvals' && !availableApis.approvalPolicies) return false
  if (key === '/reports/archive' && !availableApis.reportArchive) return false
  if (key === '/agriculture/dairy' && !availableApis.dairy) return false
  if (key === '/agriculture/coffee' && !availableApis.coffee) return false
  if (key === '/cash-counter' && !availableApis.teller) return false
  if (key === '/salaries' && !availableApis.salary) return false
  if (key === '/bank-statements' && !availableApis.bankStatements) return false
  if ((key === '/legal' || key.startsWith('/legal/')) && !availableApis.legalDocs) return false
  if (key.startsWith('/legal/')) return !!permissions?.includes('SUPPORT_TICKET_VIEW')
  if (key === '/settings/add-ons' && !availableApis.intelligence) return false
  if (key.startsWith('/intelligence')) return !!availableApis.intelligence && !!permissions?.includes('INTELLIGENCE_VIEW')
  if (!permissions?.length) return false
  if (!key || key === '/dashboard') return true
  if (key.startsWith('/members/') && key !== '/members/add') return permissions.includes('MEMBER_DETAIL_VIEW')
  if (sectors.includes(key.slice(1))) return permissions.some(code=>code.startsWith(key.slice(1).toUpperCase()+'_'))
  return !!pages[key]?.some(code=>permissions.includes(code))
}

export function canSeeCard(permissions:string[]|undefined, card:string) {
  return !!permissions?.includes('DASHBOARD_'+card+'_VIEW')
}

export function canReviewLoan(permissions: string[] | null, action: 'under_review' | 'approve' | 'reject' | 'disburse') {
  if (!permissions?.includes('LOAN_REVIEW_START')) return false
  if (action === 'under_review') return true
  const required = { approve:'LOAN_APPROVE', reject:'LOAN_REJECT', disburse:'LOAN_DISBURSEMENT_TRIGGER' }
  return permissions.includes(required[action])
}

export function canAssignScope(
  scope: CapabilityExtras['branch_scope'], allowed: boolean,
  kind: 'SACCO' | 'REGIONS' | 'BRANCHES', selected: string[],
) {
  if (!scope || !allowed) return false
  if (kind === 'SACCO') return scope.can_view_all
  const choices = kind === 'REGIONS' ? scope.regions : scope.branches
  return selected.length > 0 && selected.every(id => choices.some(choice => choice.id === id))
}

// Batch 4 used the SACCO_ADMIN role for these screens. Keep the UI
// compatibility list separate from the server's actual delegated grants.
const batch4Screens = [
  'MEMBER_LIST_VIEW', 'MEMBER_DETAIL_VIEW', 'SACCO_REPORTS_VIEW', 'MEMBER_EXIT_REFUND_RESUBMIT',
  'SACCO_SETTINGS_VIEW', 'SACCO_SETTINGS_MANAGE', 'PLATFORM_INVOICE_VIEW', 'SUPPORT_REQUEST_VIEW',
  'SUPPORT_TICKET_VIEW', 'LENDING_ASSET_VIEW', 'INCOME_VERIFICATION_VIEW',
  'LOAN_TRANCHE_VIEW', 'REPAYMENT_PASSPORT_VERIFY',
  ...['MEMBERS','SAVINGS','LOANS','ARREARS','APPROVALS','FINANCIALS','LIQUIDITY']
    .map(card => 'DASHBOARD_' + card + '_VIEW'),
]

export function screenAccess(
  data: (CapabilityExtras & {active_sacco: {id:string} | null; requires_active_sacco:boolean; admin_permissions:string[]}) | undefined,
  selected: string | null,
  admins: {id:string; is_admin:boolean; roles?:string[]}[] = [],
) {
  if (!selected || data?.active_sacco?.id !== selected || data.requires_active_sacco ||
      !Array.isArray(data.admin_permissions) || !data.admin_permissions.length) return []
  const grants = data.admin_permissions
  if (data.features !== undefined || data.organisation !== undefined || data.branch_scope !== undefined ||
      !admins.some(row => row.id === selected && row.is_admin && row.roles?.includes('SACCO_ADMIN'))) return grants
  return [...new Set([...grants, ...batch4Screens])]
}
