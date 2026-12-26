import type { NavGroup } from '@saccosphere/ui'

/** The areas of the super admin menu. */
export const SUPER_ADMIN_AREAS: NavGroup[] = [
  { id: 'overview', label: 'Overview', icon: 'globe',
    description: 'The whole platform at a glance.', paths: ['/overview'] },
  { id: 'saccos', label: 'SACCOs and onboarding', icon: 'building',
    description: 'Every SACCO, from a demo request or pilot invitation to live payments and its features.',
    paths: ['/saccos', '/pilot', '/demo-requests', '/payment-onboarding', '/migration-toolkit', '/sectors', '/features'] },
  { id: 'people', label: 'People', icon: 'users',
    description: 'Members across all SACCOs, their ID checks, and platform staff roles.',
    paths: ['/members', '/kyc', '/roles'] },
  { id: 'money', label: 'Money', icon: 'arrow-left-right',
    description: 'Money moving through the platform, and payouts that went wrong.',
    paths: ['/transactions', '/disbursement-disputes'] },
  { id: 'commercial', label: 'Commercial and billing', icon: 'receipt',
    description: 'What SACCOs pay us: invoices, offers and contracts, our terms and revenue.',
    paths: ['/billing', '/contracts', '/intelligence', '/commercial-terms', '/revenue'] },
  { id: 'rules', label: 'Countries and rules', icon: 'landmark',
    description: 'Countries we run in, their rule books, and the kinds of past reports SACCOs keep.',
    paths: ['/countries', '/rules', '/report-kinds'] },
  { id: 'oversight', label: 'Oversight', icon: 'shield-check',
    description: 'Second approvals, the audit trail, compliance flags and system health.',
    paths: ['/approvals', '/audit-logs', '/compliance', '/system'] },
  { id: 'support', label: 'Support', icon: 'message',
    description: 'SACCOs and members asking for help.',
    paths: ['/sacco-support', '/member-requests'] },
]

export const SUPER_ADMIN_RELATED: Record<string, string[]> = {
  '/overview': ['/saccos', '/approvals', '/system'],
  '/saccos': ['/payment-onboarding', '/features', '/sectors', '/contracts'],
  '/pilot': ['/demo-requests', '/saccos', '/migration-toolkit'],
  '/demo-requests': ['/pilot', '/saccos'],
  '/payment-onboarding': ['/saccos', '/transactions'],
  '/members': ['/kyc', '/member-requests'],
  '/kyc': ['/members'],
  '/transactions': ['/disbursement-disputes', '/audit-logs'],
  '/disbursement-disputes': ['/transactions', '/member-requests'],
  '/billing': ['/revenue', '/contracts', '/commercial-terms'],
  '/contracts': ['/billing', '/commercial-terms'],
  '/commercial-terms': ['/contracts', '/approvals'],
  '/countries': ['/rules', '/features'],
  '/rules': ['/countries', '/approvals'],
  '/approvals': ['/audit-logs', '/rules'],
  '/sacco-support': ['/saccos', '/member-requests'],
}

export const SUPER_ADMIN_KEYWORDS: Record<string, string> = {
  '/features': 'switch on off organisation types cooperative microfinance credit union pilot',
  '/payment-onboarding': 'M-Pesa Daraja paybill B2C C2B credentials',
  '/kyc': 'IPRS ID identity',
  '/migration-toolkit': 'import balances members loans',
  '/approvals': 'maker checker second person grants',
  '/rules': 'rule book legal limits',
  '/commercial-terms': 'VAT price packages',
  '/system': 'health uptime errors API',
  '/sectors': 'industry modules dairy coffee transport',
}
