// The SaccoSphere Customer Pricing, Subscription and Service Schedule, as
// website content. Subscription tiers are also served live by the backend
// (GET /billing/pricing/public/); FALLBACK_TIERS mirrors that catalogue so
// the page never renders "prices unavailable" if the API is slow or down.
//
// Transaction service fees are deliberately described without figures:
// the exact rates are set in each SACCO's agreement.

import type { PricingCatalog } from './api'
import { isLive, whenLive, type Release } from './releases'

export const PRICING_PILLARS = [
  {
    n: '1',
    title: 'Core Subscription',
    body: 'Monthly or annual payment for access to the SaccoSphere operating platform.',
  },
  {
    n: '2',
    title: 'Onboarding and Implementation',
    body: 'One-time payment for setting up the SACCO and migrating its data.',
  },
  {
    n: '3',
    title: 'Connect Services',
    body: 'Optional add-ons you switch on: M-Pesa payments, SMS, USSD (feature phones), ID checks (IPRS) and credit checks (CRB).',
  },
  {
    n: '4',
    title: 'Intelligence and Professional Services',
    body: 'Advanced analytics, specialised implementation, training and custom development.',
  },
] as const

export const FALLBACK_TIERS: PricingCatalog['subscription_tiers'] = [
  { code: 'MICRO', name: 'Micro', min_members: 0, max_members: 500, monthly_fee: 25000, onboarding_fee: 30000 },
  { code: 'SMALL', name: 'Small', min_members: 501, max_members: 2000, monthly_fee: 50000, onboarding_fee: 50000 },
  { code: 'MEDIUM', name: 'Medium', min_members: 2001, max_members: 5000, monthly_fee: 70000, onboarding_fee: 100000 },
  { code: 'LARGE', name: 'Large', min_members: 5001, max_members: 10000, monthly_fee: 100000, onboarding_fee: 175000 },
  { code: 'CORPORATE', name: 'Corporate', min_members: 10001, max_members: 20000, monthly_fee: 150000, onboarding_fee: 250000 },
  { code: 'ENTERPRISE', name: 'Enterprise', min_members: 20001, max_members: 50000, monthly_fee: 270000, onboarding_fee: null },
  { code: 'ADVANCED_ENTERPRISE', name: 'Advanced Enterprise', min_members: 50001, max_members: 100000, monthly_fee: 420000, onboarding_fee: null },
  { code: 'INSTITUTIONAL', name: 'Institutional', min_members: 100001, max_members: 250000, monthly_fee: 795000, onboarding_fee: null },
  { code: 'NATIONAL', name: 'National', min_members: 250001, max_members: null, monthly_fee: null, onboarding_fee: null },
]

/** Onboarding for these tiers is a starting price, not a fixed one. */
export const ONBOARDING_FROM_TIERS = new Set(['CORPORATE'])

export const CORE_CAPABILITIES = [
  {
    area: 'Membership management',
    items: [
      'Member registration and profile management',
      'Member records and account information',
      'Membership status and lifecycle management',
      'Member self-service access',
    ],
  },
  {
    area: 'Savings and shares management',
    items: [
      'Savings account management',
      'Share capital management',
      'Deposits and withdrawals recording',
      'Member balances and statements',
    ],
  },
  {
    area: 'Loan management',
    items: [
      'Loan applications',
      'Loan assessment and approval workflows',
      'Loan disbursement recording',
      'Repayment management',
      'Loan balances and repayment schedules',
    ],
  },
  {
    area: 'Financial management',
    items: [
      'Financial ledgers',
      'Double-entry accounting',
      'Financial records and reporting',
      'Transaction recording and reconciliation',
    ],
  },
  {
    area: 'Credit and risk management',
    items: [
      'Guarantor management',
      'Loan portfolio monitoring',
      'Arrears tracking',
      'Late-loan reports (portfolio at risk, PAR)',
      'Collections management',
    ],
  },
  {
    area: 'Governance and internal controls',
    items: [
      'Administrative roles and permissions',
      'Maker-checker approval workflows',
      'Audit trails',
      'Transaction oversight',
      'Administrative accountability',
    ],
  },
  {
    area: 'Reporting and compliance support',
    items: [
      'Standard operational reports',
      'Financial reports',
      'Management dashboards',
      'Regulatory report generation and exports',
    ],
  },
  {
    area: 'Member and administrative platforms',
    items: [
      'SACCO member application and portal',
      'SACCO administration platform',
      'Administrative dashboards',
      'Standard platform updates and maintenance',
    ],
  },
] as const

export const PACKAGE_DIFFERENCES = [
  'Membership capacity',
  'Infrastructure and storage allocation',
  'Administrative and organisational complexity',
  'Branch and user requirements where applicable',
  'Support arrangements and service-level commitments',
  'Reporting and integration requirements',
  'Deployment and customisation requirements',
] as const

export const ONBOARDING_COVERS = [
  'SACCO account and institutional configuration',
  'Initial administrative account setup',
  'User roles and permissions configuration',
  'Configuration of financial and operational settings',
  'Opening balance setup, subject to agreed data requirements',
  'Standard data migration within the agreed scope',
  'Initial system testing and verification',
  'Staff orientation and training within the agreed scope',
  'Go-live preparation and deployment assistance',
] as const

export const ADDITIONAL_IMPLEMENTATION = [
  ['Extensive historical data migration', 'Project quotation'],
  ['Data cleaning and restructuring', 'Project quotation'],
  ['Complex financial reconciliation', 'Project quotation'],
  ['Additional training sessions', 'Per session or agreed package'],
  ['Custom reports', 'Per project'],
  ['Custom workflows', 'Per project'],
  ['Specialised integrations', 'Per project'],
  ['Dedicated deployment', 'Custom quotation'],
] as const

export const CONNECT_CHARGE_TYPES = [
  { title: 'Activation fee', body: 'Initial setup, configuration, credentials and testing.' },
  { title: 'Monthly service fee', body: 'Integration monitoring, maintenance and support.' },
  { title: 'Usage charge', body: 'Payment for the actual external service consumed.' },
] as const

export const CONNECT_SERVICES: {
  name: string
  provides: string
  basis: string
  detail: string
  release?: Release
}[] = [
  {
    name: 'Connect Payments',
    provides: 'Members pay in from M-Pesa with a prompt on their phone or through your Paybill, and loans are paid out straight to their M-Pesa',
    basis: 'Activation + agreed monthly fee + applicable usage charges',
    detail:
      'Provider (M-Pesa) charges and SaccoSphere charges are disclosed separately.',
  },
  {
    name: 'Connect Communications',
    provides: 'Text messages: one-time codes, receipts and reminders',
    basis: 'KSh 1.00 per SMS, with an optional management fee',
    detail:
      'One-time passwords, transaction confirmations, loan notifications, repayment reminders and guarantor invitations. Billed on actual usage or an agreed allowance.',
  },
  {
    name: 'Connect USSD',
    provides: 'SACCO services on basic phones by dialling a short code (*384…#)',
    basis: 'Activation + monthly service + usage',
    detail: 'Provider usage is charged on the contracted billing unit and depends on the provider and configuration.',
  },
  {
    name: 'Connect Identity',
    provides: 'Checks a member’s ID against the national register (IPRS)',
    basis: 'Per verification (est. KSh 20)',
    detail: 'Charged once per verification, not every month a member stays registered.',
  },
  {
    name: 'Connect Credit',
    provides: 'Credit reference bureau (CRB) checks before lending',
    basis: 'Per authorised check (est. KSh 50)',
    detail:
      'Charged per check successfully processed. No unlimited CRB usage is included by default; any allowance is agreed with the SACCO.',
  },
  {
    name: 'Connect AI',
    release: 'adminAi',
    provides: 'AI on your SACCO admin dashboards',
    basis: 'Monthly package or metered consumption',
    detail: 'Helps your staff read documents, explains reports in plain language, answers admin questions and analyses your data. The members’ AI assistant in the app is free and is never billed.',
  },
]

export const INTELLIGENCE_MODULES: readonly (readonly [string, string, Release])[] = [
  ['Advanced Portfolio Intelligence', 'Which products, branches and months of lending do well or badly, and how late loans move over time', 'portfolioIntelligence'],
  ['Predictive Risk Intelligence', 'Early warning of loans likely to fall behind. Your staff always decide what to do', 'riskIntelligence'],
  ['Treasury Intelligence', 'How much cash you will have and when, including what happens if repayments come in late', 'treasuryIntelligence'],
  ['Member Intelligence', 'Which members are active, going quiet or leaving, and how members save and borrow', 'memberIntelligence'],
  ['Institutional Intelligence', 'Board dashboards with trends, targets and comparisons over time', 'institutionalIntelligence'],
  ['Network Intelligence', 'Shared risk signals from SACCOs that sign up to take part, with no member or SACCO named', 'networkIntelligence'],
] as const

// F-41: what SACCOs buy. Prices are by member count and shown in the admin portal.
export const INTELLIGENCE_PACKS: readonly (readonly [string, string])[] = [
  ['Insight', 'Portfolio, Member and Institutional Intelligence: what happened and why'],
  ['Foresight', 'Predictive Risk and Treasury Intelligence: what is coming, in time to act'],
  ['Full Intelligence', 'Insight and Foresight together, for less than the two apart'],
] as const

export const PROFESSIONAL_SERVICES = [
  ['Additional staff training', 'Per session or package'],
  ['Extensive data migration', 'Project quotation'],
  ['Data cleaning and reconciliation', 'Project quotation'],
  ['Custom software development', 'Project quotation'],
  ['Specialised integrations', 'Project quotation'],
  ['Custom regulatory or management reports', 'Project quotation'],
  ['Dedicated infrastructure', 'Custom quotation'],
  ['Enterprise implementation', 'Custom quotation'],
  ['Technical advisory and process optimisation', 'Agreed engagement fee'],
] as const

export const SUPPORT_UPGRADES = [
  'Extended support hours',
  'Dedicated technical assistance',
  isLive('supportPlans') ? 'Agreed reply times for each level of urgency, tracked and reported' : 'Enhanced response-time commitments',
  'Dedicated account management',
  'Specialised enterprise support',
] as const

export const BILLING_STRUCTURE = [
  ['Core subscription', 'Monthly or agreed annual billing'],
  ['Onboarding', 'One-time'],
  ['Additional implementation', 'As agreed per project'],
  ['Connect monthly fees', 'Monthly, where applicable'],
  ['Connect usage', 'Monthly or per agreed billing cycle'],
  ['Transaction service fees', 'Based on applicable transactions'],
  ['Intelligence modules', 'Monthly or annual'],
  ['Professional services', 'By project milestone or agreement'],
] as const

export const ILLUSTRATIVE_INVOICE = [
  ['Medium Core subscription', 'KSh 70,000'],
  ['Connect Communications management', 'As contracted'],
  ['SMS usage', 'Actual usage (KSh 1.00 per SMS)'],
  ['CRB checks', 'Actual authorised checks (est. KSh 50)'],
  ['IPRS verifications', 'Actual verifications (est. KSh 20)'],
  ['Transaction service fees', 'Per your agreed transaction fee terms'],
  ['Intelligence module', 'If activated'],
] as const

export const CONTRACT_DOCUMENTS = [
  isLive('onlineOffers')
    ? 'A subscription agreement your signatory can read and accept online'
    : 'A subscription agreement',
  ...whenLive('agreements', 'A reminder before your agreement is due to renew'),
  'The selected package and membership capacity',
  'The onboarding scope',
  'A schedule of activated Connect services',
  'Applicable transaction fee terms',
  'Any Intelligence or Professional Services agreement',
  'Applicable service and support commitments',
] as const

export const TOTAL_COST = [
  ['Core subscription', 'Based on the registered membership capacity tier'],
  ['Onboarding', 'One-time onboarding and any additional implementation'],
  ['Connect services and usage', 'Activated services and usage: SMS, USSD, IPRS, CRB, AI'],
  ['Transaction fees and add-ons', 'Transaction service fees, plus any selected Intelligence or Professional Services'],
] as const

export const PRICING_COMMITMENT = [
  'Make essential SACCO management capabilities accessible',
  'Keep essential financial controls available across all packages',
  'Let SACCOs select only the additional services they need',
  'Link usage charges to actual consumption',
  'Disclose implementation and professional service costs before work begins',
  'Support SACCO growth without forcing unnecessary platform upgrades',
] as const
