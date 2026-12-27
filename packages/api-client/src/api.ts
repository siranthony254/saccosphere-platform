import { capabilityExtras, type CapabilityExtras, type OrganisationType } from '@saccosphere/schemas'
import {
  checkoutOutcome,
  savingsStatement,
  glStatement,
  trialBalance,
  reconciliationReport,
  payoutRecord,
  reviewOutcome,
  memberFigures,
  withMemberDetails,
  createdLoanId,
  collectPages,
  scheduleSummary,
  moneyValue,
  availableBalance,
  checkWithdrawalQuote,
  withdrawalBody,
  type WithdrawalInput,
  approvedLoans,
  approvalRows,
} from './financial'

import { apiCall, axiosInstance, getRefreshToken, getSaccoId, refreshSession, setAccessToken, setRefreshToken, type ApiError } from './core'
import type {
  LoginInput,
  RegisterInput,
  User,
  Sacco,
  Membership,
  MembershipApplication,
  LoanApplication,
  LoanApplicationInput,
  LoanComparisonItem,
  Transaction,
  Notification as AppNotification,
  STKPushInput,
  STKPushResponse,
  SaccoAdminDashboard,
  AdminMember,
  SuperAdminSacco,
} from '@saccosphere/schemas'
import {
  AuthTokensSchema,
  DashboardSchema,
  LoanApplicationSchema,
  MembershipSchema,
  NotificationSchema,
  RegisterInputSchema,
  SaccoConfigSchema,
  SaccoAdminDashboardSchema,
  SaccoSchema,
  STKPushInputSchema,
  AdminMemberSchema,
  SuperAdminSaccoSchema,
  TransactionSchema,
  UserSchema,
  RevenueChartSchema,
  TopSaccosSchema,
  PlatformAlertSchema,
} from '@saccosphere/schemas'

import { z } from 'zod'

// DRF renders Decimal as a string on serializer-backed routes and as a
// number on some APIViews. Reject missing, blank and non-financial values.
const decimal = z.union([z.number().finite(), z.string().regex(/^-?\d+(?:\.\d+)?$/)]).transform(Number).pipe(z.number().finite())
const loanRow = z.object({
  id: z.string().uuid(), amount: decimal, term_months: z.number().int().positive(),
  interest_rate: decimal, outstanding_balance: decimal,
}).passthrough()
const savingRow = z.object({
  id: z.string().uuid(), amount: decimal, total_contributions: decimal, total_withdrawals: decimal,
  savings_type: z.object({ name: z.string() }).nullable(), status: z.string().min(1),
}).passthrough()
const paymentRow = z.object({
  id: z.string().uuid(), amount: decimal, created_at: z.string().datetime({ offset: true }),
}).passthrough()
const portfolioSchema = z.object({
  total_saccos: z.number().int().nonnegative(),
  total_savings: decimal,
  saccos: z.array(z.object({
    sacco_id: z.string().uuid(), outstanding_loan_balance: decimal, savings_total: decimal,
  }).passthrough()),
  recent_transactions: z.array(paymentRow),
}).refine(p => p.total_saccos === p.saccos.length &&
  new Set(p.saccos.map(row => row.sacco_id)).size === p.total_saccos &&
  Math.round(p.total_savings * 100) === p.saccos.reduce((sum,row) => sum + Math.round(row.savings_total * 100), 0),
  'Portfolio rows and totals disagree.')

const supportContact = z.object({
  email: z.string(), phone: z.string(), whatsapp: z.string(), hours: z.string(), office: z.string(),
})
export type SupportContact = z.infer<typeof supportContact>
const supportRequestStatus = z.enum(['OPEN', 'REPLIED', 'RESOLVED'])
export type SupportRequestStatus = z.infer<typeof supportRequestStatus>
const supportRequest = z.object({
  id: z.string().uuid(), reference: z.string(), sacco_id: z.string().uuid().nullable(), handler_name: z.string(),
  topic: z.string(), topic_label: z.string(), status: supportRequestStatus, status_label: z.string(),
  item: z.object({
    type: z.enum(['payment', 'loan']), reference: z.string(), amount: decimal, status: z.string(), date: z.string(),
  }).nullable(),
  due_at: z.string(), is_late: z.boolean(), resolved_at: z.string().nullable(), created_at: z.string(), updated_at: z.string(),
})
const supportMessages = z.array(z.object({
  id: z.string().uuid(), from_staff: z.boolean(), body: z.string(), created_at: z.string(),
}))
const supportRequestDetail = supportRequest.extend({ messages: supportMessages })
const staffSupportRequest = supportRequest.extend({ member_name: z.string(), member_number: z.string() })
const staffSupportRequestDetail = staffSupportRequest.extend({
  member_phone: z.string().nullable(), member_email: z.string(), messages: supportMessages,
})
export type SupportRequest = z.infer<typeof supportRequest>
export type SupportRequestDetail = z.infer<typeof supportRequestDetail>
export type StaffSupportRequest = z.infer<typeof staffSupportRequest>
export type StaffSupportRequestDetail = z.infer<typeof staffSupportRequestDetail>

// The SACCO inbox and the SaccoSphere inbox work the same way.
const supportInbox = (base: 'sacco-requests' | 'platform-requests') => ({
  list: async (status?: SupportRequestStatus): Promise<StaffSupportRequest[]> =>
    validated(z.array(staffSupportRequest), await listRows(`/support/${base}/`, status ? { status } : undefined)),
  get: (id: string) =>
    apiCall<StaffSupportRequestDetail>('GET', `/support/${base}/${uuid(id)}/`, undefined, { responseSchema: staffSupportRequestDetail }),
  reply: (id: string, data: { message: string; resolve: boolean }) =>
    apiCall<StaffSupportRequestDetail>('POST', `/support/${base}/${uuid(id)}/`, data, { responseSchema: staffSupportRequestDetail }),
})

// A SACCO asking SaccoSphere for help.
const saccoTicket = z.object({
  id: z.string().uuid(), reference: z.string(), sacco_id: z.string().uuid(), sacco_name: z.string(),
  urgency: z.enum(['PAYMENTS_DOWN', 'BROKEN', 'QUESTION']), urgency_label: z.string(), subject: z.string(),
  status: supportRequestStatus, due_at: z.string(), is_late: z.boolean(), resolved_at: z.string().nullable(), created_at: z.string(),
})
const saccoTicketDetail = saccoTicket.extend({
  opened_by_name: z.string(), opened_by_phone: z.string(), opened_by_email: z.string(), messages: supportMessages,
})
export type SaccoTicket = z.infer<typeof saccoTicket>
export type SaccoTicketDetail = z.infer<typeof saccoTicketDetail>
const platformNotice = z.object({
  notice: z.object({ id: z.string().uuid(), message: z.string(), created_at: z.string() }).nullable(),
})
const ticketInbox = (base: 'sacco-tickets' | 'platform-tickets') => ({
  list: async (status?: SupportRequestStatus): Promise<SaccoTicket[]> =>
    validated(z.array(saccoTicket), await listRows(`/support/${base}/`, status ? { status } : undefined)),
  get: (id: string) =>
    apiCall<SaccoTicketDetail>('GET', `/support/${base}/${uuid(id)}/`, undefined, { responseSchema: saccoTicketDetail }),
  // `resolve` only counts when SaccoSphere replies.
  reply: (id: string, data: { message: string; resolve?: boolean }) =>
    apiCall<SaccoTicketDetail>('POST', `/support/${base}/${uuid(id)}/`, data, { responseSchema: saccoTicketDetail }),
})

const supportContacts = z.object({
  platform: supportContact,
  saccos: z.array(supportContact.extend({ sacco_id: z.string().uuid(), sacco_name: z.string() })),
})

const moneySummary = z.object({count: z.number().int().nonnegative(), total_amount: decimal}).passthrough()

function checkReportScope(data: { sacco_id?: string }) {
  if (getSaccoId() && data.sacco_id !== getSaccoId()) throw new Error('Report SACCO does not match the selection.')
}

export const complaintCategories = ['DELAY_REFUND', 'DELAY_DISBURSEMENT', 'STATEMENT_ACCESS',
  'SYSTEM_DOWNTIME', 'GUARANTOR_FORGERY', 'DECEASED_REFUND', 'DIVIDEND_NON_PAYMENT',
  'HOUSING_SHARES_DIVIDEND', 'CRB_LISTING', 'IRREGULAR_FOSA', 'FRAUD', 'OTHER'] as const
export const complaintChannels = ['PHONE', 'EMAIL', 'WALK_IN', 'APP', 'OTHER'] as const
const incomeAmount = z.string().regex(/^\d{1,16}(?:\.\d{1,2})?$/, 'Enter a non-negative amount with up to two decimal places.')
const incomeMonths = z.array(z.object({
  month:z.string().date().refine(value=>value.endsWith('-01'),'Use the first day of each month.'),
  net_income:incomeAmount,
})).min(1).refine(rows=>new Set(rows.map(row=>row.month)).size===rows.length,'Each month may appear only once.')
const evidenceKind = z.enum(['BANK_STATEMENT','MOBILE_MONEY_STATEMENT','INVOICES','PLATFORM_PAYOUT_REPORT','OTHER'])
const verificationSchema = z.object({
  id:z.string().uuid(),membership:z.string().uuid(),status:z.enum(['PENDING','APPROVED','REJECTED']),
  declared_monthly_obligations:z.union([incomeAmount,z.number().nonnegative()]).transform(String),
  months:z.array(z.object({month:z.string().date(),net_income:z.union([incomeAmount,z.number()]).transform(String)})),
  evidence:z.array(z.object({id:z.string().uuid(),kind:evidenceKind,period_start:z.string().date(),period_end:z.string().date(),file:z.string()})),
  review_notes:z.string().nullish(),verified_obligations:z.union([z.string(),z.number()]).nullish(),
}).passthrough()
const retailAmount = z.string().regex(/^\d{1,10}(?:\.\d{1,2})?$/).refine(s=>Number(s)>0)
const advanceSchema = z.object({id:z.string().uuid(),invoice:z.string().uuid(),outstanding_balance:decimal,
  status:z.enum(['ACTIVE','REPAID','WRITTEN_OFF'])}).passthrough()
const assetAmount = z.string().regex(/^\d{1,16}(?:\.\d{1,2})?$/, 'Enter a KES amount with up to two decimal places.')
  .refine(value => Number(value) > 0, 'Enter a positive amount.')
const valuationInput = z.object({
  value: assetAmount, valued_on: z.string().date(), method: z.enum(['ACQUISITION', 'PROFESSIONAL', 'DESKTOP']),
  valuer_name: z.string().trim().max(150).optional(),
})
const assetInput = z.object({
  membership_id: z.string().uuid(), identifier: z.string().trim().min(1).max(100),
  asset_class: z.enum(['VEHICLE', 'DEVICE', 'EQUIPMENT', 'PROPERTY', 'OTHER']), acquisition_value: assetAmount,
})
const complaintInput = z.object({
  category: z.enum(complaintCategories), channel: z.enum(complaintChannels),
  membership: z.string().uuid().nullable(), description: z.string().trim().min(1),
})

const adminStats = z.object({
  sacco_id: z.string().uuid(), total_members: z.number().int(), pending_applications: z.number().int(),
  total_savings_portfolio: decimal, total_loans_portfolio: decimal, active_loans_count: z.number().int(),
  pending_loan_approvals: z.number().int(), default_count: z.number().int(),
  default_rate: decimal, monthly_contributions: decimal,
}).partial().required({sacco_id: true})

function validated<T extends z.ZodTypeAny>(schema: T, data: unknown): z.output<T> {
  const result = schema.safeParse(data)
  if (!result.success) throw Object.assign(new Error('The server returned incomplete or invalid data.'), {
    code: 'INVALID_RESPONSE', details: { issues: result.error.issues },
  })
  return result.data
}

const PasswordResetResponseSchema = z.object({ message: z.string() })
const PasswordResetConfirmResponseSchema = z.object({ reset_token: z.string() })
const OTPResponseSchema = z.object({ message: z.string() })

// Version stamped on consent records the member app collects. Bump when the
// terms / privacy copy shown in the app materially changes.
const CONSENT_VERSION = 'v1.0'
const KycDocumentTypeSchema = z.enum(['id_front', 'id_back', 'passport', 'huduma'])
type KycDocumentType = z.infer<typeof KycDocumentTypeSchema>
type KycUploadFile = Blob | {
  uri: string
  name: string
  type: string
  file?: Blob
}

function appendUpload(form: FormData, key: string, file: KycUploadFile) {
  if ('uri' in file && file.file) form.append(key, file.file, file.name)
  else form.append(key, file as Blob)
}

const parseInput = <T>(schema: z.ZodType<T>, data: unknown): T => schema.parse(data)
const uuid = (value: string) => z.string().uuid().parse(value)
const isUuid = (value: string) => z.string().uuid().safeParse(value).success
const requiredString = (value: string) => z.string().min(1).parse(value)
// Array consumers need every page. Keep explicit page navigation and nested
// reports separate. Rebuild requests locally so filters survive every page.
// page_size=100 is SaccoSpherePagination.max_page_size: default 20-row pages
// made each full walk 5x more sequential requests against the 1000/hour
// user throttle. Paginators without page_size_query_param simply ignore it;
// callers may still override it explicitly.
const LIST_PAGE_SIZE = 100
export type DemoRequestStatus = 'NEW' | 'CONTACTED' | 'QUALIFIED' | 'CLOSED'
export type DemoRequestLead = {
  id: string
  full_name: string
  sacco_name: string
  role: string
  member_count: number | null
  phone: string
  email: string
  message: string
  source: string
  status: DemoRequestStatus
  notes: string
  created_at: string | null
  updated_at: string | null
}
const DEMO_REQUEST_STATUSES: DemoRequestStatus[] = ['NEW', 'CONTACTED', 'QUALIFIED', 'CLOSED']
const toDemoRequestLead = (item: any): DemoRequestLead => ({
  id: String(item?.id ?? ''),
  full_name: String(item?.full_name ?? ''),
  sacco_name: String(item?.sacco_name ?? ''),
  role: String(item?.role ?? ''),
  member_count: Number.isInteger(item?.member_count) ? item.member_count : null,
  phone: String(item?.phone ?? ''),
  email: String(item?.email ?? ''),
  message: String(item?.message ?? ''),
  source: String(item?.source ?? ''),
  status: DEMO_REQUEST_STATUSES.includes(item?.status) ? item.status : 'NEW',
  notes: String(item?.notes ?? ''),
  created_at: item?.created_at ?? null,
  updated_at: item?.updated_at ?? null,
})

function listRows<T = any>(url: string, params?: Record<string, unknown>, saccoId?: string) {
  return collectPages<T>(page => apiCall('GET', url, undefined, { saccoId, params: { page_size: LIST_PAGE_SIZE, ...params, page } }))
}

const unwrapResults = <T = any>(value: any): T[] => {
  if (Array.isArray(value)) return value as T[]
  if (Array.isArray(value?.results)) return value.results as T[]
  if (Array.isArray(value?.data)) return value.data as T[]
  return []
}

const billingAmount = decimal.refine(n => n >= 0 && /^\d+(?:\.\d{1,2})?$/.test(String(n)))
const quoteSchema = z.object({
  id:z.string().uuid(), sacco_id:z.string().uuid(), quoted_at:z.string().datetime({offset:true}),
  expires_at:z.string().datetime({offset:true}).nullable(),
  member_count_used:z.number().int().nonnegative(), tier_version_id:z.string().uuid(),
  tier_code:z.string().min(1), subscription_fee:billingAmount.nullable(), onboarding_fee:billingAmount.nullable(),
  subscription_override_version_id:z.string().uuid().nullable(),
  connect_rate_quotes:z.record(z.object({
    rate:billingAmount.nullable(),service_version_id:z.string().uuid().nullable(),activation_version_id:z.string().uuid()
  })),
})
const missingPricing = z.object({
  sacco_id:z.string().uuid(),sacco_name:z.string(),tier_code:z.string(),tier_name:z.string(),
  missing_subscription_fee:z.boolean(),missing_onboarding_fee:z.boolean(),
})
const billingNotStarted = z.object({
  sacco_id:z.string().uuid(),sacco_name:z.string(),payment_ready:z.boolean(),
})
// Fees stay as the server's own text: the confirmed figure is sent back
// exactly as it was shown.
const feeText = z.string().regex(/^\d+(\.\d{1,2})?$/).nullable()
const billingTerms = z.object({
  sacco_id:z.string().uuid(),tier_name:z.string(),onboarding_fee:feeText,monthly_fee:feeText,
})
const startBillingInput = z.object({
  agreement_reference:z.string().trim().min(1).max(100),signatory_name:z.string().trim().min(1).max(200),
  agreement_signed_on:z.string().date(),go_live_date:z.string().date(),onboarding_fee:feeText,
})
export type StartBillingInput = z.infer<typeof startBillingInput>
// InvoiceLineItem.platform_fee is max_digits=10, decimal_places=2.
export const MAX_MANUAL_CHARGE = 99_999_999.99
const manualCharge = z.object({
  description:z.string().trim().min(1),
  amount:z.string().trim().regex(/^\d+(\.\d{1,2})?$/).refine(v=>Number(v)>0&&Number(v)<=MAX_MANUAL_CHARGE),
})
const missingGroup = z.object({
  id:z.string().uuid(),sacco_name:z.string(),user_email:z.string(),member_number:z.string().nullable(),
  status:z.string().min(1),application_date:z.string().datetime({offset:true}),
})

// Shared invoice shape for both consoles.
const invoiceTotals = z.record(z.object({
  count:z.number().int().nonnegative(), total_fee:billingAmount, total_gross_amount:billingAmount,
}))
const invoiceSchema = z.object({
  sacco_id:z.string().uuid(), sacco_name:z.string().trim().min(1),
  id:z.string().uuid(), invoice_number:z.string().min(1),
  // F-41: ADD_ON_FIRST_PAYMENT is the first month of an add-on; it can be cancelled.
  invoice_type:z.enum(['RECURRING','ONBOARDING','CONNECT_ACTIVATION','MANUAL_CHARGE','ANNUAL_SUBSCRIPTION','ADD_ON_FIRST_PAYMENT']),
  billing_month:z.string().date(), total_amount:billingAmount,
  status:z.enum(['draft','sent','paid','overdue','suspended','cancelled']),
  due_date:z.string().date(), sent_at:z.string().nullable(), paid_at:z.string().nullable(),
  line_items_count:z.number().int().nonnegative(), days_overdue:z.number().int().nonnegative(), pdf_url:z.string(),
  // F-17 VAT. Older servers send none of these: no VAT.
  subtotal_amount:billingAmount.nullish(), vat_rate:billingAmount.optional().default(0),
  vat_amount:billingAmount.optional().default(0), prices_include_vat:z.boolean().optional().default(false),
  terms_version:z.number().int().nullish(),
})
// Each one-time invoice type holds only its own kind of line; monthly invoices hold none of them.
const oneTimeLine:Record<string,string> = {
  ONBOARDING:'onboarding_fee', CONNECT_ACTIVATION:'connect_activation_fee', MANUAL_CHARGE:'manual_charge',
  ANNUAL_SUBSCRIPTION:'annual_subscription_fee', ADD_ON_FIRST_PAYMENT:'add_on_first_payment',
}
const invoiceLine = z.object({
  transaction_type:z.string().min(1), gross_amount:billingAmount, net_amount:billingAmount,
  platform_fee:billingAmount, fee_model:z.string(), rate_applied:z.string(), description:z.string().default(''),
  created_at:z.string(), transaction_ref:z.string().nullable(),
})
const invoicePreview = z.object({
  billing_month:z.string().date(),projected_invoice_total:billingAmount,
  transactions_count:z.number().int().nonnegative(),by_type:invoiceTotals,note:z.string(),
})
function checkFeeTotals(totals:z.output<typeof invoiceTotals>,count:number,amount:number){
  const rows=Object.values(totals)
  if(rows.reduce((sum,r)=>sum+r.count,0)!==count||
    rows.reduce((sum,r)=>sum+Math.round(r.total_fee*100),0)!==Math.round(amount*100))
    throw new Error('Billing totals do not match the breakdown. Refresh before continuing.')
}
const normalizeInvoice = (data:unknown) => {
  const {billing_month,total_amount,paid_at,...fields}=validated(invoiceSchema,data)
  return {...fields,period:billing_month,amount:total_amount,paid_date:paid_at}
}

const normalizeStkPushResponse = (payload: any): STKPushResponse => ({
  checkout_request_id: String(payload.checkout_request_id ?? ''),
  merchant_request_id: payload.merchant_request_id ?? undefined,
  transaction_id: payload.transaction_id ?? undefined,
  message: String(payload.message ?? 'Check your phone to enter your M-Pesa PIN.'),
})

// Plain-language text for services.engines.loan_limits reason codes.
export const LOAN_LIMIT_REASON_TEXT: Record<string, string> = {
  NOT_A_MEMBER: 'You need an approved membership first.',
  MEMBERSHIP_TOO_NEW: 'Your membership is too new for a loan yet.',
  NO_SAVINGS: 'You need savings before you can borrow.',
  NO_VERIFIED_INCOME: 'We need proof of income (a payslip or verified income) before we can offer a loan.',
  INCOME_HISTORY_TOO_SHORT: 'Your income history is too short. Add more months of income records.',
  INCOME_TOO_IRREGULAR: 'Your income changes too much month to month for a loan right now.',
  NO_INCOME_HEADROOM: 'Your current repayments already use the share of income you can borrow against.',
}

// Mirrors approvals.models.ActionType (backend) - kept here, not fetched,
// since the choices are static and there is no endpoint that lists them.
export const APPROVAL_ACTION_TYPE_LABELS: Record<string, string> = {
  WITHDRAWAL: 'Savings withdrawal',
  LOAN_DISBURSEMENT: 'Loan disbursement',
  SAVINGS_REVERSAL: 'Savings balance reversal',
  PRODUCT_RATE_CHANGE: 'Product rate or fee change',
  MEMBER_PHONE_CHANGE: 'Member phone number change',
  DIVIDEND_APPROVE: 'Dividend declaration approval',
  DIVIDEND_DISBURSE: 'Dividend disbursement',
  WRITE_OFF: 'Loan write-off',
  SUSPENSE_CLEARING: 'Suspense clearing',
  SUSPENSE_REFUND: 'Suspense refund via B2C',
  B2C_FLOAT_MOVE: 'B2C float move',
  RESTRUCTURING: 'Loan restructuring',
  LOAN_INSIDER_APPROVAL: 'Insider loan approval',
  CHECKOFF_VARIANCE_RESOLUTION: 'Check-off variance resolution',
  GUARANTOR_RECOVERY: 'Guarantor pledge recovery',
  MANUAL_JOURNAL: 'Manual journal entry',
  MEMBER_EXIT_REFUND: 'Member exit refund payout',
  DECEASED_CLAIM_SETTLEMENT: 'Deceased member claim settlement',
  SACCO_ONBOARDING_COMMIT: 'SACCO onboarding commit',
  SACCO_ONBOARDING_ROLLBACK: 'SACCO onboarding rollback',
  BRANCH_TRANSFER: 'Member branch transfer',
  AGENT_AUTONOMY_RAISE: 'Agent autonomy increase',
  AGENT_MESSAGE_KIND_APPROVE: 'Agent message type approval',
  LOAN_BANK_PAYOUT: 'Loan paid by bank transfer',
  COUNTRY_RULE_CHANGE: 'Country rule change',
  SACCO_RULE_CHANGE: 'SACCO rule change',
  COUNTRY_SETTINGS_CHANGE: 'Country settings or status change',
  SACCO_COUNTRY_CHANGE: 'Move a SACCO to another country',
  COMMERCIAL_TERMS_CHANGE: 'Commercial terms change',
  TRANCHE_DRAWDOWN: 'Staged-loan tranche drawdown',
  AI_LIMIT_RAISE: 'Monthly AI limit raise',
  SACCO_REPORT_REMOVAL: 'Remove a kept past report',
  DAIRY_PRICE_CHANGE: 'Dairy milk price change',
  COFFEE_PAY_ROUND: 'Coffee pay round',
  TELLER_CASH_WITHDRAWAL: 'Cash withdrawal at the counter',
  VAULT_CASH_MOVE: 'Cash moved between the bank and a branch vault',
  SALARY_RUN_POST: 'Salary run paid into FOSA accounts',
}

// Matches approvals.serializers.ApprovalRequestSerializer exactly -
// requested_by/sacco are bare FK ids (no nested user data exists to
// resolve them against), decisions carry each decider's own id/reason/
// decided_at.
const normalizeApprovalRequest = (item: any) => ({
  branch: item.branch,
  escalated_from_level: item.escalated_from_level,
  id: String(item.id),
  action_type: String(item.action_type ?? ''),
  action_label: APPROVAL_ACTION_TYPE_LABELS[item.action_type] ?? String(item.action_type ?? 'Unknown action'),
  status: String(item.status ?? 'PENDING'),
  payload: (item.payload ?? {}) as Record<string, unknown>,
  amount: item.amount != null ? Number(item.amount) : null,
  requested_by: item.requested_by != null ? String(item.requested_by) : null,
  required_approvals: Number(item.required_approvals ?? 0),
  approvals_received: Number(item.approvals_received ?? 0),
  error_message: item.error_message ?? null,
  expires_at: item.expires_at ?? null,
  created_at: item.created_at ?? null,
  resolved_at: item.resolved_at ?? null,
  decisions: Array.isArray(item.decisions)
    ? item.decisions.map((d: any) => ({
        id: String(d.id),
        user: d.user != null ? String(d.user) : null,
        decision: String(d.decision ?? ''),
        reason: String(d.reason ?? ''),
        decided_at: d.decided_at ?? null,
      }))
    : [],
})

const normalizeCheckoffEmployer = (item: any) => ({
  id: String(item.id),
  sacco: item.sacco != null ? String(item.sacco) : null,
  name: String(item.name ?? ''),
  code: String(item.code ?? ''),
  contact_name: item.contact_name ?? '',
  contact_phone: item.contact_phone ?? '',
  contact_email: item.contact_email ?? '',
  bank_name: item.bank_name ?? '',
  bank_account_number: item.bank_account_number ?? '',
  payday_day_of_month: Number(item.payday_day_of_month ?? 28),
  remittance_deadline_days: Number(item.remittance_deadline_days ?? 10),
  export_column_mapping: item.export_column_mapping ?? {},
  import_column_mapping: item.import_column_mapping ?? {},
  auto_generate_schedule: Boolean(item.auto_generate_schedule),
  active: Boolean(item.active),
  created_at: item.created_at ?? null,
  updated_at: item.updated_at ?? null,
})

const normalizeCheckoffSchedule = (item: any) => ({
  id: String(item.id),
  employer: item.employer != null ? String(item.employer) : null,
  period: String(item.period ?? ''),
  status: String(item.status ?? 'DRAFT'),
  expected_deduction_date: item.expected_deduction_date ?? null,
  expected_remittance_date: item.expected_remittance_date ?? null,
  generated_at: item.generated_at ?? null,
  locked_at: item.locked_at ?? null,
  corrects: item.corrects ?? null,
  lines: (Array.isArray(item.lines) ? item.lines : []).map((l: any) => ({
    id: String(l.id),
    member_employment: l.member_employment != null ? String(l.member_employment) : null,
    item_type: String(l.item_type),
    repayment_schedule: l.repayment_schedule ?? null,
    savings_type: l.savings_type ?? null,
    amount: Number(l.amount ?? 0),
    status: String(l.status),
    accrued_at: l.accrued_at ?? null,
    cleared_at: l.cleared_at ?? null,
  })),
})

const normalizeCheckoffVariance = (item: any) => ({
  id: String(item.id),
  schedule_line: item.schedule_line ?? null,
  import_line: item.import_line ?? null,
  reason_code: String(item.reason_code),
  status: String(item.status),
  resolution_action: item.resolution_action ?? '',
  resolution_notes: item.resolution_notes ?? '',
  resolved_by: item.resolved_by ?? null,
  resolved_at: item.resolved_at ?? null,
  approval_request: item.approval_request ?? null,
  created_at: item.created_at,
})

function migrationResult(batchId: string, expected: 'COMMITTED' | 'ROLLED_BACK', data: unknown) {
  return validated(z.union([
    z.object({ status: z.literal('PENDING'), approval_request_id: z.string().uuid() }),
    z.object({ status: z.literal(expected), batch_id: z.literal(batchId) }),
  ]), data)
}

const claimSchema = z.object({
  id: z.string().uuid(), membership: z.string().uuid(), reported_at: z.string(),
  status: z.enum(['DOCUMENTS_PENDING', 'UNDER_REVIEW', 'APPROVED', 'COMPLETED', 'REJECTED']),
  loan_clearance_amount: decimal.nullish(),
  documents: z.array(z.object({
    id: z.string().uuid(), document_type: z.string(), file_name: z.string(), is_verified: z.boolean(),
  }).passthrough()),
  nominee_shares: z.array(z.object({
    id: z.string().uuid(), nominee_name: z.string().optional(), percentage: decimal, share_amount: decimal,
  }).passthrough()),
}).passthrough()


export type WithdrawSavingsResult =
  | { kind: 'initiated'; conversationId: string; requestedAmount: number; netAmountSent: number; platformFee: number; transactionId: string; message: string }
  | { kind: 'pending_approval'; approvalRequestId: string; transactionId: string; detail: string }
  | { kind: 'unknown'; transactionId: string; message: string }
  | { kind: 'duplicate'; transactionId: string | null; conversationId: string | null; message: string }

export type StaffLoginResult =
  | { kind: 'tokens'; access: string; refresh?: string; user: User }
  | { kind: 'mfa_required'; challenge_token: string }
  | { kind: 'mfa_enrollment_required'; enrollment_token: string }

const normalizeUser = (user: any, roleOverrides?: { role?: User['role']; sacco_id?: string | null; sacco_slug?: string | null }): User => {
  const createdAt = user.created_at ?? user.date_joined ?? new Date().toISOString()
  const kycStatus = String(user.kyc_status ?? user.status ?? 'not_started').toLowerCase()
  const saccoContext = user.sacco_context ?? {}

  // Backend authority is saccomanagement.Role, exposed through sacco_context.
  // User.role may remain MEMBER even when the user has a SACCO_ADMIN role row.
  const rawRole = String(roleOverrides?.role ?? saccoContext.role ?? user.role ?? 'member').toLowerCase()
  let role: User['role'] = 'member'
  if (rawRole === 'superadmin' || rawRole === 'super_admin') role = 'superadmin'
  else if (rawRole === 'sacco_admin') role = 'sacco_admin'
  else if (rawRole === 'member') role = 'member'

  return UserSchema.parse({
    ...user,
    phone: user.phone ?? user.phone_number ?? '',
    phone_number: user.phone_number ?? user.phone ?? '',
    role,
    kyc_status: kycStatus === 'approved' ? 'verified' : kycStatus,
    iprs_verified: Boolean(user.iprs_verified),
    national_id: user.national_id ?? null,
    sacco_id: roleOverrides?.sacco_id ?? saccoContext.sacco_id ?? user.sacco_id ?? null,
    sacco_slug: roleOverrides?.sacco_slug ?? saccoContext.sacco_slug ?? user.sacco_slug ?? null,
    created_at: createdAt,
  })
}


const normalizeKenyanPhoneNumber = (phone: string) => {
  let cleaned = String(phone).trim().replace(/[\s-()]+/g, '')

  if (cleaned.startsWith('+')) {
    cleaned = cleaned.slice(1)
  }

  // Remove non-digits
  cleaned = cleaned.replace(/[^0-9]/g, '')

  // Handle 25407... or 2547...
  if (cleaned.startsWith('254')) {
    const rest = cleaned.slice(3)
    if (rest.startsWith('0')) {
      return `+254${rest.slice(1)}`
    }
    return `+254${rest}`
  }

  // Handle 07...
  if (cleaned.startsWith('0')) {
    return `+254${cleaned.slice(1)}`
  }

  // Handle 7...
  if (cleaned.length === 9) {
    return `+254${cleaned}`
  }

  return `+${cleaned}`
}

const normalizeSacco = (sacco: any): Sacco => {
  const membershipType = String(sacco.membership_type ?? (sacco.membership_open === false ? 'closed' : 'open')).toLowerCase()
  const slug =
    sacco.slug ??
    String(sacco.name ?? sacco.id)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')

  const rawLogoUrl = sacco.logo_url ?? sacco.logo
  const logo_url = rawLogoUrl && typeof rawLogoUrl === 'string' && rawLogoUrl.trim() !== '' ? rawLogoUrl : undefined

  return SaccoSchema.parse({
    ...sacco,
    id: String(sacco.id),
    slug,
    initials:
      sacco.initials ??
      String(sacco.name ?? 'SA')
        .split(/\s+/)
        .map((part: string) => part[0])
        .join('')
        .slice(0, 3)
        .toUpperCase(),
    color: sacco.color ?? '#6D28D9',
    membership_type: membershipType === 'closed' ? 'invitation_only' : membershipType,
    status: String(sacco.status ?? (sacco.is_active === false ? 'suspended' : 'active')).toLowerCase(),
    sasra_reg_no: sacco.sasra_reg_no ?? '',
    sector: sacco.sector ?? 'SACCO',
    county: sacco.county ?? '',
    logo_url,
    member_count: Number(sacco.member_count ?? 0),
    default_interest_rate: Number(sacco.default_interest_rate ?? sacco.loan_rate_pct ?? 0),
    loan_multiplier: Number(sacco.loan_multiplier ?? 0),
    description: sacco.description ?? undefined,
    established_year: sacco.established_year != null ? Number(sacco.established_year) : undefined,
    min_age: sacco.min_age != null ? Number(sacco.min_age) : undefined,
    min_monthly_contribution: sacco.min_monthly_contribution != null ? Number(sacco.min_monthly_contribution) : undefined,
    registration_fee: sacco.registration_fee != null ? Number(sacco.registration_fee) : undefined,
    min_share_capital: sacco.min_share_capital != null ? Number(sacco.min_share_capital) : undefined,
    membership_open: sacco.membership_open ?? sacco.is_open_to_new_members ?? undefined,
    application_review_days: sacco.application_review_days ?? undefined,
  })
}

const normalizeSuperAdminSacco = (sacco: any): SuperAdminSacco => {
  const base = normalizeSacco(sacco)
  const status = String(sacco.status ?? (sacco.is_active === false ? 'suspended' : 'active')).toLowerCase()
  const healthStatus = String(sacco.health_status ?? 'GOOD').toUpperCase()
  const normalizedHealthStatus = healthStatus === 'API_ISSUE' || healthStatus === 'REVIEW' ? healthStatus : 'GOOD'

  return SuperAdminSaccoSchema.parse({
    organisation_type: sacco.organisation_type,
    id: base.id,
    slug: base.slug,
    name: base.name,
    sector: base.sector ?? 'unknown',
    initials: base.initials,
    color: base.color,
    sasra_reg_no: base.sasra_reg_no,
    status: status === 'suspended' ? 'suspended' : 'active',
    is_active: sacco.is_active ?? true,
    member_count: Number(base.member_count ?? 0),
    members_on_app: Number(base.member_count ?? 0),
    health_status: normalizedHealthStatus,
    health: normalizedHealthStatus === 'GOOD' ? 'healthy' : normalizedHealthStatus === 'API_ISSUE' ? 'critical' : 'warning',
    joined_platform_at: (base as Sacco & { created_at?: string }).created_at ?? new Date().toISOString(),
    created_at: (base as Sacco & { created_at?: string }).created_at ?? new Date().toISOString(),
    last_transaction_at: sacco.last_transaction_at ?? null,
    // SaccoDetailSerializer-only fields - SuperAdminSaccoSchema already
    // declared these, but base's real values (now carried by
    // normalizeSacco/SaccoSchema) were never actually passed through here.
    email: (base as Sacco & { email?: string }).email ?? null,
    phone: (base as Sacco & { phone?: string }).phone ?? null,
    website: (base as Sacco & { website?: string }).website ?? null,
  })
}

function membershipStatus(value: unknown): Membership['status'] {
  const status = String(value ?? '').toLowerCase()
  if (status === 'approved') return 'active'
  if (status === 'pending' || status === 'submitted') return 'applied'
  return MembershipSchema.shape.status.safeParse(status).data ?? 'unknown'
}

const normalizeMembership = (membership: any): Membership => {
  const sacco = membership.sacco ?? {}
  const normalizedStatus = membershipStatus(membership.status)

  // MembershipSaccoSerializer now sends a real sacco.id (previously it only
  // had name/logo, which silently fell back to membership.id here - the
  // Membership's own id masquerading as the SACCO's id. That broke every
  // call site needing the real sacco UUID (Contribute, statement downloads,
  // savings lookups) with no visible error. Left empty rather than
  // reintroducing a wrong-but-plausible fallback if a caller somehow still
  // omits it - an honest empty string surfaces as a clear "SACCO loading"
  // guard instead of a confusing 404 deep in an unrelated request.
  const saccoId = membership.sacco_id ?? sacco.id ?? ''
  const saccoIdStr = String(saccoId)

  // Handle applied_at - ensure valid datetime format
  let appliedAt = membership.applied_at ?? membership.application_date
  if (!appliedAt || typeof appliedAt !== 'string') {
    appliedAt = new Date().toISOString()
  } else if (!appliedAt.includes('T') && !appliedAt.includes('Z')) {
    // Try to parse non-ISO dates
    const parsed = new Date(appliedAt)
    appliedAt = isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString()
  }

  return MembershipSchema.parse({
    home_branch: membership.home_branch,
    id: membership.id,
    sacco_id: saccoIdStr,
    sacco_slug:
      membership.sacco_slug ??
      String(sacco.name ?? membership.sacco_name ?? membership.id)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, ''),
    sacco_name: membership.sacco_name ?? sacco.name ?? 'SACCO',
    sacco_color: membership.sacco_color ?? '#6D28D9',
    sacco_initials:
      membership.sacco_initials ??
      String(sacco.name ?? membership.sacco_name ?? 'SA')
        .split(/\s+/)
        .map((part: string) => part[0])
        .join('')
        .slice(0, 3)
        .toUpperCase(),
    member_number: membership.member_number ?? '',
    status: normalizedStatus,
    savings_total: moneyValue(membership.savings_total),
    bosa_balance: moneyValue(membership.bosa_balance),
    fosa_balance: moneyValue(membership.fosa_balance),
    share_capital: moneyValue(membership.share_capital),
    total_dividends: moneyValue(membership.total_dividends),
    monthly_contribution: moneyValue(membership.monthly_contribution),
    loan_limit: moneyValue(membership.loan_limit),
    joined_at: membership.joined_at ?? membership.approved_date ?? null,
    applied_at: appliedAt,
  })
}

async function loadMemberships(summaries: any[]): Promise<Membership[]> {
  const memberships = await listRows('/members/memberships/')
  return Promise.all(memberships.map(async membership => {
    const saccoId = membership.sacco?.id ?? membership.sacco
    const active = membership.status === 'APPROVED'
    const summary = active ? summaries.find(row => row.sacco_id === saccoId) : null
    const eligibility = active && saccoId
      ? await apiCall<any>('GET', '/services/loans/eligibility/', undefined, { params: { sacco_id: saccoId } }).catch(() => null)
      : null
    return normalizeMembership({
      ...membership,
      savings_total: summary?.savings_total,
      bosa_balance: summary?.bosa_total,
      fosa_balance: summary?.fosa_total,
      share_capital: summary?.share_capital_total,
      loan_limit: eligibility?.max_amount,
    })
  }))
}

const normalizeAdminDashboard = (data: unknown): SaccoAdminDashboard => {
  const dashboard = validated(adminStats, data)
  checkReportScope(dashboard)
  return SaccoAdminDashboardSchema.parse({
    total_members: dashboard.total_members,
    total_savings_kes: dashboard.total_savings_portfolio,
    active_loans_count: dashboard.active_loans_count,
    active_loans_kes: dashboard.total_loans_portfolio,
    default_rate_pct: dashboard.default_rate,
    contributions_mtd_kes: dashboard.monthly_contributions,
    pending_applications: dashboard.pending_applications,
    pending_loan_approvals: dashboard.pending_loan_approvals,
    members_in_arrears: dashboard.default_count,
  })
}

const normalizeAdminMember = (member: any): AdminMember => {
  const user = member.user ?? member
  const fullName = String(user.full_name || [user.first_name, user.last_name].filter(Boolean).join(' ')).trim()
  const [first_name, ...rest] = fullName.split(' ')
  const last_name = rest.join(' ') || (user.last_name || first_name)
  const kycStatus = String(user.kyc_status ?? member.kyc_status ?? 'unknown').toLowerCase()
  const recentTransactions = Array.isArray(member.recent_transactions) ? member.recent_transactions : []
  const savingsBreakdown = Array.isArray(member.savings_breakdown) ? member.savings_breakdown : []
  const activeLoans = Array.isArray(member.active_loans) ? member.active_loans : []

  return AdminMemberSchema.parse({
    home_branch: member.home_branch,
    id: String(member.id ?? user.id ?? ''),
    user_id: member.user?.id ? String(member.user.id) : member.user_id ? String(member.user_id) : user.id ? String(user.id) : null,
    application_id: member.application_id ? String(member.application_id) : null,
    saccosphere_id: member.member_number ? `SS-${member.member_number}` : String(member.id ?? ''),
    member_number: String(member.member_number ?? user.member_number ?? ''),
    first_name: String(first_name || user.first_name || ''),
    last_name: String(last_name || user.last_name || ''),
    email: String(user.email ?? member.email ?? ''),
    phone: String(user.phone_number ?? user.phone ?? member.phone_number ?? member.phone ?? ''),
    national_id: user.national_id ?? member.national_id ?? null,
    kyc_status:
      kycStatus === 'verified' || kycStatus === 'approved'
        ? 'verified'
        : kycStatus === 'rejected'
          ? 'rejected'
          : kycStatus === 'under_review'
            ? 'under_review'
            : kycStatus === 'pending' ? 'pending' : 'unknown',
    membership_status: membershipStatus(member.status),
    ...memberFigures(member),
    joined_at: member.approved_date ?? member.application_date ?? member.joined_at ?? null,
    last_active: recentTransactions[0]?.created_at ?? null,
    // Backend AdminMemberDetailSerializer fields — only present on the
    // single-member detail fetch (see the note on AdminMemberSchema).
    savings_breakdown: savingsBreakdown.map((s: any) => ({
      id: s.id ? String(s.id) : undefined,
      savings_type: s.savings_type,
      amount: Number(s.amount ?? 0),
      total_contributions: Number(s.total_contributions ?? 0),
      total_withdrawals: Number(s.total_withdrawals ?? 0),
      status: s.status,
      dividend_eligible: s.dividend_eligible != null ? Boolean(s.dividend_eligible) : true,
    })),
    active_loans: activeLoans.map((l: any) => ({
      id: String(l.id),
      loan_type: l.loan_type,
      amount: Number(l.amount ?? 0),
      interest_rate: Number(l.interest_rate ?? 0),
      term_months: l.term_months,
      outstanding_balance: Number(l.outstanding_balance ?? 0),
      status: l.status,
      created_at: l.created_at,
    })),
    recent_transactions: recentTransactions.map((t: any) => ({
      id: String(t.id),
      reference: t.reference,
      transaction_type: t.transaction_type,
      amount: Number(t.amount ?? 0),
      status: t.status,
      description: t.description,
      created_at: t.created_at,
    })),
  })
}

// payments.Transaction.TransactionType: deposit, repayment, disbursement, withdrawal
const TXN_TYPE_MAP: Record<string, Transaction['txn_type']> = {
  c2b_deposit: 'contribution',
  saving_deposit: 'contribution',
  deposit: 'contribution',
  registration: 'registration_fee',
  repayment: 'loan_repayment',
  disbursement: 'loan_disbursement',
}

// payments.Transaction.Status: pending, processing, sent, initiation_failed,
// completed, failed, amount_mismatch, reversed
const TXN_STATUS_MAP: Record<string, Transaction['status']> = {
  pending: 'pending',
  processing: 'pending',
  sent: 'pending',
  initiation_failed: 'failed',
  completed: 'completed',
  failed: 'failed',
  amount_mismatch: 'amount_mismatch',
  reversed: 'reversed',
  requested: 'pending',
  pending_approval: 'pending_approval',
  approved: 'pending',
  submitted: 'pending',
  pending_confirmation: 'unknown',
  under_review: 'under_review',
  unknown: 'unknown',
  rejected: 'rejected',
}

const normalizeTransaction = (input: unknown): Transaction => {
  const item: any = validated(paymentRow, input)
  const rawType = String(item.txn_type ?? item.transaction_type ?? item.type ?? 'unknown').toLowerCase()
  const txnType = TXN_TYPE_MAP[rawType] ?? rawType
  const amount = item.amount

  const providerName = String(item.provider_name ?? item.provider?.name ?? item.payment_method ?? '').toLowerCase()
  const paymentMethod = providerName.includes('m-pesa') || providerName.includes('mpesa')
    ? 'mpesa'
    : String(item.payment_method ?? 'unknown').toLowerCase()

  const rawStatus = String(item.status ?? 'unknown').toLowerCase()

  return {
    id: item.id,
    ref: item.ref ?? item.reference ?? item.id,
    description: item.description ?? item.narration ?? String(txnType).replace(/_/g, ' '),
    txn_type: TransactionSchema.shape.txn_type.safeParse(txnType).data ?? 'unknown',
    amount,
    direction: item.direction ?? (txnType === 'withdrawal' || txnType === 'loan_repayment' ? 'debit'
      : txnType === 'contribution' || txnType === 'loan_disbursement' ? 'credit' : 'unknown'),
    status: TransactionSchema.shape.status.parse(TXN_STATUS_MAP[rawStatus] ?? 'unknown'),
    payment_method: TransactionSchema.shape.payment_method.parse(paymentMethod),
    payment_ref: item.payment_ref ?? item.external_reference ?? null,
    platform_fee: moneyValue(item.platform_fee ?? item.fee_amount),
    balance_after: moneyValue(item.balance_after),
    sacco_id: item.sacco_id ?? (typeof item.sacco === 'string' ? item.sacco : item.sacco?.id) ?? undefined,
    sacco_name: item.sacco_name ?? item.sacco?.name ?? '',
    sacco_slug:
      item.sacco_slug ??
      String(item.sacco_name ?? item.sacco?.name ?? '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, ''),
    date: item.date ?? item.created_at ?? item.completed_at ?? new Date().toISOString(),
    completed_at: item.completed_at ?? null,
  }
}

const normalizeLoanStatus = (status: unknown): LoanApplication['status'] => {
  const normalized = String(status ?? 'unknown').toLowerCase()
  const statusMap: Record<string, LoanApplication['status']> = {
    pending: 'submitted',
    guarantors_pending: 'guarantors_pending',
    pending_approval: 'under_review',
    under_review: 'under_review',
    board_review: 'under_review',
    approved: 'approved',
    disbursement_pending: 'disbursement_pending',
    disbursed: 'disbursed',
    active: 'active',
    completed: 'closed',
    rejected: 'rejected',
    defaulted: 'defaulted',
  }
  return statusMap[normalized] ?? 'unknown'
}

const normalizeSaving = (saving: any, saccoId?: string) => ({
  available_balance: availableBalance(saving),
  id: String(saving.id),
  membership_id: String(saving.membership?.id ?? ''),
  sacco_id: String(saving.membership?.sacco_id ?? saving.membership?.sacco?.id ?? saccoId ?? ''),
  sacco_name: String(saving.membership?.sacco_name ?? saving.membership?.sacco?.name ?? ''),
  savings_type: String(saving.savings_type?.name ?? saving.savings_type ?? 'Savings'),
  amount: Number(saving.amount ?? 0),
  total_contributions: Number(saving.total_contributions ?? 0),
  total_withdrawals: Number(saving.total_withdrawals ?? 0),
  status: String(saving.status ?? '').toLowerCase(),
})


export type PaymentConfigStatus = 'PENDING' | 'VERIFIED' | 'VERIFICATION_FAILED' | 'APPROVED' | 'REJECTED'

const normalizePaymentConfigSubmission = (s: any) => ({
  id: String(s.id),
  sacco_id: String(s.sacco),
  shortcode: String(s.shortcode ?? ''),
  shortcode_type: String(s.shortcode_type ?? '') as 'PAYBILL' | 'TILL_NUMBER',
  environment: String(s.environment ?? '') as 'SANDBOX' | 'LIVE',
  has_own_daraja_app: Boolean(s.has_own_daraja_app),
  status: String(s.status ?? 'PENDING') as PaymentConfigStatus,
  verification_result: String(s.verification_result ?? ''),
  submitted_by_email: (s.submitted_by_email ?? null) as string | null,
  submitted_at: (s.submitted_at ?? null) as string | null,
  reviewed_by_email: (s.reviewed_by_email ?? null) as string | null,
  reviewed_at: (s.reviewed_at ?? null) as string | null,
  rejection_reason: String(s.rejection_reason ?? ''),
})

export interface PaginatedResponse<T> {
  results: T[]
  count: number
  next: string | null
  previous: string | null
}

//  AUTH 

function updateBillingExemption(saccoId: string, data: { exempt: boolean; reason?: string }) {
  const exempt = z.boolean().parse(data.exempt)
  const reason = exempt ? z.string().trim().min(1).parse(data.reason) : ''
  return apiCall('POST', `/billing/saccos/${uuid(saccoId)}/exemption/`, { exempt, reason }, {
    responseSchema: z.object({ sacco_id: z.literal(saccoId), billing_exempt: z.literal(exempt), billing_exempt_reason: z.string() }),
  })
}

const journal = z.object({
  id:z.string().uuid(), business_date:z.string().date(), description:z.string(), reference:z.string(),
  status:z.enum(['PENDING_APPROVAL','POSTED','REJECTED','EXPIRED','FAILED']),
  total_amount:decimal, failure_reason:z.string().nullish(),
  lines:z.array(z.object({gl_account:z.string().uuid(), gl_account_code:z.string(), gl_account_name:z.string(), debit:decimal, credit:decimal})),
})
const journalAmount = z.string().regex(/^\d{1,12}(?:\.\d{1,2})?$/).refine(v => Number(v)>0)
const journalInput = z.object({
  business_date:z.string().date(), description:z.string().trim().min(1).max(255), reference:z.string().trim().max(100),
  verification_code:z.string().trim().min(1).optional(),
  lines:z.array(z.object({gl_account:z.string().uuid(),debit:journalAmount.optional(),credit:journalAmount.optional()})).min(2).max(100),
}).refine(({lines}) => {
  const debits = new Set(lines.filter(l => l.debit).map(l => l.gl_account))
  if (lines.some(l => !!l.debit === !!l.credit || (l.credit && debits.has(l.gl_account)))) return false
  const sum = (side:'debit'|'credit') => lines.reduce((n,line) => n + Math.round(Number(line[side] ?? 0)*100),0)
  const total = sum('debit')
  return total === sum('credit') && total <= 99999999999999
}, 'Balance debits and credits on different accounts.')

export const api = {
  pricing: {
    // Each preview GET writes a new snapshot. Invoke only on an explicit user action.
    createQuote: async (saccoId:string) => validated(
      quoteSchema.extend({sacco_id:z.literal(uuid(saccoId))}),
      await apiCall('GET',`/billing/pricing/fee-preview/${saccoId}/`,undefined,{saccoId}),
    ),
    checkQuote: async (saccoId:string, quoteId:string) => validated(
      z.object({
        quote:quoteSchema.extend({id:z.literal(uuid(quoteId)),sacco_id:z.literal(uuid(saccoId))}),
        stale:z.boolean(), reasons:z.array(z.string()),
      }),
      await apiCall('GET',`/billing/pricing/quotes/${quoteId}/`,undefined,{saccoId}),
    ),
  },
  auth: {
    login: async (data: LoginInput) => {
      const payload = await apiCall<any>('POST', '/accounts/login/', {
        email: data.email,
        password: data.password,
      })

      // Staff accounts (is_staff / SACCO_ADMIN / SUPER_ADMIN) get an MFA
      // challenge or enrolment step instead of tokens. The member app has no
      // MFA flow, so fail with a clear error rather than storing an
      // undefined access token and crashing in schema parsing.
      if (payload?.mfa_required || payload?.mfa_enrollment_required || !payload?.access) {
        const error: ApiError = {
          code: 'STAFF_ACCOUNT_MFA_REQUIRED',
          message: 'This is a staff account and must sign in through the admin portal.',
        }
        throw error
      }

      setAccessToken(payload.access)

      // Fetch the authoritative profile after the access token is set. The login
      // payload can omit admin role context, while /accounts/me/ resolves
      // sacco_id for SACCO admins server-side.
      const [profile, kyc] = await Promise.all([
        apiCall<any>('GET', '/accounts/me/').catch(() => ({
          ...payload.user,
          sacco_context: payload.sacco_context ?? payload.user?.sacco_context,
          sacco_id: payload.sacco_id ?? payload.sacco_context?.sacco_id,
        })),
        apiCall<any>('GET', '/accounts/kyc/status/').catch(() => ({ status: 'not_started' })),
      ])

      return AuthTokensSchema.parse({
        access: payload.access,
        refresh: payload.refresh,
        user: normalizeUser({ ...profile, kyc_status: kyc.status }),
      })
    },

    // Staff/admin login (sacco-admin, super-admin) — distinct from `login`
    // above because any is_staff/SACCO_ADMIN/SUPER_ADMIN account now goes
    // through mandatory TOTP MFA (accounts.views._user_requires_staff_mfa):
    // /accounts/login/ returns one of three shapes, and only the first one
    // is real tokens. No KYC/member-profile fetch here - that's member-only.
    staffLogin: async (data: LoginInput): Promise<StaffLoginResult> => {
      const payload = await apiCall<any>('POST', '/accounts/login/', {
        email: data.email,
        password: data.password,
      })

      if (payload.mfa_required) {
        return { kind: 'mfa_required', challenge_token: String(payload.challenge_token) }
      }
      if (payload.mfa_enrollment_required) {
        return { kind: 'mfa_enrollment_required', enrollment_token: String(payload.enrollment_token) }
      }

      setAccessToken(payload.access)
      return {
        kind: 'tokens',
        ...AuthTokensSchema.parse({
          access: payload.access,
          refresh: payload.refresh,
          user: normalizeUser({
            ...payload.user,
            sacco_context: payload.sacco_context ?? payload.user?.sacco_context,
            sacco_id: payload.sacco_id ?? payload.user?.sacco_id,
          }),
        }),
      }
    },

    // Begin (or restart) TOTP enrollment. `enrollmentToken` comes from a
    // staffLogin() mfa_enrollment_required result - omit it only for the
    // secondary path (an already-logged-in staff account that was just
    // promoted and hasn't enrolled yet), which relies on the Bearer token
    // already attached by the request interceptor.
    mfaEnroll: (enrollmentToken?: string) =>
      apiCall<{ secret: string; otpauth_uri: string }>(
        'POST',
        '/accounts/mfa/enroll/',
        enrollmentToken ? { enrollment_token: enrollmentToken } : undefined,
      ),

    // Confirms enrollment with the first TOTP code and returns real tokens
    // plus the one-and-only plaintext view of the 10 recovery codes.
    // enrollmentToken is omitted for the secondary path — an
    // already-authenticated staff account enrolling voluntarily (e.g. from
    // a settings screen) relies on its Bearer token instead (see
    // _resolve_enrolling_user).
    mfaConfirm: async (enrollmentToken: string | undefined, code: string): Promise<StaffLoginResult & { kind: 'tokens'; recovery_codes: string[] }> => {
      const payload = await apiCall<any>('POST', '/accounts/mfa/confirm/', {
        ...(enrollmentToken ? { enrollment_token: enrollmentToken } : {}),
        code,
      })
      setAccessToken(payload.access)
      return {
        kind: 'tokens',
        recovery_codes: (payload.recovery_codes ?? []) as string[],
        ...AuthTokensSchema.parse({
          access: payload.access,
          refresh: payload.refresh,
          user: normalizeUser({
            ...payload.user,
            sacco_context: payload.sacco_context ?? payload.user?.sacco_context,
            sacco_id: payload.sacco_id ?? payload.user?.sacco_id,
          }),
        }),
      }
    },

    // Exchanges the login challenge_token + a TOTP/recovery code for real
    // tokens - the second step after staffLogin() returns mfa_required.
    mfaLoginVerify: async (challengeToken: string, code: string): Promise<StaffLoginResult> => {
      const payload = await apiCall<any>('POST', '/accounts/mfa/login-verify/', {
        challenge_token: challengeToken,
        code,
      })
      setAccessToken(payload.access)
      return {
        kind: 'tokens',
        ...AuthTokensSchema.parse({
          access: payload.access,
          refresh: payload.refresh,
          user: normalizeUser({
            ...payload.user,
            sacco_context: payload.sacco_context ?? payload.user?.sacco_context,
            sacco_id: payload.sacco_id ?? payload.user?.sacco_id,
          }),
        }),
      }
    },

    googleAuth: async (data: { token?: string; id_token?: string; code?: string; flow: 'login' | 'signup' }) => {
      const payload = await apiCall<any>('POST', '/accounts/oauth/google/callback/', {
        code: data.code || data.token || data.id_token,
        flow: data.flow,
      })

      setAccessToken(payload.access)

      // Fetch KYC status immediately after login
      const kyc = await apiCall<any>('GET', '/accounts/kyc/status/').catch(() => ({ status: 'not_started' }))

      return AuthTokensSchema.parse({
        access: payload.access,
        refresh: payload.refresh,
        user: normalizeUser({ ...payload.user, kyc_status: kyc.status }),
      })
    },


    register: async (data: RegisterInput) => {
      const input = parseInput(RegisterInputSchema, data)
      const normalizedPhone = normalizeKenyanPhoneNumber(input.phone_number)
      const user = await apiCall<any>('POST', '/accounts/register/', {
        first_name: input.first_name,
        last_name: input.last_name,
        email: input.email,
        phone_number: normalizedPhone,
        password: input.password,
        password2: input.password2,
      })
      const tokens = await apiCall<any>('POST', '/accounts/login/', {
        email: input.email,
        password: input.password,
      })
      setAccessToken(tokens.access)
      return AuthTokensSchema.parse({
        access: tokens.access,
        refresh: tokens.refresh,
        user: normalizeUser(tokens.user ?? user),
      })
    },

    refresh: refreshSession,

    // LogoutView requires `refresh` (400 otherwise) — without it the refresh
    // token is never blacklisted and stays usable for its full 7-day life.
    // Fall back to the in-memory token so no caller can silently skip it.
    logout: (refreshToken?: string | null) => {
      const refresh = refreshToken || getRefreshToken()
      if (!refresh) return Promise.resolve()
      return apiCall<void>('POST', '/accounts/logout/', { refresh })
    },

    sendOTP: (phone: string, options?: { purpose?: 'PHONE_VERIFY' | 'PASSWORD_RESET' | 'LOGIN'; channel?: 'PHONE' | 'EMAIL' }) => {
      const normalizedPhone = normalizeKenyanPhoneNumber(phone)
      return apiCall<{ message: string }>(
        'POST',
        '/accounts/otp/send/',
        {
          phone_number: z.string().min(10).parse(normalizedPhone),
          purpose: z.enum(['PHONE_VERIFY', 'PASSWORD_RESET', 'LOGIN']).parse(options?.purpose ?? 'PHONE_VERIFY'),
          channel: z.enum(['PHONE', 'EMAIL']).parse(options?.channel ?? 'PHONE'),
        },
        {
          responseSchema: OTPResponseSchema,
        }
      )
    },

    // OTPVerifyView returns {message} when the OTP has no user attached yet
    // (fresh registration), but the full UserProfileSerializer object (no
    // `message` field) when it does (re-verifying an existing user's phone) —
    // so it can't be forced through OTPResponseSchema. (Same shape mismatch
    // already hit and fixed below for kyc.submitId.)
    verifyOTP: async (phone: string, code: string, options?: { purpose?: 'PHONE_VERIFY' | 'PASSWORD_RESET' | 'LOGIN' }) => {
      const normalizedPhone = normalizeKenyanPhoneNumber(phone)
      const r = await apiCall<any>(
        'POST',
        '/accounts/otp/verify/',
        {
          phone_number: z.string().min(10).parse(normalizedPhone),
          code: z.string().length(6).parse(code),
          purpose: z.enum(['PHONE_VERIFY', 'PASSWORD_RESET', 'LOGIN']).parse(options?.purpose ?? 'PHONE_VERIFY'),
        }
      )
      return { message: typeof r?.message === 'string' ? r.message : 'Phone number verified.' }
    },

    resendOTP: (phone: string, options?: { purpose?: 'PHONE_VERIFY' | 'PASSWORD_RESET' | 'LOGIN'; channel?: 'PHONE' | 'EMAIL' }) => {
      const normalizedPhone = normalizeKenyanPhoneNumber(phone)
      return apiCall<{ message: string }>(
        'POST',
        '/accounts/otp/resend/',
        {
          phone_number: z.string().min(10).parse(normalizedPhone),
          purpose: z.enum(['PHONE_VERIFY', 'PASSWORD_RESET', 'LOGIN']).parse(options?.purpose ?? 'PHONE_VERIFY'),
          channel: z.enum(['PHONE', 'EMAIL']).parse(options?.channel ?? 'PHONE'),
        },
        { responseSchema: OTPResponseSchema }
      )
    },

    requestPasswordReset: (emailOrPhone: string) =>
      apiCall<{ message: string }>(
        'POST',
        '/accounts/password/reset/request/',
        {
          phone_number: z.string().min(10).parse(normalizeKenyanPhoneNumber(emailOrPhone)),
        },
        { responseSchema: PasswordResetResponseSchema }
      ),

    // Backend splits this into two calls: `confirm/` verifies the OTP and hands
    // back a short-lived `reset_token`, then `complete/` sets the new password.
    confirmPasswordReset: async (data: {
      phone_number: string
      code: string
      new_password: string
      new_password2: string
    }) => {
      const phone_number = z.string().min(10).parse(normalizeKenyanPhoneNumber(data.phone_number))
      const code = z.string().length(6).parse(data.code)
      const new_password = z.string().min(8).parse(data.new_password)
      const new_password2 = z.string().min(8).parse(data.new_password2)

      const { reset_token } = await apiCall<{ reset_token: string }>(
        'POST',
        '/accounts/password/reset/confirm/',
        { phone_number, code },
        { responseSchema: PasswordResetConfirmResponseSchema }
      )

      return apiCall<{ message: string }>(
        'POST',
        '/accounts/password/reset/complete/',
        { reset_token, new_password, new_password2 },
        { responseSchema: PasswordResetResponseSchema }
      )
    },

    changePassword: (data: {
      old_password: string
      new_password: string
      new_password2: string
    }) =>
      apiCall<{ message: string }>(
        'POST',
        '/accounts/password/change/',
        {
          old_password: z.string().min(6).parse(data.old_password),
          new_password: z.string().min(6).parse(data.new_password),
          new_password2: z.string().min(6).parse(data.new_password2),
        },
        { responseSchema: PasswordResetResponseSchema }
      ),

    registerDevice: (data: { device_id: string; platform: 'ios' | 'android'; device_name?: string; push_token?: string; biometric_enabled: boolean }) =>
      apiCall<any>('POST', '/accounts/device/register/', data),

    getDevices: () =>
      listRows('/accounts/devices/'),

    revokeDevice: (deviceId: string) =>
      apiCall<void>('DELETE', `/accounts/device/${deviceId}/`),

    // Attach a Google identity to the already-authenticated account.
    linkGoogle: (data: { id_token: string; nonce?: string }) =>
      apiCall<{ message?: string; email?: string }>('POST', '/accounts/oauth/google/link/', {
        id_token: data.id_token,
        ...(data.nonce ? { nonce: data.nonce } : {}),
      }),

    // Staff MFA & Step-Up — enroll/confirm/login-verify live earlier in
    // this object, next to staffLogin() (they share its real contract).

    mfaReset: (userId?: string) =>
      apiCall<{ detail?: string; message?: string }>('POST', '/accounts/mfa/reset/', userId ? { user_id: userId } : undefined),

    requestStepUpOtp: () =>
      apiCall<{ message?: string; detail?: string }>('POST', '/accounts/step-up/request-otp/'),

    // P24 Capabilities & Sector Gating
    // `saccoId` scopes the payload to one SACCO via X-Sacco-ID (needed by a
    // multi-SACCO member, who otherwise gets a null/no-tenant payload).
    getCapabilities: (saccoId?: string) =>
      apiCall<CapabilityExtras & {
        active_sacco: { id: string; name: string } | null
        requires_active_sacco: boolean
        // DT / NWDT / COMMISSIONER_ONLY; null when there is no active SACCO.
        licence_category: string | null
        // null when there is no active SACCO (build_capability_payload).
        capabilities: {
          withdrawable_savings_allowed: boolean
          b2c_ready: boolean
          c2b_ready: boolean
          payment_ready: boolean
        } | null
        sector: { code: string; label: string; confirmed: boolean; confirmed_at: string | null; effective_code: string } | null
        modules: Array<{ code: string; name: string; enabled: boolean; source: string }>
        // P40: effective delegated admin-permission codes for the active SACCO.
        admin_permissions: string[]
      }>('GET', '/accounts/me/capabilities/', undefined, saccoId ? { saccoId: uuid(saccoId) } : undefined).then(data => ({ ...data, ...capabilityExtras.parse(data) })),

    // P24: switching active SACCO blacklists the OLD refresh token server-side
    // and returns a brand-new {access, refresh, capabilities} triple — the
    // caller must replace all three, not just the access token, or every
    // subsequent silent refresh attempt uses a token the backend has already
    // revoked.
    setActiveSacco: async (saccoId: string, refreshToken: string) => {
      const payload = await apiCall<any>('POST', '/accounts/me/active-sacco/', {
        sacco_id: uuid(saccoId),
        refresh: refreshToken,
      })
      if (payload.access) {
        setAccessToken(payload.access)
      }
      if (payload.refresh) {
        setRefreshToken(payload.refresh)
      }
      return payload
    },

    // P37: sets or changes the USSD transaction PIN (distinct from the
    // account login password) — the only app/web screen for it; the PIN can
    // never be set/changed from a USSD session itself. First-time set sends
    // `password` (proof of possession); a change sends `old_pin` instead —
    // the backend infers which case applies from whether a PIN already
    // exists, so send whichever one the caller collected.
    setUssdPin: (data: { pin: string; pin2: string; password?: string; old_pin?: string }) =>
      apiCall<null>('POST', '/accounts/me/ussd-pin/', data),
  },

  approvals: {
    // ApprovalRequestSerializer is read_only_fields = fields on a plain
    // ModelSerializer: `requested_by`/`sacco` are bare FK ids (no nested
    // name/email - there's no user-directory endpoint to resolve them
    // against), and the decision's reason/decided-by/decided-at live
    // inside `decisions[]`, not on the request itself. Map honestly to
    // what the API actually returns rather than guessing field names that
    // don't exist.
    getPending: async () => {
      const items = await listRows('/approvals/pending/')
      return items.map(normalizeApprovalRequest)
    },

    getHistory: async (params?: { action_type?: string; status?: string }) => {
      const items = await listRows('/approvals/history/', params)
      return items.map(normalizeApprovalRequest)
    },

    // Deciding ALWAYS requires a fresh step-up verification (TOTP if the
    // user has an enrolled authenticator device, else a phone OTP) -
    // every call site must be ready for a 428 response (ApiError.status
    // === 428) and retry with `verification_code` once the caller has one
    // (see requestStepUpOtp, under `auth`).
    approve: (id: string, data?: { reason?: string; verification_code?: string }) =>
      apiCall<any>('POST', `/approvals/${uuid(id)}/approve/`, {
        reason: data?.reason ?? '',
        ...(data?.verification_code ? { verification_code: data.verification_code } : {}),
      }),

    reject: (id: string, data: { reason: string; verification_code?: string }) =>
      apiCall<any>('POST', `/approvals/${uuid(id)}/reject/`, {
        reason: data.reason,
        ...(data.verification_code ? { verification_code: data.verification_code } : {}),
      }),

    getSupportAccessGrants: async () => {
      const items = await listRows('/approvals/support-access-grants/')
      return items.map((item: any) => ({
        id: String(item.id),
        sacco: item.sacco ?? null,
        action_type: item.action_type ?? null,
        granted_to: item.granted_to != null ? String(item.granted_to) : '',
        granted_by: item.granted_by != null ? String(item.granted_by) : '',
        reason: String(item.reason ?? ''),
        starts_at: item.starts_at ?? null,
        expires_at: item.expires_at ?? null,
        revoked_at: item.revoked_at ?? null,
      }))
    },

    // granted_to is the platform support engineer's own user id - there is
    // no staff directory endpoint to look this up by name/email, so the
    // caller must have been given it (e.g. by the support ticket). sacco
    // is the admin's own SACCO (resolve via useSacco(), never a placeholder).
    createSupportAccessGrant: (data: {
      sacco_id: string
      granted_to: string
      reason: string
      action_type?: string | null
      starts_at?: string
      expires_at: string
    }) =>
      apiCall<any>('POST', '/approvals/support-access-grants/', {
        sacco: uuid(data.sacco_id),
        granted_to: data.granted_to,
        reason: data.reason,
        action_type: data.action_type || null,
        starts_at: data.starts_at ?? new Date().toISOString(),
        expires_at: data.expires_at,
      }),

    revokeSupportAccessGrant: (id: string) =>
      apiCall<void>('DELETE', `/approvals/support-access-grants/${uuid(id)}/`),
  },

  // ─── ACCOUNT / PRIVACY (ODPC) ──────────────────────────────────────────────

  account: {
    // Current consent status for every consent type (backend returns a plain
    // array, one row per type, with a `never_given` placeholder where none
    // has been recorded).
    getConsents: () =>
      apiCall<Array<{
        id?: string
        consent_type: string
        consent_type_display?: string
        version: string | null
        consented: boolean
        status?: string
        timestamp?: string
      }>>('GET', '/accounts/consents/list/'),

    getConsentHistory: () =>
      apiCall<Array<{
        id: string
        consent_type: string
        consent_type_display?: string
        version: string
        consented: boolean
        status?: string
        timestamp: string
      }>>('GET', '/accounts/consents/history/'),

    giveConsent: (data: { consent_type: string; consented: boolean; version?: string }) =>
      apiCall<any>('POST', '/accounts/consents/', {
        consent_type: data.consent_type,
        consented: data.consented,
        version: data.version ?? CONSENT_VERSION,
      }),

    withdrawConsent: (consentType: string) =>
      apiCall<any>('POST', `/accounts/consents/${encodeURIComponent(consentType)}/withdraw/`),

    // Downloadable JSON: the user's consent history + the ODPC audit-log
    // entries recorded about them. Returned inside the standard envelope.
    exportMyData: () =>
      apiCall<{
        exported_at: string
        consents: { count: number; results: any[] }
        audit_logs: { count: number; results: any[] }
      }>('GET', '/accounts/consents/export/'),

    // Right-to-erasure. Returns immediately when no regulatory/dispute hold
    // applies, otherwise the request is queued (`status` reflects which).
    requestDataErasure: (reason: string) =>
      apiCall<{ id: string; status: string; message?: string; hold_reason?: string | null; hold_until?: string | null }>(
        'POST',
        '/accounts/me/erasure-requests/',
        { reason: z.string().min(1).parse(reason) }
      ),

    reviewDataErasure: (requestId: string, data: { action: 'approve' | 'reject' | 'hold'; reason?: string }) =>
      apiCall<any>('POST', `/accounts/erasure-requests/${uuid(requestId)}/review/`, {
        action: data.action.toUpperCase(),
        reason: data.reason ?? '',
      }),
  },

  //  MEMBER PROFILE and DASHBOARD

  member: {
    getProfile: async () => {
      const [user, kyc] = await Promise.all([
        apiCall<any>('GET', '/accounts/me/'),
        apiCall<any>('GET', '/accounts/kyc/status/').catch(() => ({ status: 'not_started' })),
      ])
      return normalizeUser({ ...user, kyc_status: kyc.status })
    },


    updateProfile: async (data: Partial<User>) => {
      const user = await apiCall<any>('PATCH', '/accounts/me/', data)
      return normalizeUser(user)
    },

    getDashboard: async () => {
      const portfolio = validated(portfolioSchema, await apiCall('GET', '/dashboard/portfolio/'))
      // savings_total already includes share capital. total_active_loans is a count.
      const outstanding = portfolio.saccos.reduce((sum, row) => sum + Math.round(row.outstanding_loan_balance * 100), 0)
      return validated(DashboardSchema, {
        total_balance: portfolio.total_savings,
        total_savings: portfolio.total_savings,
        active_loans_balance: outstanding / 100,
        sacco_count: portfolio.total_saccos,
        memberships: await loadMemberships(portfolio.saccos),
        recent_transactions: portfolio.recent_transactions.map(normalizeTransaction),
      })
    },

    getMemberships: async () => {
      const portfolio = await apiCall<any>('GET', '/dashboard/portfolio/').catch(() => null)
      return loadMemberships(Array.isArray(portfolio?.saccos) ? portfolio.saccos : [])
    },

    getMembership: async (id: string) => {
      const membership = await apiCall<any>('GET', `/members/memberships/${uuid(id)}/`)
      const saccoId = membership.sacco?.id ?? (typeof membership.sacco === 'string' ? membership.sacco : null)
      const isApproved = String(membership.status ?? '').toUpperCase() === 'APPROVED'

      // /services/savings/breakdown/ and /services/loans/eligibility/ both
      // require an APPROVED membership — for a pending application they 400/404,
      // so skip them rather than swallow the errors and show misleading zeros.
      if (!saccoId || !isApproved) {
        return normalizeMembership(membership)
      }

      const [breakdown, eligibility] = await Promise.all([
        apiCall<any>('GET', '/services/savings/breakdown/', undefined, { params: { sacco_id: String(saccoId) } }).catch(() => null),
        apiCall<any>('GET', '/services/loans/eligibility/', undefined, { params: { sacco_id: String(saccoId) } }).catch(() => null),
      ])

      const bd = breakdown?.data ?? breakdown ?? {}

      return normalizeMembership({
        ...membership,
        savings_total: bd.total,
        bosa_balance: bd.bosa_total,
        fosa_balance: bd.fosa_total,
        share_capital: bd.share_capital_total,
        loan_limit: eligibility?.max_amount,
      })
    },


    // P16: starts a notice period (SACCO-configurable, default 60 days) —
    // no longer an instant exit. See getExitStatus for the tracker.
    requestExit: (id: string, reason?: string) =>
      apiCall<any>('POST', `/members/memberships/${uuid(id)}/leave/`, reason ? { reason } : undefined),

    getExitStatus: async (id: string) => {
      const r = await apiCall<any>('GET', `/members/memberships/${uuid(id)}/exit/`)
      return {
        id: String(r.id),
        status: String(r.status),
        reason: r.reason ?? null,
        notice_given_at: r.notice_given_at ?? null,
        earliest_exit_date: r.earliest_exit_date ?? null,
        loan_offset_amount: r.loan_offset_amount != null ? Number(r.loan_offset_amount) : null,
        net_refund_amount: r.net_refund_amount != null ? Number(r.net_refund_amount) : null,
        share_capital_amount: r.share_capital_amount != null ? Number(r.share_capital_amount) : null,
        share_transfer_buyer_name: r.share_transfer_buyer_name ?? null,
        share_transfer_buyer_consented_at: r.share_transfer_buyer_consented_at ?? null,
        share_transfer_declined_at: r.share_transfer_declined_at ?? null,
        completed_at: r.completed_at ?? null,
        blockers: (Array.isArray(r.blockers) ? r.blockers : []).map((b: any) => ({
          code: String(b.code),
          detail: String(b.detail ?? ''),
          loan_id: b.loan_id ?? null,
          guarantor_id: b.guarantor_id ?? null,
        })),
        refund_entries: (Array.isArray(r.refund_entries) ? r.refund_entries : []).map((e: any) => ({
          id: String(e.id),
          amount: Number(e.amount ?? 0),
          payout_method: String(e.payout_method),
          status: String(e.status),
          due_date: e.due_date ?? null,
          payout_reference: e.payout_reference ?? null,
          paid_at: e.paid_at ?? null,
          created_at: e.created_at,
        })),
      }
    },

    cancelExit: (id: string) => apiCall<any>('POST', `/members/memberships/${uuid(id)}/exit/cancel/`),

    requestShareTransfer: (id: string, buyerMembershipId: string) =>
      apiCall<any>('POST', `/members/memberships/${uuid(id)}/exit/share-transfer/`, {
        buyer_membership_id: buyerMembershipId,
      }),

    respondToShareTransfer: (exitRequestId: string, action: 'ACCEPT' | 'DECLINE') =>
      apiCall<any>('POST', `/members/exit-share-transfers/${uuid(exitRequestId)}/respond/`, { action }),

    getNominees: async (membershipId: string) => {
      const rows = await listRows(`/members/memberships/${uuid(membershipId)}/nominees/`)
      return (Array.isArray(rows) ? rows : []).map((n: any) => ({
        id: n.id != null ? String(n.id) : undefined,
        full_name: String(n.full_name ?? ''),
        id_number: String(n.id_number ?? ''),
        relationship: String(n.relationship ?? 'OTHER'),
        phone_number: String(n.phone_number ?? ''),
        percentage: Number(n.percentage ?? 0),
        is_minor: Boolean(n.is_minor),
        guardian_name: n.guardian_name ?? '',
        guardian_id_number: n.guardian_id_number ?? '',
        guardian_phone: n.guardian_phone ?? '',
      }))
    },

    // PUT always replaces the entire set — percentages must sum to
    // exactly 100.00, and every is_minor row needs all 3 guardian fields.
    setNominees: (
      membershipId: string,
      nominees: Array<{
        full_name: string
        id_number: string
        relationship: string
        phone_number: string
        percentage: number
        is_minor: boolean
        guardian_name?: string
        guardian_id_number?: string
        guardian_phone?: string
      }>
    ) => apiCall<any[]>('PUT', `/members/memberships/${uuid(membershipId)}/nominees/`, { nominees }),

    getTransactions: async (params?: {
      sacco?: string
      type?: string
      from?: string
      to?: string
    }) => {
      // Let Django apply inclusive Nairobi calendar dates before pagination.
      const aliases: Record<string, string> = {
        contribution: 'deposit,c2b_deposit', loan_repayment: 'repayment', loan_disbursement: 'disbursement',
      }
      const type = params?.type?.split(',').map(value => {
        const key = value.trim().toLowerCase()
        return aliases[key] ?? key
      }).join(',')
      const results = (await listRows('/payments/transactions/', { ...params, type })).map(normalizeTransaction)
      return { count: results.length, next: null, previous: null, results }
    },

    getTransaction: async (id: string) => {
      const t = await apiCall<any>('GET', `/payments/transactions/${uuid(id)}/`)
      if (t?.id !== id) throw new Error('Transaction ID mismatch.')
      return normalizeTransaction(t)
    },

    getSaccoFields: async (saccoId: string) =>
      apiCall<any>('GET', `/members/saccos/${saccoId}/fields/`),

    getStatement: async (params: { sacco_id: string; from_date: string; to_date: string }) =>
      savingsStatement(page => apiCall<any>('GET', '/ledger/statement/', undefined, { params: { ...params, page } })),

    downloadStatementPdf: async (params: { sacco_id: string; from_date: string; to_date: string }) => {
      const response = await axiosInstance.get('/ledger/statement/pdf/', {
        params,
        responseType: 'blob',
      })
      const disposition = String(response.headers?.['content-disposition'] ?? '')
      const filenameMatch = disposition.match(/filename="?([^";]+)"?/i)
      return {
        blob: response.data as Blob,
        filename: filenameMatch?.[1] ?? `statement_${params.from_date}_${params.to_date}.pdf`,
      }
    },

    getDividendPayouts: async (eligibleIds?: string[]) => {
      const payout = z.object({
        id: z.string().uuid(), sacco_id: z.string().uuid(), sacco_name: z.string(),
        financial_year: z.string(), period_end: z.string().date(), savings_type: z.string(),
        gross_amount: decimal, withholding_tax_amount: decimal.nullable(),
        arrears_offset_amount: decimal.nullable(), net_amount: decimal.nullable(),
        status: z.enum(['PAID', 'PENDING']), destination_label: z.string().nullable(),
      }).refine(row => (row.status === 'PAID') === (row.net_amount !== null))
      const load = async (sacco?: string) => {
        const rows = payout.array().parse(await listRows('/services/dividends/me/', {sacco}))
        if (sacco && rows.some(row => row.sacco_id !== sacco)) throw new Error('Dividend SACCO mismatch.')
        return rows
      }
      const rows = eligibleIds ? (await Promise.all([...new Set(eligibleIds)].map(id => load(uuid(id))))).flat() : await load()
      return rows.sort((a,b) => b.period_end.localeCompare(a.period_end))
    },

    getNotifications: async (): Promise<AppNotification[]> => {
      const items = await listRows('/notifications/')
      return items.map((n: any) =>
        NotificationSchema.parse({
          sent_automatically: n.sent_automatically === true,
          id: String(n.id),
          title: String(n.title ?? ''),
          message: String(n.message ?? ''),
          category: String(n.category ?? 'SYSTEM').toUpperCase(),
          is_read: Boolean(n.is_read),
          action_url: n.action_url ?? null,
          created_at: n.created_at ?? new Date().toISOString(),
        })
      )
    },

    markNotificationRead: (id: string) =>
      apiCall<void>('POST', `/notifications/${uuid(id)}/read/`),

    markAllNotificationsRead: () =>
      apiCall<void>('POST', '/notifications/read-all/'),

    registerDevice: (data: { token: string; platform: 'ios' | 'android' | 'web' | string }) =>
      apiCall<void>('POST', '/notifications/device/', {
        token: data.token,
        platform: String(data.platform).toUpperCase(),
      }),

    getEntries: async (params?: { sacco_id?: string; from_date?: string; to_date?: string; category?: string }) => {
      return listRows('/ledger/entries/', params)
    },

    getBalance: async (saccoId: string) => {
      const response = await apiCall<any>('GET', '/ledger/balance/', undefined, {
        params: { sacco_id: saccoId },
      })
      const balance = validated(z.object({
        sacco_id: z.string().uuid(), current_balance: decimal, as_of_date: z.string().nullable().optional(),
      }), response)
      if (balance.sacco_id !== saccoId) throw new Error('Balance SACCO mismatch.')
      return { ...balance, total_balance: balance.current_balance }
    },

    getState: async () => {
      const response = await apiCall<any>('GET', '/dashboard/state/')
      return response
    },

    getActivity: async (params?: { limit?: number }) => {
      const response = await apiCall<any>('GET', '/dashboard/activity/', undefined, { params })
      return unwrapResults(response)
    },

    // Approved-membership cards for the SACCO switcher. The backend already
    // computes per-SACCO savings, active-loan count and unread-notification
    // count, so use it rather than re-deriving from getMemberships + portfolio.
    getSaccoSwitcher: async () => {
      const rows = await listRows('/dashboard/saccos/')
      return (Array.isArray(rows) ? rows : []).map((row: any) => ({
        sacco_id: String(row.sacco_id ?? ''),
        sacco_name: String(row.sacco_name ?? 'SACCO'),
        sacco_slug: String(row.sacco_name ?? row.sacco_id ?? '')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, ''),
        sacco_logo_url: row.sacco_logo_url ?? null,
        member_number: String(row.member_number ?? ''),
        savings_total: Number(row.savings_total ?? 0),
        active_loans: Number(row.active_loans ?? 0),
        unread_notifications: Number(row.unread_notifications ?? 0),
      }))
    },

    // P09: static paybill-payment instructions per SACCO membership -
    // shortcode is null when that SACCO hasn't enabled paybill yet (still
    // shown, with instructions explaining that, never silently omitted).
    // No polling - informational only, refresh on pull-to-refresh.
    getHowToPay: async () => {
      const rows = await listRows('/dashboard/how-to-pay/')
      return (Array.isArray(rows) ? rows : []).map((row: any) => ({
        sacco_id: String(row.sacco_id ?? ''),
        sacco_name: String(row.sacco_name ?? 'SACCO'),
        shortcode: row.shortcode != null ? String(row.shortcode) : null,
        short_number: row.short_number != null ? Number(row.short_number) : null,
        aliases: Array.isArray(row.aliases)
          ? row.aliases.map((a: any) => ({
              alias: String(a.alias ?? ''),
              target_type: String(a.target_type ?? ''),
              label: String(a.label ?? ''),
            }))
          : [],
        instructions: String(row.instructions ?? ''),
      }))
    },
  },

  //  SACCO DISCOVERY

  saccos: {
    getPublicStats: () =>
      apiCall<{ total_saccos: number; total_members_on_app: number }>('GET', '/accounts/public-stats/'),

    list: (params?: { sector?: string; county?: string; search?: string; verified_only?: boolean }) =>
      listRows('/accounts/saccos/', { ordering: '-member_count', ...params }).then(items => items.map(normalizeSacco)),

    get: async (saccoId: string) => {
      const key = requiredString(saccoId)
      if (/^[0-9a-f-]{36}$/i.test(key)) {
        return normalizeSacco(await apiCall<any>('GET', `/accounts/saccos/${key}/`))
      }

      const row = await apiCall<any>('GET', `/accounts/saccos/by-slug/${encodeURIComponent(key)}/`)
      if (row?.slug !== key) throw new Error('SACCO link mismatch.')
      return normalizeSacco(row)
    },

    getConfig: async (slug: string) => {
      const sacco = await api.saccos.get(slug)
      const [fields, loanTypes, config] = await Promise.all([
        // Public (AllowAny) endpoint. Do NOT swallow errors: an empty list
        // looks like "this SACCO has no required custom fields", so the
        // member submits an application the backend then rejects.
        listRows(`/members/saccos/${sacco.id}/fields/`),
        // Loan products are not needed for a membership application, so a
        // failure here degrades to "no products" instead of blocking it.
        listRows('/services/loan-types/', { sacco: sacco.id }).catch(() => []),
        apiCall('GET', `/accounts/saccos/${uuid(sacco.id)}/public-config/`).then(value => z.object({
          sacco_id:z.literal(sacco.id), slug:z.literal(sacco.slug),
          joining:z.object({
            is_open:z.boolean(), minimum_age:z.number().int().nullable(),
            registration_fee:decimal.nullable(), minimum_monthly_contribution:decimal.nullable(),
            minimum_share_capital:decimal.nullable(), required_documents:z.array(z.unknown()),
          }),
          payments:z.object({paybill:z.string().nullable(), accepted_methods:z.array(z.string()), contribution_day:z.number().int().nullable()}),
          loans:z.object({disbursement_methods:z.array(z.string())}),
        }).parse(value)),
      ])
      const fieldItems = unwrapResults(fields)
      // Only approved members get actionable product IDs.
      const loanTypeItems = unwrapResults(loanTypes).filter((loanType) => typeof loanType?.id === 'string')

      return SaccoConfigSchema.parse({
        membership: {
          is_open: config.joining.is_open,
          min_age: config.joining.minimum_age,
          min_monthly_contribution_kes: config.joining.minimum_monthly_contribution,
          registration_fee_kes: config.joining.registration_fee,
          min_share_capital_kes: config.joining.minimum_share_capital,
          required_documents: config.joining.required_documents,
          additional_fields: fieldItems.map((field) => {
            // Backend SaccoFieldDefinition.FieldType is uppercase (TEXT, NUMBER,
            // DATE, SELECT, BOOLEAN, FILE) — normalize case and fall back to
            // 'text' for anything outside the schema's allowed set.
            const allowedTypes = ['text', 'number', 'select', 'date', 'boolean', 'file', 'phone', 'textarea']
            const rawType = String(field.field_type ?? '').toLowerCase()
            return {
              key: field.id,
              label: field.label,
              type: allowedTypes.includes(rawType) ? rawType : 'text',
              required: Boolean(field.is_required),
              options: field.options ?? undefined,
            }
          }),
        },
        loan_products: loanTypeItems.map((loanType) => ({
          key: loanType.id,
          label: loanType.name,
          description: loanType.description ?? undefined,
          interest_rate_pct: Number(loanType.interest_rate ?? 0),
          max_multiplier: Number(loanType.max_multiplier ?? 1),
          min_months: Number(loanType.min_term_months ?? 1),
          max_months: Number(loanType.max_term_months ?? 1),
          min_amount: loanType.min_amount != null ? Number(loanType.min_amount) : undefined,
          max_amount: loanType.max_amount != null ? Number(loanType.max_amount) : undefined,
          min_guarantors: Number(loanType.min_guarantors ?? 0),
          requires_guarantors: Boolean(loanType.requires_guarantors ?? false),
          processing_fee_pct: Number(loanType.processing_fee_pct ?? 0),
          disbursement_options: config.loans.disbursement_methods,
        })),
        payments: {
          mpesa_paybill: config.payments.paybill,
          accepted_methods: config.payments.accepted_methods,
        },
        contributions: {
          deduction_day: config.payments.contribution_day,
          grace_period_days: 0,
          allow_top_up: true,
        },
        display: {
          primary_color: sacco.color,
          show_bosa: true,
          show_fosa: true,
          show_share_capital: true,
          account_labels: {
            bosa: 'BOSA',
            fosa: 'FOSA',
            shares: 'Share capital',
          },
        },
      })
    },
  },

  //  MEMBERSHIP APPLICATIONS 

  applications: {
    submit: async (data: {
      branch_id?: string
      sacco_slug: string
      form_data: Record<string, unknown>
    }) => {
      const sacco = await api.saccos.get(data.sacco_slug)
      const customFieldsObj = (data.form_data?.customFields as Record<string, unknown>) ?? {}
      const customFields = Object.entries(customFieldsObj).map(([field_id, value]) => ({
        field_id,
        value: String(value ?? ''),
      }))
      
      let employmentStatus = String(data.form_data?.employmentType ?? 'Employed')
      if (employmentStatus === 'Employed — salaried') employmentStatus = 'Employed'
      
      const employerName = String(data.form_data?.employer ?? '')
      const rawIncome = String(data.form_data?.monthlyIncome ?? '0').replace(/[^0-9.]/g, '')
      const monthlyIncome = Number(rawIncome) || 0
      
      const membership = await apiCall<any>('POST', '/members/memberships/', {
        sacco: sacco.id,
        ...(data.branch_id ? {branch_id:uuid(data.branch_id)} : {}),
        custom_fields: customFields,
        employment_status: employmentStatus,
        employer_name: employerName,
        monthly_income: monthlyIncome,
      })
      return {
        id: membership.id,
        application_id: membership.application_id ?? null,
        sacco_slug: sacco.slug,
        sacco_name: sacco.name,
        status: 'submitted',
        ref: membership.member_number ?? membership.id,
        form_data: data.form_data,
        registration_fee_paid: false,
        registration_fee_txn_ref: null,
        submitted_at: membership.application_date ?? new Date().toISOString(),
        reviewed_at: null,
      } as MembershipApplication
    },

    list: async () =>
      (await api.member.getMemberships()).map((membership) => ({
        id: membership.id,
        // Membership records have no SaccoApplication reference — only a
        // just-submitted application (returned from submit() above) knows
        // its application_id.
        application_id: null,
        sacco_slug: membership.sacco_slug,
        sacco_name: membership.sacco_name,
        status:
          membership.status === 'active'
            ? 'approved'
            : membership.status === 'under_review'
              ? 'under_review'
              : membership.status === 'withdrawn' || membership.status === 'suspended'
                ? 'rejected'
                : 'submitted',
        ref: membership.member_number || membership.id,
        form_data: {},
        registration_fee_paid: false,
        registration_fee_txn_ref: null,
        submitted_at: membership.applied_at,
        reviewed_at: membership.joined_at,
      })),

    get: (id: string) =>
      api.applications.list().then((items) => items.find((item) => item.id === id) as MembershipApplication),

    // NOTE: there is no way to collect a membership registration fee through
    // this API. The STK-push endpoint only accepts purpose SAVING_DEPOSIT
    // (requires an existing saving_id, which does not exist pre-approval) or
    // LOAN_REPAYMENT — there is no REGISTRATION_FEE purpose. The registration
    // fee is settled with the SACCO directly.

    uploadDocument: async (applicationId: string, documentType: string, file: File | Blob | any, notes?: string) => {
      const formData = new FormData()
      formData.append('application_id', uuid(applicationId))
      formData.append('document_type', documentType)

      if (file && typeof file === 'object' && 'uri' in file) {
        formData.append('file', {
          uri: file.uri,
          name: file.name,
          type: file.type,
        } as any)
      } else {
        formData.append('file', file)
      }

      if (notes) {
        formData.append('notes', notes)
      }

      return apiCall<any>('POST', `/members/applications/${uuid(applicationId)}/documents/`, formData)
    },

    listDocuments: async (applicationId: string) =>
      listRows(`/members/applications/${uuid(applicationId)}/documents/`),

    deleteDocument: async (applicationId: string, documentId: string) =>
      apiCall<void>('DELETE', `/members/applications/${uuid(applicationId)}/documents/${uuid(documentId)}/`),
  },

  savings: {
    list: async (params?: { sacco?: string; status?: string }) => {
      const requestParams: Record<string, string> = {}
      if (params?.sacco) {
        requestParams.sacco = isUuid(params.sacco) ? params.sacco : (await api.saccos.get(params.sacco)).id
      }
      const items = unwrapResults(
        await listRows('/services/savings/', requestParams)
      ).map(saving => normalizeSaving(validated(savingRow, saving), requestParams.sacco))
      return params?.status ? items.filter((item) => item.status === params.status?.toLowerCase()) : items
    },

    getTypes: async (saccoId: string) => {
      const items = unwrapResults(
        await listRows('/services/savings-types/', { sacco_id: saccoId })
      )
      return items.map((item: any) => ({
        id: item.id,
        name: item.name,
        description: item.description,
        interest_rate_pct: Number(item.interest_rate ?? 0),
        min_balance: Number(item.min_balance ?? 0),
        withdrawal_terms: item.withdrawal_terms ?? '',
      }))
    },

    getBreakdown: async (saccoId: string) => {
      const response = await apiCall<any>('GET', '/services/savings/breakdown/', undefined, {
        params: { sacco_id: saccoId },
      })
      const data = response.data ?? response
      return {
        sacco_id: data.sacco_id ?? '',
        sacco_name: data.sacco_name ?? '',
        bosa_total: Number(data.bosa_total ?? 0),
        fosa_total: Number(data.fosa_total ?? 0),
        share_capital_total: Number(data.share_capital_total ?? 0),
        dividend_eligible_total: Number(data.dividend_eligible_total ?? 0),
        total: Number(data.total ?? 0),
      }
    },
  },

  // LOANS

  loans: {
    list: async (params?: { sacco?: string; status?: string }) => {
      const requestParams: Record<string, string> = {}
      let selectedSacco: Sacco | null = null
      if (params?.sacco) {
        if (isUuid(params.sacco)) {
          requestParams.sacco = params.sacco
        } else {
          selectedSacco = await api.saccos.get(params.sacco)
          requestParams.sacco = selectedSacco.id
        }
      }
      if (params?.status) requestParams.status = params.status.toUpperCase()

      const [items, memberships] = await Promise.all([
        collectPages<any>(page => apiCall('GET', '/services/loans/list/', undefined, { params: { ...requestParams, page } })),
        api.member.getMemberships().catch(() => []),
      ])

      return unwrapResults(items).map((row) => {
        const loan: any = validated(loanRow, row)
        const loanSaccoName = loan.membership?.sacco_name ?? loan.sacco_name ?? selectedSacco?.name ?? ''
        const matchedMembership = memberships.find(
          (membership) =>
            membership.sacco_name === loanSaccoName ||
            membership.sacco_id === selectedSacco?.id ||
            membership.sacco_slug === selectedSacco?.slug
        )
        return LoanApplicationSchema.parse({
          id: loan.id,
          ref: loan.reference ?? loan.id,
          sacco_name: loanSaccoName,
          sacco_slug: loan.sacco_slug ?? matchedMembership?.sacco_slug ?? selectedSacco?.slug ?? '',
          loan_product_key: loan.loan_type?.name ?? loan.loan_type ?? '',
          loan_product_label: loan.loan_type?.name ?? loan.loan_type ?? 'Loan',
          amount_requested: Number(loan.amount ?? 0),
          period_months: Number(loan.term_months ?? 0),
          interest_rate: Number(loan.interest_rate ?? 0),
          monthly_instalment: moneyValue(loan.monthly_instalment),
          total_repayable: moneyValue(loan.total_repayable),
          purpose: loan.application_notes ?? '',
          disbursement_method: 'mpesa',
          disbursement_account: '',
          status: normalizeLoanStatus(loan.status),
          submitted_at: loan.created_at ?? null,
          approved_at: loan.approved_at ?? null,
          disbursed_at: loan.disbursement_date ?? null,
          balance_remaining: moneyValue(loan.outstanding_balance) ?? undefined,
        })
      })
    },

    get: async (id: string) => {
      // LoanDetailView returns disbursement_date, application_notes and
      // rejection_reason — fields the list endpoint omits, so a member can see
      // why a loan was rejected. Falls back to the list if the detail 404s.
      let loan: any
      try {
        loan = validated(loanRow, await apiCall('GET', `/services/loans/${uuid(id)}/`))
      } catch (error) {
        if ((error as { status?: number }).status !== 404) throw error
        const match = (await api.loans.list()).find(row => row.id === id)
        if (!match) throw error
        return match
      }
      if (loan.id !== id) throw new Error('Loan ID mismatch.')
      const saccoName = loan.membership?.sacco_name ?? loan.sacco_name ?? ''
      return LoanApplicationSchema.parse({
        id: String(loan.id),
        ref: loan.reference ?? String(loan.id),
        sacco_name: saccoName,
        sacco_slug: String(saccoName)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, ''),
        loan_product_key: loan.loan_type?.name ?? loan.loan_type ?? '',
        loan_product_label: loan.loan_type?.name ?? loan.loan_type ?? 'Loan',
        amount_requested: Number(loan.amount ?? 0),
        period_months: Number(loan.term_months ?? 0),
        interest_rate: Number(loan.interest_rate ?? 0),
        monthly_instalment: moneyValue(loan.monthly_instalment),
        total_repayable: moneyValue(loan.total_repayable),
        purpose: loan.application_notes ?? '',
        status: normalizeLoanStatus(loan.status),
        submitted_at: loan.created_at ?? null,
        approved_at: loan.approved_at ?? null,
        disbursed_at: loan.disbursement_date ?? null,
        balance_remaining: moneyValue(loan.outstanding_balance) ?? undefined,
        rejection_reason: loan.rejection_reason ?? null,
      })
    },

    getSchedule: async (id: string) => {
      const rows = await collectPages<any>(page =>
        apiCall('GET', `/services/loans/${uuid(id)}/schedule/`, undefined, { params: { page } }))
      const items = rows.map(row => ({
        instalment_number: Number(row.instalment_number),
        due_date: String(row.due_date ?? ''),
        principal: moneyValue(row.principal),
        interest: moneyValue(row.interest),
        amount: moneyValue(row.amount) ?? NaN,
        paid_amount: moneyValue(row.paid_amount ?? 0) ?? NaN,
        balance_after: moneyValue(row.balance_after),
        status: String(row.status).toUpperCase(),
      }))
      return { items, ...scheduleSummary(items) }
    },

    getEligibility: async (saccoId: string) => {
      const response = await apiCall<any>('GET', '/services/loans/eligibility/', undefined, {
        params: { sacco_id: saccoId },
      })
      const code = response.reason ? String(response.reason) : null
      return {
        eligible: Boolean(response.eligible ?? false),
        max_amount: Number(response.max_amount ?? 0),
        total_savings: Number(response.total_savings ?? 0),
        existing_balance: Number(response.existing_balance ?? 0),
        months_active: Number(response.months_active ?? 0),
        guarantors_required: Number(response.guarantors_required ?? 0),
        reason_code: code,
        reason: code ? (LOAN_LIMIT_REASON_TEXT[code] ?? code) : null,
        // F-14: SAVINGS for SACCOs, INCOME for lenders that take no deposits.
        basis: (response.basis ?? 'SAVINGS') as 'SAVINGS' | 'INCOME',
        affordable_instalment: response.affordable_instalment != null ? Number(response.affordable_instalment) : null,
        income_source: response.income_source ?? null,
      }
    },

    apply: async (data: LoanApplicationInput, idempotencyKey?: string) => {
      const receipt = await apiCall<unknown>('POST', '/services/loans/apply/', {
        loan_type: uuid(data.loan_product_key),
        amount: data.amount_requested,
        term_months: data.period_months,
        application_notes: data.purpose,
      }, { idempotent: true, idempotencyKey })
      return { id: createdLoanId(receipt) }
    },

    repay: (
      id: string,
      amount: number,
      data: { sacco_id: string; phone_number: string; instalment_number: number },
      idempotencyKey?: string
    ) =>
      apiCall<any>('POST', '/payments/mpesa/stk-push/', {
        loan_id: uuid(id),
        sacco_id: uuid(data.sacco_id),
        amount,
        phone_number: data.phone_number,
        purpose: 'LOAN_REPAYMENT',
        instalment_number: data.instalment_number,
      }, {
        idempotent: true,
        idempotencyKey,
      }).then(normalizeStkPushResponse),

    compare: async (params: { amount: number; months: number }) => {
      const [items, memberships] = await Promise.all([
        listRows('/dashboard/loans/compare/', { amount: params.amount, term: params.months }),
        api.member.getMemberships().catch(() => []),
      ])
      return items.map((item) => {
        const membership = memberships.find(
          (candidate) => candidate.sacco_id === item.sacco_id || candidate.sacco_name === item.sacco_name
        )
        return {
          sacco_slug:
            membership?.sacco_slug ??
            String(item.sacco_name ?? item.sacco_id)
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/^-|-$/g, ''),
          sacco_name: item.sacco_name ?? membership?.sacco_name ?? 'SACCO',
          sacco_color: membership?.sacco_color ?? '#6D28D9',
          sacco_initials:
            membership?.sacco_initials ??
            String(item.sacco_name ?? 'SA')
              .split(/\s+/)
              .map((part: string) => part[0])
              .join('')
              .slice(0, 3)
              .toUpperCase(),
          loan_product_label: item.loan_product_label ?? item.loan_type_name ?? 'Loan',
          interest_rate_pct: Number(item.interest_rate_pct ?? item.interest_rate ?? 0),
          monthly_instalment: Number(item.monthly_instalment ?? item.monthly_payment ?? 0),
          total_repayable: Number(item.total_repayable ?? item.total_payable ?? 0),
          total_interest: Number(item.total_interest ?? 0),
          max_amount: Number(item.max_amount ?? 0),
          is_eligible: Boolean(item.is_eligible ?? true),
        } satisfies LoanComparisonItem
      })
    },

    // Exact match only (phone or member number), and returns at most one
    // result object — not a list, despite the plural name. 404s with no
    // match.
    searchGuarantors: (loanId: string, query: string) =>
      apiCall<{
        user: { id: string; email: string; full_name: string; phone_number: string }
        member_number: string
        savings_total: number
        available_capacity: number
        can_guarantee: boolean
      }>('GET', `/services/loans/${uuid(loanId)}/guarantors/search/`, undefined, {
        // Backend matches on phone first, then member number — send the raw
        // query as both so either identifier the member types resolves.
        params: { phone: query, member_number: query },
      }),

    requestGuarantor: (loanId: string, guarantorId: string, amount?: number) =>
      apiCall<void>('POST', `/services/loans/${uuid(loanId)}/guarantors/`, {
        guarantor_user_id: uuid(guarantorId),
        guarantee_amount: amount,
      }),

    submitExternalGuarantor: async (loanId: string, data: {
      full_name: string; phone_number: string; id_number: string; employment_status: string
      monthly_income: number | string; guarantee_amount: number | string; id_front?: KycUploadFile; id_back?: KycUploadFile
    }) => {
      const amount = z.string().regex(/^\d{1,8}(?:\.\d{1,2})?$/)
      const fields = z.object({
        full_name:z.string().trim().min(1).max(100),phone_number:z.string().trim().min(9).max(20),
        id_number:z.string().regex(/^\d{8}$/),employment_status:z.enum(['EMPLOYED','SELF_EMPLOYED','BUSINESS_OWNER','RETIRED','OTHER']),
        monthly_income:amount, guarantee_amount:amount.refine(value=>Number(value)>=100),
      }).parse({...data,monthly_income:String(data.monthly_income),guarantee_amount:String(data.guarantee_amount)})
      const form = new FormData()
      Object.entries(fields).forEach(([key,value])=>form.append(key,value))
      if(data.id_front) appendUpload(form,'id_front',data.id_front)
      if(data.id_back) appendUpload(form,'id_back',data.id_back)
      return apiCall<{id:string;loan:string;status:'PENDING_SMS'|'SMS_SENT'}>('POST', `/services/loans/${uuid(loanId)}/external-guarantors/`, form, {
        responseSchema:z.object({id:z.string().uuid(),loan:z.literal(loanId),status:z.enum(['PENDING_SMS','SMS_SENT'])}),
      })
    },

    getExternalGuarantors: (loanId: string) =>
      collectPages<any>(page => apiCall('GET', `/services/loans/${uuid(loanId)}/external-guarantors/`, undefined, { params: { page } })),

    // Borrower-only list with combined member and external coverage.
    guarantorCover: async (loanId:string) => z.object({
      loan_id:z.literal(uuid(loanId)),
      guarantors:z.array(z.object({id:z.string().uuid(),guarantor_name:z.string(),status:z.string(),guarantee_amount:decimal})),
      cover:z.object({is_complete:z.boolean(),reason:z.string().nullish(),guarantors_required:z.number().int(),
        guarantors_approved:z.number().int(),amount_guaranteed:decimal,loan_amount:decimal}),
    }).parse(await apiCall('GET', `/services/loans/${uuid(loanId)}/guarantors/`)),

    externalRequest: async (token:string) => z.discriminatedUnion('can_respond',[
      z.object({can_respond:z.literal(false), status:z.string()}),
      z.object({can_respond:z.literal(true), status:z.literal('SMS_SENT'),borrower_name:z.string(),
        sacco_name:z.string(),guarantee_amount:decimal,loan_amount:decimal,term_months:z.number().int(),expires_at:z.string()}),
    ]).parse(await apiCall('GET', `/guarantors/external/respond/${encodeURIComponent(requiredString(token))}/`)),

    respondToExternalGuarantorRequest: (responseToken: string, action: 'accept' | 'decline', notes?: string) =>
      apiCall<{ message: string }>('POST', `/guarantors/external/respond/${encodeURIComponent(requiredString(responseToken))}/`, {
        action: action === 'accept' ? 'ACCEPT' : 'DECLINE',
        notes: notes,
      }),

    // P15: approving now requires otp_code (sent via
    // requestGuarantorConsentOtp below) - consumed before the capacity
    // check. Declining needs no code at all.
    respondToGuarantorRequest: (
      loanId: string,
      guarantorId: string,
      action: 'approve' | 'decline',
      data?: { notes?: string; otp_code?: string }
    ) =>
      apiCall<void>('POST', `/services/loans/${uuid(loanId)}/guarantors/${uuid(guarantorId)}/respond/`, {
        action: action === 'approve' ? 'APPROVE' : 'DECLINE',
        ...(data?.notes ? { notes: data.notes } : {}),
        ...(data?.otp_code ? { otp_code: data.otp_code } : {}),
      }),

    // Sends an OTP to the guarantor's own registered phone - the first
    // step of approving a pledge. Caller must be the guarantor themself.
    requestGuarantorConsentOtp: (loanId: string, guarantorId: string) =>
      apiCall<{ detail: string }>('POST', `/services/loans/${uuid(loanId)}/guarantors/${uuid(guarantorId)}/consent/request-otp/`),

    // P15: borrower-initiated substitution of an existing APPROVED
    // guarantor on a disbursed/active/defaulted loan. new_guarantor_user_id
    // comes from searchGuarantors below, same as a fresh request — the new
    // guarantor then goes through the ordinary PENDING -> OTP-consent ->
    // APPROVE flow (they'll see it in their own guarantor statement) before
    // the old one is released.
    //
    // Use the pledge ID from guarantorCover.
    requestGuarantorSubstitution: (loanId: string, guarantorId: string, data: { new_guarantor_user_id: string; guarantee_amount: number }) =>
      apiCall<any>('POST', `/services/loans/${uuid(loanId)}/guarantors/${uuid(guarantorId)}/substitute/`, data),

    // P17: a guarantor re-consenting to a loan restructure that increases
    // their exposure. Mirrors requestGuarantorConsentOtp/
    // respondToGuarantorRequest exactly, but scoped to a restructure+
    // guarantor pair instead of the original request.
    //
    // Both IDs are returned by getPendingConsents.
    requestGuarantorReconsentOtp: (restructureId: string, guarantorId: string) =>
      apiCall<{ detail: string }>('POST', `/services/restructures/${uuid(restructureId)}/guarantor-reconsent/${uuid(guarantorId)}/request-otp/`),

    respondToGuarantorReconsent: (restructureId: string, guarantorId: string, action: 'approve' | 'decline', otpCode?: string) =>
      apiCall<any>('POST', `/services/restructures/${uuid(restructureId)}/guarantor-reconsent/${uuid(guarantorId)}/respond/`, {
        action: action === 'approve' ? 'APPROVE' : 'DECLINE',
        ...(otpCode ? { otp_code: otpCode } : {}),
      }),

    // Self-scoped: every pledge the caller has ever made, across every
    // SACCO they've guaranteed in, plus their own guarantee capacity.
    getPendingConsents: async () => {
      const request = z.object({
        id:z.string().uuid(), loan_id:z.string().uuid(), sacco_id:z.string().uuid(),
        borrower_name:z.string(), sacco_name:z.string(), guarantee_amount:decimal,
      })
      const terms = z.object({amount:decimal, interest_rate:decimal, term_months:z.number().int()})
      return z.object({
        total:z.number().int(),
        guarantee_requests:request.extend({
          loan_amount:decimal, interest_rate:decimal, term_months:z.number().int(),
          is_substitution:z.boolean(), expires_at:z.string().nullable(),
        }).array(),
        reconsent_requests:request.extend({
          restructure_id:z.string().uuid(), guarantor_id:z.string().uuid(), restructure_type:z.string(),
          before:terms, after:terms,
        }).array(),
      }).refine(r => r.total === r.guarantee_requests.length + r.reconsent_requests.length)
        .parse(await apiCall('GET','/services/guarantors/me/pending/'))
    },

    getGuarantorStatement: async () => {
      const r = await apiCall<any>('GET', '/services/guarantors/me/statement/')
      return {
        pledges: (Array.isArray(r.pledges) ? r.pledges : []).map((p: any) => ({
          id: String(p.id),
          loan_id: String(p.loan_id ?? ''),
          borrower_name: String(p.borrower_name ?? ''),
          sacco_name: String(p.sacco_name ?? ''),
          status: String(p.status ?? 'PENDING'),
          guarantee_amount: Number(p.guarantee_amount ?? 0),
          released_amount: Number(p.released_amount ?? 0),
          current_exposure: Number(p.current_exposure ?? 0),
          requested_at: p.requested_at ?? null,
          responded_at: p.responded_at ?? null,
        })),
        total_savings: Number(r.total_savings ?? 0),
        max_guarantee_capacity: Number(r.max_guarantee_capacity ?? 0),
        active_guarantees: Number(r.active_guarantees ?? 0),
        available_capacity: Number(r.available_capacity ?? 0),
      }
    },

    // P13: a prospective borrower's eligibility preview - no application
    // or record created, callable as often as needed. loan_type is the
    // product's real id (SaccoConfigSchema's loan_products[].key already
    // carries that, not a slug).
    whatIf: async (loanTypeId: string, termMonths?: number) => {
      const r = await apiCall<any>('POST', '/services/loans/what-if/', {
        loan_type: uuid(loanTypeId),
        ...(termMonths ? { term_months: termMonths } : {}),
      })
      return {
        loan_type_id: String(r.loan_type_id ?? loanTypeId),
        term_months: Number(r.term_months ?? termMonths ?? 0),
        max_amount: Number(r.max_amount ?? 0),
        instalment: Number(r.instalment ?? 0),
        reasons: Array.isArray(r.reasons) ? r.reasons.map(String) : [],
      }
    },

    // Plain-language appraisal for a real application - member-facing,
    // no rule internals (those are admin-only, via the sacco-admin app).
    // 404s until an appraisal record exists for this loan.
    getAppraisalSummary: async (loanId: string) => {
      const r = await apiCall<any>('GET', `/services/loans/${uuid(loanId)}/appraisal/summary/`)
      return {
        max_amount: Number(r.max_amount ?? 0),
        recommendation: String(r.recommendation ?? ''),
        reasons: Array.isArray(r.reasons) ? r.reasons.map(String) : [],
        appraised_at: r.appraised_at ?? null,
      }
    },

    // The frozen cost-of-credit disclosure - generated as a side effect
    // of approval, never lazily. 404s until that's happened, which the
    // caller should treat as "not ready yet", not "never will be".
    getLoanOffer: async (loanId: string) => {
      const r = await apiCall<any>('GET', `/services/loans/${uuid(loanId)}/offer/`)
      return {
        id: String(r.id ?? ''),
        principal: Number(r.principal ?? 0),
        term_months: Number(r.term_months ?? 0),
        interest_rate: Number(r.interest_rate ?? 0),
        total_interest: Number(r.total_interest ?? 0),
        processing_fee: Number(r.processing_fee ?? 0),
        insurance_fee: Number(r.insurance_fee ?? 0),
        total_cost_of_credit: Number(r.total_cost_of_credit ?? 0),
        effective_annual_rate: Number(r.effective_annual_rate ?? 0),
        generated_at: r.generated_at ?? null,
        accepted: Boolean(r.accepted),
      }
    },

    // One-time and non-reversible - a second call is a clean 409, not a
    // silent success. The caller should disable the accept action once
    // getLoanOffer().accepted comes back true, not rely on this to be
    // idempotent in the ordinary sense.
    acceptLoanOffer: (loanId: string) =>
      apiCall<{ id: string; accepted_at: string }>('POST', `/services/loans/${uuid(loanId)}/offer/accept/`),

    // These are unauthenticated GET endpoints keyed on a server-signed token
    // that the backend delivers by SMS / push as
    // `{FRONTEND_BASE_URL}/confirm-disbursement/?token=…`. The token embeds the
    // loan id and expires after 24h — there is no loan_id / POST form.
    // Backend is POST-only (link-prefetch bots must not trigger it) and reads
    // `token` (and `reason`) from the request body, not the query string.
    confirmDisbursement: (token: string) =>
      apiCall<{ status: string; message: string }>(
        'POST',
        '/services/loans/confirm-disbursement/',
        { token: requiredString(token) }
      ),

    disputeDisbursement: (token: string, reason?: string) =>
      apiCall<{ status: string; message: string }>(
        'POST',
        '/services/loans/dispute-disbursement/',
        { token: requiredString(token), ...(reason ? { reason } : {}) }
      ),
  },

  // ─── PAYMENTS ──────────────────────────────────────────────────────────────

  payments: {
    stkPush: (data: STKPushInput, idempotencyKey?: string) =>
      apiCall<any>('POST', '/payments/mpesa/stk-push/', parseInput(STKPushInputSchema, data), {
        idempotent: true,
        idempotencyKey,
      }).then(normalizeStkPushResponse),

    // STKStatusView returns {checkout_request_id, merchant_request_id, status,
    // result_code, result_description, callback_received} — no completed_at.
    // `status` is a Transaction.Status value; collapse the terminal ones so
    // pollers know when to stop.
    checkStatus: async (ref: string) => {
      const r = await apiCall<any>('GET', `/payments/mpesa/stk/${requiredString(ref)}/status/`)
      const raw = String(r.status ?? '').toUpperCase()
      const outcome = checkoutOutcome(ref, r)
      const is_success = outcome === 'completed'
      const is_final = is_success || outcome === 'failed'
      return {
        checkout_request_id: r.checkout_request_id ?? ref,
        merchant_request_id: (r.merchant_request_id ?? null) as string | null,
        status: raw.toLowerCase(),
        is_success,
        is_final,
        result_code: (r.result_code ?? null) as string | number | null,
        result_description: String(r.result_description ?? ''),
        callback_received: Boolean(r.callback_received),
      }
    },

    getMpesaDetails: (id: string) =>
      apiCall<any>('GET', `/payments/mpesa/${uuid(id)}/`),

    b2cDisburse: (data: { loan_id: string; amount: number; phone_number: string; remarks?: string }) =>
      apiCall<any>('POST', '/payments/mpesa/b2c/disburse/', {
        loan_id: uuid(data.loan_id),
        amount: data.amount,
        phone_number: data.phone_number,
        remarks: data.remarks ?? 'Loan disbursement',
      }, { idempotent: true }).then(normalizeStkPushResponse),

    // B2CStatusView returns {conversation_id, originator_conversation_id,
    // status, result_code, result_description, mpesa_receipt_number,
    // callback_received, loan_id, amount, created_at} — no completed_at.
    checkB2cStatus: async (conversationId: string) => {
      const r = await apiCall<any>('GET', `/payments/mpesa/b2c/${requiredString(conversationId)}/status/`)
      const raw = String(r.status ?? '').toUpperCase()
      const is_success = raw === 'COMPLETED'
      const is_final =
        is_success || ['FAILED', 'INITIATION_FAILED', 'AMOUNT_MISMATCH', 'REVERSED'].includes(raw)
      return {
        conversation_id: r.conversation_id ?? conversationId,
        status: raw.toLowerCase(),
        is_success,
        is_final,
        result_code: (r.result_code ?? null) as string | number | null,
        result_description: String(r.result_description ?? ''),
        mpesa_receipt_number: (r.mpesa_receipt_number ?? null) as string | null,
        callback_received: Boolean(r.callback_received),
        amount: Number(r.amount ?? 0),
      }
    },

    getB2cHistory: async (saccoId?: string) => {
      const params = saccoId ? { sacco_id: saccoId } : undefined
      const response = await apiCall<any>('GET', '/payments/mpesa/b2c/history/', undefined, { params })
      return Array.isArray(response) ? response : response.results ?? []
    },

    // Pre-confirmation fee breakdown: "you pay / platform fee / you receive".
    getFeePreview: async (data: { type: 'deposit' | 'repayment' | 'withdrawal'; amount: number; sacco_id?: string }) => {
      const r = await apiCall<any>('GET', '/payments/fee-preview/', undefined, {
        params: { type: data.type, amount: data.amount, ...(data.sacco_id ? { sacco_id: data.sacco_id } : {}) },
      })
      if (data.type === 'withdrawal') checkWithdrawalQuote(r, data.amount)
      return {
        safaricom_charge: Number(r.safaricom_charge ?? 0),
        gross_amount: Number(r.gross_amount ?? data.amount),
        net_amount: Number(r.net_amount ?? data.amount),
        platform_fee: Number(r.platform_fee ?? 0),
        fee_rate: Number(r.fee_rate ?? 0),
        summary: (r.summary ?? {}) as Record<string, string>,
      }
    },

    // Member-initiated M-Pesa B2C withdrawal from a savings account.
    // Returns a discriminated union rather than a raw payload, since the
    // same 2xx-ish range covers four genuinely different outcomes (see
    // payments/withdrawals.py request_savings_withdrawal): a real B2C
    // accept, queued-for-a-second-admin's-approval, Safaricom's accept
    // call itself timing out (genuinely unknown, never imply success or
    // failure), and a duplicate of an already-in-flight request replayed
    // by the idempotency key. 400/502 still throw as a normal ApiError -
    // this module's error shape is flat ({error, error_code}), so
    // err.code already carries e.g. WITHDRAWABLE_SAVINGS_NOT_ALLOWED,
    // B2C_CREDENTIALS_NOT_VERIFIED, B2C_COOLING_OFF_ACTIVE, etc.
    withdrawSavings: async (
      data: WithdrawalInput,
      idempotencyKey?: string
    ): Promise<WithdrawSavingsResult> => {
      const r = await apiCall<any>('POST', '/payments/mpesa/b2c/withdraw/', withdrawalBody({ ...data, sacco_id: uuid(data.sacco_id), saving_id: uuid(data.saving_id) }), { idempotent: true, idempotencyKey })

      if (r.duplicate) {
        return {
          kind: 'duplicate',
          transactionId: r.transaction_id ?? null,
          conversationId: r.conversation_id ?? null,
          message: String(r.message ?? 'This withdrawal is already being processed.'),
        }
      }
      if (r.approval_request_id) {
        return {
          kind: 'pending_approval',
          approvalRequestId: String(r.approval_request_id),
          transactionId: String(r.transaction_id ?? ''),
          detail: String(r.detail ?? 'Queued for a second admin’s approval.'),
        }
      }
      if (String(r.status).toUpperCase() !== 'INITIATED' || !r.transaction_id || !r.conversation_id ||
          moneyValue(r.requested_amount) !== data.amount || moneyValue(r.net_amount_sent) === null || moneyValue(r.platform_fee) === null) {
        return {
          kind: 'unknown',
          transactionId: String(r.transaction_id ?? ''),
          message: String(r.message ?? 'Status unconfirmed. Check your activity before trying again.'),
        }
      }
      return {
        kind: 'initiated',
        conversationId: String(r.conversation_id ?? ''),
        requestedAmount: Number(r.requested_amount ?? data.amount),
        netAmountSent: Number(r.net_amount_sent ?? 0),
        platformFee: Number(r.platform_fee ?? 0),
        transactionId: String(r.transaction_id ?? ''),
        message: String(r.message ?? 'Withdrawal initiated.'),
      }
    },

    // The dedicated status-poll endpoint for a withdrawal (or any other)
    // Transaction - deliberately bypasses normalizeTransaction's collapsed
    // pending/completed/failed/reversed vocabulary, which has no slot for
    // UNKNOWN and would silently treat it as still-pending.
    checkWithdrawalStatus: async (transactionId: string) => {
      const t = await apiCall<any>('GET', `/payments/transactions/${uuid(transactionId)}/`)
      const rawStatus = String(t.status ?? '').toUpperCase()
      return {
        status: rawStatus,
        is_completed: rawStatus === 'COMPLETED',
        is_failed: ['FAILED', 'REJECTED', 'INITIATION_FAILED', 'REVERSED'].includes(rawStatus),
        is_unknown: rawStatus === 'UNKNOWN',
        is_in_progress: ['REQUESTED', 'PENDING_APPROVAL', 'APPROVED', 'SUBMITTED'].includes(rawStatus),
        failure_reason: String(
          t.metadata?.withdrawal_reversal_reason ?? t.metadata?.rejection_reason ?? t.metadata?.failure_reason ?? ''
        ) || null,
        net_amount: moneyValue(t.net_amount ?? t.amount),
      }
    },

    // P11: move money between a member's own accounts (or, if the SACCO
    // allows it, to another member's FOSA) - FOSA is always the source.
    // Fully synchronous, no M-Pesa call and no pending state (unlike
    // withdrawSavings) - a 201 is immediate final success, any 4xx is
    // immediate final failure. No polling needed.
    internalTransfer: async (
      data: {
        source_saving_id: string
        destination_kind: 'LOAN_REPAYMENT' | 'BOSA' | 'SHARE_CAPITAL' | 'MEMBER'
        destination_id?: string
        destination_member_number?: string
        amount: number
      },
      idempotencyKey?: string
    ) => {
      const r = await apiCall<any>('POST', '/payments/transfers/internal/', {
        source_saving_id: uuid(data.source_saving_id),
        destination_kind: data.destination_kind,
        ...(data.destination_id ? { destination_id: uuid(data.destination_id) } : {}),
        ...(data.destination_member_number ? { destination_member_number: data.destination_member_number } : {}),
        amount: data.amount,
      }, { idempotent: true, idempotencyKey })
      return {
        status: String(r.status ?? 'completed'),
        transaction_id: String(r.transaction_id ?? ''),
        reference: String(r.reference ?? ''),
        amount: Number(r.amount ?? data.amount),
        source_balance: Number(r.source_balance ?? 0),
      }
    },
  },

  // ─── KYC ───────────────────────────────────────────────────────────────────

  kyc: {
    // Mirrors the Django KYCStatusSerializer. The backend sends `status`
    // (not `kyc_status`) and individual `id_front` / `id_back` / `passport`
    // file fields — there is no `documents` array.
    getStatus: async () => {
      const kyc = await apiCall<any>('GET', '/accounts/kyc/status/')
      const rawStatus = String(kyc.status ?? 'not_started').toLowerCase()
      return {
        id: kyc.id ? String(kyc.id) : null,
        // Normalised the same way as the user profile: `approved` -> `verified`.
        status: rawStatus === 'approved' ? 'verified' : rawStatus,
        status_display: String(kyc.status_display ?? ''),
        iprs_verified: Boolean(kyc.iprs_verified),
        iprs_attempted_at: (kyc.iprs_attempted_at ?? null) as string | null,
        iprs_error: String(kyc.iprs_error ?? ''),
        admin_review_reason: String(kyc.admin_review_reason ?? ''),
        manual_verification_reason: String(kyc.manual_verification_reason ?? ''),
        submitted_at: (kyc.submitted_at ?? null) as string | null,
        rejection_reason: String(kyc.rejection_reason ?? ''),
        id_front: (kyc.id_front ?? null) as string | null,
        id_back: (kyc.id_back ?? null) as string | null,
        passport: (kyc.passport ?? null) as string | null,
        // The backend exposes no member-facing signed URL to view these images
        // back, so surface only whether each side has been received.
        has_id_front: Boolean(kyc.id_front),
        has_id_back: Boolean(kyc.id_back),
        has_passport: Boolean(kyc.passport),
      }
    },

    // KYCSubmitIDView returns {outcome, iprs_verified, status, id_number, name,
    // iprs_reference, error} — not a {message} envelope. (The old
    // responseSchema:OTPResponseSchema made this throw on every call.)
    submitId: async (data: { id_number: string; date_of_birth: string }) => {
      const r = await apiCall<any>('POST', '/accounts/kyc/submit-id/', {
        id_number: z.string().min(1).parse(data.id_number),
        date_of_birth: z.string().min(1).parse(data.date_of_birth),
      })
      return {
        outcome: (r.outcome ?? null) as string | null,
        iprs_verified: Boolean(r.iprs_verified),
        status: String(r.status ?? '').toLowerCase(),
        id_number: (r.id_number ?? null) as string | null,
        name: (r.name ?? null) as string | null,
        iprs_reference: String(r.iprs_reference ?? ''),
        error: (r.error ?? null) as string | null,
      }
    },

    requestUploadUrl: (data: {
      doc_type: string
      file_name: string
      file_size: number
      content_type: string
    }) =>
      apiCall<{
        document_id: string
        upload_url: string
        expires_in: number
      }>('POST', '/accounts/kyc/upload/', data),

    uploadDocument: (data: { document_type: KycDocumentType; file: KycUploadFile }) => {
      const documentType = KycDocumentTypeSchema.parse(data.document_type)
      const form = new FormData()
      form.append('document_type', documentType)

      if ('uri' in data.file) {
        // Native or Web object fallback
        const fileObj = data.file
        if (fileObj.file) {
          // Web File/Blob
          form.append('file', fileObj.file, fileObj.name)
        } else {
          // Native object
          form.append('file', {
            uri: fileObj.uri,
            name: fileObj.name,
            type: fileObj.type,
          } as any)
        }
      } else {
        // Direct Blob/File
        form.append('file', data.file)
      }

      return apiCall<any>('POST', '/accounts/kyc/upload/', form).then((payload) => ({
        ...payload,
        id: payload.id ?? payload.document_id,
      }))
    },
  },

  // ─── SACCO ADMIN ───────────────────────────────────────────────────────────

  saccoAdmin: {
    adminSaccos: async () => {
      let result: { saccos: Array<{ id: string; name: string; is_admin: boolean; roles?: string[] }> }
      try {
        result = await apiCall<typeof result>(
          'GET', '/accounts/me/saccos/', undefined, {
            params: { admin: 'true' },
            responseSchema: z.object({ saccos: z.array(z.object({
              id: z.string().uuid(), name: z.string().min(1), is_admin: z.boolean(), roles: z.array(z.string()).optional(),
            })) }),
          })
      } catch (listError) {
        // Older servers have no SACCO list: fall back to the SACCO the
        // server already links to this admin, so an admin of one SACCO
        // never has to choose.
        const response = await api.auth.getCapabilities().catch(() => undefined)
        const active = response?.active_sacco
        if (active && !response.requires_active_sacco &&
            Array.isArray(response.admin_permissions) && response.admin_permissions.length) {
          return [{ id: uuid(active.id), name: active.name, is_admin: true }]
        }
        throw listError
      }
      return result.saccos.filter(row => row.is_admin)
    },
    verifyContext: async (candidate?: string) => {
      const saccoId = candidate ? uuid(candidate.trim()).toLowerCase() : undefined
      const response = await api.auth.getCapabilities(saccoId)
      const active = response.active_sacco
      if (!active || response.requires_active_sacco || (saccoId && active.id !== saccoId) ||
          !Array.isArray(response.admin_permissions) || !response.admin_permissions.length) {
        throw new Error('The selected SACCO could not be verified.')
      }
      return { sacco_id: uuid(active.id), sacco_name: active.name }
    },
    getDashboard: async () => normalizeAdminDashboard(await apiCall<any>('GET', '/management/stats/')),

    getDisbursementsDashboard: async () => {
      const response = await apiCall<any>('GET', '/management/dashboard/disbursements/')
      return {
        disbursed_today: validated(moneySummary, response.disbursed_today),
        approvedLoans: approvedLoans(response.pending_disbursement),
        pending_disbursement: validated(moneySummary, response.pending_disbursement),
        total_disbursements: validated(moneySummary, response.total_disbursements),
        recent_disbursements: Array.isArray(response.recent_disbursements)
          ? response.recent_disbursements.map((item: any) => ({
              member_name: item.member_name,
              member_number: item.member_number,
              loan_id: item.loan_id,
              amount: Number(item.amount ?? 0),
              disbursed_at: item.disbursed_at,
              phone_number: item.phone_number,
            }))
          : [],
      }
    },

    getContributionsDashboard: async () => {
      const response = await apiCall<any>('GET', '/management/dashboard/contributions/')
      return {
        received_today: validated(moneySummary, response.received_today),
        expected_this_month: validated(moneySummary, response.expected_this_month),
        received_so_far_this_month: validated(moneySummary, response.received_so_far_this_month),
        missed_overdue: validated(moneySummary, response.missed_overdue),
        contribution_rate_pct: validated(decimal, response.contribution_rate_pct),
        recent_contributions: Array.isArray(response.recent_contributions)
          ? response.recent_contributions.map((item: any) => ({
              branch: item.branch,
              member_name: item.member_name,
              member_number: item.member_number,
              amount: Number(item.amount ?? 0),
              date: item.date,
              savings_type: item.savings_type,
            }))
          : [],
      }
    },

    getSettings: async () => {
      const response = await apiCall<any>('GET', '/management/settings/')
      return response.data ?? response
    },

    updateSettings: async (data: any) => {
      return apiCall<any>('PATCH', '/management/settings/', data)
    },

    // P12a: per-SACCO reminder/collections-notice policy. cadence is a
    // list of {step, offset_days} restricted to 6 fixed step codes
    // (PRE_DUE_3, DUE, OVERDUE_1, OVERDUE_7, OVERDUE_30, PRE_LISTING) -
    // an admin can drop/reorder/re-offset them but never invent a new one.
    getReminderPolicy: async () => {
      const r = await apiCall<any>('GET', '/management/reminder-policy/')
      return {
        cadence: Array.isArray(r.cadence) ? r.cadence.map((s: any) => ({ step: String(s.step), offset_days: Number(s.offset_days) })) : [],
        quiet_hours_start: String(r.quiet_hours_start ?? '20:00'),
        quiet_hours_end: String(r.quiet_hours_end ?? '07:00'),
        stk_prompts_enabled: Boolean(r.stk_prompts_enabled),
        max_reminders_per_member_per_day: Number(r.max_reminders_per_member_per_day ?? 3),
        guarantor_alert_after_days: Number(r.guarantor_alert_after_days ?? 30),
        crb_listing_notice_days: Number(r.crb_listing_notice_days ?? 14),
        crb_listing_min_amount: Number(r.crb_listing_min_amount ?? 0),
        updated_at: r.updated_at ?? null,
      }
    },

    updateReminderPolicy: (data: {
      cadence?: Array<{ step: string; offset_days: number }>
      quiet_hours_start?: string
      quiet_hours_end?: string
      stk_prompts_enabled?: boolean
      max_reminders_per_member_per_day?: number
      guarantor_alert_after_days?: number
      crb_listing_notice_days?: number
      crb_listing_min_amount?: number
    }) => apiCall<any>('PATCH', '/management/reminder-policy/', data),

    // P12b: collections workbench. Available to SACCO_ADMIN and the new
    // COLLECTIONS_OFFICER role (super-admin grants that role; there's no
    // SACCO-admin self-service way to grant it yet).
    getCollectionsQueue: async (minDays = 1) => {
      const rows = await listRows('/services/collections/queue/', { min_days: minDays })
      return (Array.isArray(rows) ? rows : []).map((row: any) => ({
        loan_id: String(row.loan_id ?? ''),
        member_number: String(row.member_number ?? ''),
        borrower_name: String(row.borrower_name ?? ''),
        days_past_due: Number(row.days_past_due ?? 0),
        arrears_amount: Number(row.arrears_amount ?? 0),
        outstanding_balance: Number(row.outstanding_balance ?? 0),
        open_promise: row.open_promise
          ? { id: String(row.open_promise.id), promised_on: String(row.open_promise.promised_on), amount: Number(row.open_promise.amount) }
          : null,
        last_contact: row.last_contact
          ? { created_at: String(row.last_contact.created_at), channel: String(row.last_contact.channel), outcome: String(row.last_contact.outcome) }
          : null,
        contacts_count: Number(row.contacts_count ?? 0),
      }))
    },

    getPAR: async () => {
      const r = await apiCall<any>('GET', '/services/collections/par/')
      return {
        as_of: String(r.as_of ?? ''),
        total_outstanding: Number(r.total_outstanding ?? 0),
        shielded_exposure: Number(r.shielded_exposure ?? 0),
        bands: (Array.isArray(r.bands) ? r.bands : []).map((b: any) => ({
          band_days: Number(b.band_days ?? 0),
          at_risk_amount: Number(b.at_risk_amount ?? 0),
          at_risk_loans: Number(b.at_risk_loans ?? 0),
          ratio: Number(b.ratio ?? 0),
        })),
      }
    },

    getLoanContacts: async (loanId: string) => {
      const rows = await listRows(`/services/collections/loans/${uuid(loanId)}/contacts/`)
      return (Array.isArray(rows) ? rows : []).map((c: any) => ({
        id: String(c.id),
        channel: String(c.channel),
        outcome: String(c.outcome),
        notes: String(c.notes ?? ''),
        officer: c.officer != null ? String(c.officer) : null,
        created_at: String(c.created_at),
      }))
    },

    logLoanContact: (loanId: string, data: { channel: 'CALL' | 'SMS' | 'VISIT' | 'OTHER'; outcome: string; notes?: string }) =>
      apiCall<any>('POST', `/services/collections/loans/${uuid(loanId)}/contacts/`, data),

    getLoanPromises: async (loanId: string) => {
      const rows = await listRows(`/services/collections/loans/${uuid(loanId)}/promises/`)
      return (Array.isArray(rows) ? rows : []).map((p: any) => ({
        id: String(p.id),
        promised_on: String(p.promised_on),
        amount: Number(p.amount ?? 0),
        status: String(p.status),
        created_at: String(p.created_at),
        resolved_at: p.resolved_at ?? null,
        received_amount: p.received_amount != null ? Number(p.received_amount) : null,
      }))
    },

    createLoanPromise: (loanId: string, data: { promised_on: string; amount: number }) =>
      apiCall<any>('POST', `/services/collections/loans/${uuid(loanId)}/promises/`, data),

    cancelLoanPromise: (promiseId: string) =>
      apiCall<any>('POST', `/services/collections/promises/${uuid(promiseId)}/cancel/`),

    // Always maker-checker gated (GUARANTOR_RECOVERY is fail-closed,
    // never configurable to zero approvals) - requires at least one
    // logged contact attempt with a REACHED/NO_ANSWER/PROMISED/REFUSED
    // outcome already on file for this loan, or a 400.
    initiateGuarantorRecovery: (loanId: string, requestedAmount: number) =>
      apiCall<any>('POST', `/services/collections/loans/${uuid(loanId)}/guarantor-recovery/`, {
        requested_amount: requestedAmount,
      }),

    getMembers: async (params?: {
      status?: string
      search?: string
      kyc_status?: string
      page?: number
    }) => {
      const response = await apiCall<any>('GET', '/management/members/', undefined, {
        params,
      })
      const items = unwrapResults(response)
      return {
        count: Number(response.count ?? response.total_members ?? response.total ?? items.length),
        next: response.next ?? null,
        previous: response.previous ?? null,
        results: items.map(normalizeAdminMember),
      }
    },

    directoryMembers: async (params: { status?: string; search?: string }, visible?: AdminMember[]): Promise<AdminMember[]> => {
      const rows = visible ?? await collectPages<{ id: string }>(page =>
        apiCall('GET', '/management/members/', undefined, { params: { ...params, page } }))
      return withMemberDetails<{ id: string }, AdminMember>(rows, id => api.saccoAdmin.getMember(id))
    },

    getMember: async (id: string) => normalizeAdminMember(await apiCall<any>('GET', `/management/members/${uuid(id)}/`)),

    // Add one member by submitting a single-row CSV to the member-import
    // pipeline — /management/members/ is GET-only, there is no admin
    // create-member endpoint. Import columns: first_name, last_name, email
    // (required) + phone_number, employment_status, monthly_income (optional).
    addMemberViaImport: (data: {
      first_name: string
      last_name: string
      email: string
      phone_number?: string
      employment_status?: string
      monthly_income?: number
    }) => {
      const cell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
      const headers = ['first_name', 'last_name', 'email', 'phone_number', 'employment_status', 'monthly_income']
      const row = [
        data.first_name,
        data.last_name,
        data.email,
        data.phone_number ?? '',
        data.employment_status ?? '',
        data.monthly_income ?? '',
      ]
      const csv = `${headers.join(',')}\n${row.map(cell).join(',')}\n`
      const file =
        typeof File !== 'undefined'
          ? new File([csv], 'add-member.csv', { type: 'text/csv' })
          : (new Blob([csv], { type: 'text/csv' }) as unknown as File)
      return api.saccoAdmin.importMembers(file)
    },

    // Membership applications
    getApplications: async (params?: { status?: string }) => {
      const status = params?.status?.toUpperCase()
      const items = await listRows('/management/members/', {
        status: status === 'ACTIVE' ? 'APPROVED' : status,
      })
      return {
        count: items.length, next: null, previous: null,
        results: items.map((item: any) => {
          const member = normalizeAdminMember(item)
          const rawStatus = String(item.status ?? 'UNKNOWN').toUpperCase()
          const normalizedStatus = membershipStatus(rawStatus)
          return {
            id: member.id,
            // Backend now annotates this via a (user, sacco) subquery — see
            // AdminMemberListView.get_queryset(). Genuinely null (not a
            // fallback guess) when no matching SaccoApplication exists.
            application_id: item.application_id ? String(item.application_id) : null,
            user_id: member.user_id,
            full_name: `${member.first_name} ${member.last_name}`.trim(),
            email: member.email,
            phone_number: member.phone,
            national_id: member.national_id,
            employment_status: item.employment_status ?? '—',
            employer_name: item.employer_name ?? '—',
            monthly_income: Number(item.monthly_income ?? 0),
            monthly_contribution: member.monthly_contribution,
            status: rawStatus,
            normalized_status: normalizedStatus,
            submitted_at: member.joined_at || new Date().toISOString(),
            review_notes: item.review_notes ?? '',
          }
        }),
      }
    },

    // GET/PATCH /management/applications/{id}/review/ — keyed on the
    // SaccoApplication id from getApplications()'s application_id field.
    getApplicationReview: async (applicationId: string) => {
      const r = await apiCall<any>('GET', `/management/applications/${uuid(applicationId)}/review/`)
      return {
        id: String(r.id),
        user_id: String(r.user_id),
        sacco_id: String(r.sacco_id),
        application_type: String(r.application_type ?? ''),
        employment_status: (r.employment_status ?? null) as string | null,
        employer_name: (r.employer_name ?? null) as string | null,
        monthly_income: r.monthly_income !== null && r.monthly_income !== undefined ? Number(r.monthly_income) : null,
        registration_fee_paid: Boolean(r.registration_fee_paid),
        status: String(r.status ?? ''),
        review_notes: (r.review_notes ?? '') as string,
        submitted_at: (r.submitted_at ?? null) as string | null,
        reviewed_at: (r.reviewed_at ?? null) as string | null,
        // MembershipDocumentDetailSerializer rows — id-uploaded identity/
        // extra documents attached to this specific application.
        membership_documents: Array.isArray(r.membership_documents)
          ? r.membership_documents.map((d: any) => ({
              id: String(d.id),
              document_type: String(d.document_type ?? ''),
              file_url: (d.file_url ?? null) as string | null,
              file_name: (d.file_name ?? null) as string | null,
              is_verified: Boolean(d.is_verified),
              uploaded_at: (d.uploaded_at ?? null) as string | null,
            }))
          : [],
        // MemberFieldDataSerializer rows — this SACCO's own custom-field
        // answers for this applicant, resolved via the Membership row for
        // (user, sacco) since custom fields are answered against Membership,
        // not SaccoApplication.
        custom_field_answers: Array.isArray(r.custom_field_answers)
          ? r.custom_field_answers.map((a: any) => ({
              label: String(a.field?.label ?? ''),
              field_type: String(a.field?.field_type ?? ''),
              value: (a.value ?? null) as string | null,
            }))
          : [],
        // Raw KYCStatusSerializer output, or null if this user never
        // started KYC at all.
        kyc: r.kyc
          ? {
              status: String(r.kyc.status ?? ''),
              status_display: String(r.kyc.status_display ?? ''),
              iprs_verified: Boolean(r.kyc.iprs_verified),
              id_front: (r.kyc.id_front ?? null) as string | null,
              id_back: (r.kyc.id_back ?? null) as string | null,
              passport: (r.kyc.passport ?? null) as string | null,
              rejection_reason: (r.kyc.rejection_reason ?? '') as string,
            }
          : null,
      }
    },

    reviewApplication: (applicationId: string, data: { status: 'APPROVED' | 'REJECTED'; review_notes?: string }) =>
      apiCall<any>('PATCH', `/management/applications/${uuid(applicationId)}/review/`, {
        status: data.status,
        review_notes: data.review_notes ?? '',
      }),

    // Custom member-profile fields.
    // SaccoFieldDefinitionAdminListCreateView / ...DetailView (IsSaccoAdmin).
    // The SACCO is derived server-side from the admin's role, so no id is sent.
    getMemberFieldDefinitions: async () => {
      const items = await listRows('/members/admin/field-definitions/')
      return items.map((f: any) => ({
        id: String(f.id),
        label: f.label ?? '',
        field_type: String(f.field_type ?? 'TEXT') as
          | 'TEXT' | 'NUMBER' | 'DATE' | 'SELECT' | 'BOOLEAN' | 'FILE',
        is_required: Boolean(f.is_required),
        options: Array.isArray(f.options) ? (f.options as string[]) : null,
        display_order: Number(f.display_order ?? 0),
      }))
    },

    createMemberFieldDefinition: (data: {
      label: string
      field_type: 'TEXT' | 'NUMBER' | 'DATE' | 'SELECT' | 'BOOLEAN' | 'FILE'
      is_required?: boolean
      options?: string[] | null
      display_order?: number
    }) =>
      apiCall<any>('POST', '/members/admin/field-definitions/', {
        label: data.label,
        field_type: data.field_type,
        is_required: data.is_required ?? true,
        // The serializer only accepts a non-empty string list for SELECT.
        options: data.field_type === 'SELECT' ? (data.options ?? []) : null,
        display_order: data.display_order ?? 0,
      }),

    deleteMemberFieldDefinition: (id: string) =>
      apiCall<void>('DELETE', `/members/admin/field-definitions/${uuid(id)}/`),

    // Role management
    // UserRolesView is IsSaccoAdminOrSuperAdmin (read OK), paginated, and
    // RoleSerializer returns role_name (display label), user_email, sacco_name,
    // created_at — no machine `name` and no sacco id.
    getRoles: async (userId: string) => {
      const items = await listRows('/management/roles/', { user_id: userId })
      return items.map((r: any) => ({
        id: String(r.id),
        role_label: r.role_name ?? r.name ?? '—',
        user_email: r.user_email ?? r.user?.email ?? '',
        sacco_name: r.sacco_name ?? r.sacco?.name ?? null,
        created_at: r.created_at ?? null,
      }))
    },

    // NOTE: RoleAssignView / RoleRevokeView are IsSuperAdmin — a SACCO admin
    // gets 403. Role changes are done from the platform (super-admin) app.


    // Loan approval queue (admin view)
    getLoanApprovals: async (status?: string) => {
      const rows = await collectPages<any>(page =>
        apiCall('GET', '/management/loans/approvals/', undefined, { params: { page } }))
      const items = approvalRows(rows, status)
      return {
        count: items.length,
        results: items.map((item: any) => ({
          loan_id: item.loan_id,
          branch: item.branch,
          member_name: item.member_name,
          member_number: item.member_number,
          loan_type_name: item.loan_type_name,
          amount: Number(item.amount ?? 0),
          term_months: item.term_months,
          application_notes: item.application_notes,
          applied_at: item.applied_at,
          status: item.status,
          // /management/loans/approvals/ does not return the member's phone —
          // the disburse dialog collects it manually.
          phone_number: '',
          guarantors_summary: item.guarantors_summary ? {
            internal_approved: Number(item.guarantors_summary.internal_approved ?? 0),
            external_approved: Number(item.guarantors_summary.external_approved ?? 0),
            total_coverage: Number(item.guarantors_summary.total_coverage ?? 0),
          } : null,
          required_documents: item.required_documents,
          crb_status: item.crb_status ?? null,
          crb_score: item.crb_score != null ? Number(item.crb_score) : null,
          crb_checked_at: item.crb_checked_at ?? null,
          crb_listed_negative: Boolean(item.crb_listed_negative),
        })),
      }
    },

    getApprovedLoans: async () => {
      const { approvedLoans } = await api.saccoAdmin.getDisbursementsDashboard()
      return approvedLoans === null ? null : { results: approvedLoans }
    },

    reviewLoan: (id: string, data: { action: 'under_review' | 'approve' | 'reject' | 'disburse'; notes?: string; override_reason?: string; verification_code?: string }) => {
      const statusMap: Record<string, string> = {
        under_review: 'UNDER_REVIEW',
        approve: 'APPROVED',
        reject: 'REJECTED',
        disburse: 'DISBURSED',
      }
      return apiCall<unknown>('PATCH', `/management/loans/${uuid(id)}/status/`, {
        status: statusMap[data.action],
        notes: data.notes,
        override_reason: data.override_reason,
        ...(data.verification_code ? { verification_code: data.verification_code } : {}),
      }).then(response => reviewOutcome(response, uuid(id), statusMap[data.action]))
    },

    // CRBCheckView (IsSaccoAdmin). Runs a Metropol credit check and stores the
    // result; a cached result within 30 days is returned unless force_refresh.
    // A CRB check record MUST exist before a loan can be moved to APPROVED.
    runCRBCheck: (loanId: string, opts?: { force_refresh?: boolean; reason?: string }) =>
      apiCall<{
        id: string
        score: number | null
        band: string | null
        listed_negative: boolean
        provider: string | null
        reference: string | null
        checked_at: string
        cached: boolean
      }>('POST', `/services/loans/${uuid(loanId)}/crb-check/`, opts?.force_refresh ? { reason: z.string().trim().min(1).parse(opts.reason) } : undefined, {
        params: opts?.force_refresh ? { force_refresh: 'true' } : undefined,
      }),

    // LoanDisbursementAuditView (IsSaccoAdminOrSuperAdmin). Full M-Pesa B2C
    // audit trail for one loan.
    getLoanDisbursementAudit: async (loanId: string) => {
      const response = await apiCall<any>(
        'GET',
        `/services/loans/${uuid(loanId)}/disbursement-audit/`,
      )
      return {
        loan_id: String(response.loan_id ?? loanId),
        current_status: response.current_status ?? '',
        mpesa_conversation_id: response.mpesa_conversation_id ?? '',
        mpesa_transaction_id: response.mpesa_transaction_id ?? '',
        audit_log: Array.isArray(response.audit_log)
          ? (response.audit_log as any[]).map((e: any) => ({
              event: e.event ?? '',
              actor_role: e.actor_role ?? '',
              details: e.details ?? null,
              mpesa_ref: e.mpesa_ref ?? '',
              created_at: e.created_at ?? null,
            }))
          : [],
      }
    },

    // P17: loan restructuring/rescheduling/top-up/buy-off/penalty-waiver.
    // Always maker-checker gated (202) and step-up gated once the policy
    // requires >=1 approval — a 428 means resubmit with verification_code.
    getLoanRestructures: async (loanId: string) => {
      const rows = await listRows(`/services/loans/${uuid(loanId)}/restructure/`)
      return (Array.isArray(rows) ? rows : []).map((r: any) => ({
        id: String(r.id),
        restructure_type: String(r.restructure_type),
        reason: r.reason ?? '',
        before_amount: Number(r.before_amount ?? 0),
        before_interest_rate: Number(r.before_interest_rate ?? 0),
        before_term_months: Number(r.before_term_months ?? 0),
        before_outstanding_balance: Number(r.before_outstanding_balance ?? 0),
        after_amount: Number(r.after_amount ?? 0),
        after_interest_rate: Number(r.after_interest_rate ?? 0),
        after_term_months: Number(r.after_term_months ?? 0),
        waived_penalty_amount: Number(r.waived_penalty_amount ?? 0),
        pre_restructure_classification: r.pre_restructure_classification ?? null,
        cure_period_instalments_required: r.cure_period_instalments_required ?? null,
        status: String(r.status),
        applied_at: r.applied_at ?? null,
        created_at: r.created_at,
      }))
    },

    requestLoanRestructure: (
      loanId: string,
      data: {
        restructure_type: 'RESTRUCTURE' | 'RESCHEDULE' | 'TOP_UP' | 'BUY_OFF' | 'PENALTY_WAIVER'
        reason: string
        after_amount?: number
        after_interest_rate?: number
        after_term_months?: number
        verification_code?: string
      }
    ) => apiCall<{ approval_request_id?: string; status?: string; detail?: string }>(
      'POST',
      `/services/loans/${uuid(loanId)}/restructure/`,
      data,
    ),

    // P16: refund queue (voluntary-exit net refunds + deceased-claim
    // nominee payouts share this one admin screen).
    getRefundQueue: async (statusFilter?: string) => {
      const rows = await listRows('/services/refunds/', statusFilter ? { status: statusFilter } : undefined)
      return validated(z.array(z.object({
        id: z.string().uuid(), amount: decimal, payout_method: z.enum(['BANK', 'B2C']),
        status: z.enum(['PENDING_APPROVAL', 'APPROVED', 'LIQUIDITY_HOLD', 'PAYOUT_INITIATED', 'PAID', 'FAILED']),
        approval_status: z.string().nullish(), needs_resubmission: z.boolean().optional(),
        due_date: z.string().nullish(), sla_breached_at: z.string().nullish(),
        payout_reference: z.string().nullish(), paid_at: z.string().nullish(), created_at: z.string().optional(),
      })), rows)
    },

    resubmitRefund: (id: string, code?: string) => {
      const saccoId = uuid(getSaccoId() ?? '')
      return apiCall('POST', `/services/refunds/${uuid(id)}/resubmit/`,
        code === undefined ? {} : {verification_code: z.string().trim().min(1).parse(code)}, {
          saccoId,
          responseSchema: z.object({
            id: z.literal(id), status: z.literal('PENDING_APPROVAL'),
            approval_status: z.literal('PENDING'), needs_resubmission: z.literal(false),
          }),
        })
    },

    markRefundBankPayout: async (id: string, bankReference: string) => {
      const reference = bankReference.trim()
      if (!reference) throw new Error('Enter the bank reference.')
      const result = await apiCall('POST', `/services/refunds/${uuid(id)}/bank-payout/`, { bank_reference: reference })
      return validated(z.object({
        id: z.literal(id), payout_method: z.literal('BANK'), status: z.literal('PAID'), payout_reference: z.literal(reference),
      }), result)
    },

    // P16: deceased-member claims. membership_id must not already have a
    // claim (OneToOneField on the backend) - a second POST 400s.
    getDeceasedClaims: async () => {
      const rows = await listRows('/services/deceased-claims/')
      return validated(z.array(claimSchema), rows)
    },

    createDeceasedClaim: async (membershipId: string) =>
      validated(claimSchema.refine(row => row.membership === membershipId),
        await apiCall<any>('POST', '/services/deceased-claims/', { membership_id: uuid(membershipId) }),
      ),

    uploadClaimDocument: (claimId: string, documentType: string, file: File | Blob) => {
      const form = new FormData()
      form.append('document_type', documentType)
      form.append('file', file)
      return apiCall<any>('POST', `/services/deceased-claims/${uuid(claimId)}/documents/`, form)
    },

    verifyClaimDocument: (claimId: string, documentId: string, isVerified = true) =>
      apiCall<any>('PATCH', `/services/deceased-claims/${uuid(claimId)}/documents/${uuid(documentId)}/`, {
        is_verified: isVerified,
      }),

    settleDeceasedClaim: (
      claimId: string,
      data: {
        loan_clearance_method: 'NONE_OUTSTANDING' | 'WELFARE_FUND' | 'INSURER' | 'ESTATE_OFFSET'
        loan_clearance_reference?: string
        insurance_policy_id?: string
      }
    ) => apiCall<any>('POST', `/services/deceased-claims/${uuid(claimId)}/settle/`, data),

    // P14: employer payroll check-off. Admin-only — there is no
    // member-facing "see my own deductions" endpoint anywhere in this
    // feature (confirmed against the backend; a member cannot see their
    // check-off deductions through any API today).
    getCheckoffEmployers: async () => {
      const rows = await listRows('/checkoff/employers/')
      return unwrapResults(rows).map(normalizeCheckoffEmployer)
    },

    createCheckoffEmployer: async (data: {
      name: string
      code: string
      contact_name?: string
      contact_phone?: string
      contact_email?: string
      bank_name?: string
      bank_account_number?: string
      payday_day_of_month?: number
      remittance_deadline_days?: number
      export_column_mapping?: Record<string, string>
      import_column_mapping?: Record<string, string>
      auto_generate_schedule?: boolean
      active?: boolean
    }) => normalizeCheckoffEmployer(await apiCall<any>('POST', '/checkoff/employers/', data)),

    updateCheckoffEmployer: async (id: string, data: Record<string, unknown>) =>
      normalizeCheckoffEmployer(await apiCall<any>('PATCH', `/checkoff/employers/${uuid(id)}/`, data)),

    getMemberEmployments: async (employerId: string) => {
      const rows = await listRows(`/checkoff/employers/${uuid(employerId)}/member-employments/`)
      return unwrapResults(rows).map((e: any) => ({
        id: String(e.id),
        membership: e.membership != null ? String(e.membership) : null,
        employer: e.employer != null ? String(e.employer) : null,
        payroll_number: String(e.payroll_number ?? ''),
        active_from: e.active_from ?? null,
        active_to: e.active_to ?? null,
        status: String(e.status ?? 'ACTIVE'),
        created_at: e.created_at,
      }))
    },

    createMemberEmployment: (employerId: string, data: { membership: string; payroll_number: string; active_from: string }) =>
      apiCall<any>('POST', `/checkoff/employers/${uuid(employerId)}/member-employments/`, data),

    updateMemberEmployment: (employmentId: string, data: { status?: 'ACTIVE' | 'ENDED'; active_to?: string; payroll_number?: string }) =>
      apiCall<any>('PATCH', `/checkoff/member-employments/${uuid(employmentId)}/`, data),

    getCheckoffMandates: async (employmentId: string) => {
      const rows = await listRows(`/checkoff/member-employments/${uuid(employmentId)}/mandates/`)
      return unwrapResults(rows).map((m: any) => ({
        id: String(m.id),
        member_employment: m.member_employment != null ? String(m.member_employment) : null,
        item_type: String(m.item_type),
        savings_type: m.savings_type ?? null,
        amount: Number(m.amount ?? 0),
        effective_from: m.effective_from,
        effective_to: m.effective_to ?? null,
        active: Boolean(m.active),
      }))
    },

    createCheckoffMandate: (
      employmentId: string,
      data: { item_type: 'DEPOSIT' | 'SHARES' | 'WELFARE' | 'OTHER'; savings_type?: string; amount: number; effective_from: string; effective_to?: string }
    ) => apiCall<any>('POST', `/checkoff/member-employments/${uuid(employmentId)}/mandates/`, data),

    generateCheckoffSchedule: (employerId: string, period: string) =>
      apiCall<any>('POST', `/checkoff/employers/${uuid(employerId)}/schedules/generate/`, { period }),

    getEmployerSchedules: async (employerId: string) => {
      const rows = await listRows(`/checkoff/employers/${uuid(employerId)}/schedules/`)
      return unwrapResults(rows).map(normalizeCheckoffSchedule)
    },

    getCheckoffSchedule: async (scheduleId: string) =>
      normalizeCheckoffSchedule(await apiCall<any>('GET', `/checkoff/schedules/${uuid(scheduleId)}/`)),

    lockCheckoffSchedule: async (scheduleId: string) =>
      normalizeCheckoffSchedule(await apiCall<any>('POST', `/checkoff/schedules/${uuid(scheduleId)}/lock/`)),

    downloadCheckoffScheduleExport: async (scheduleId: string, fmt: 'csv' | 'xlsx' = 'csv') => {
      const response = await axiosInstance.get(`/checkoff/schedules/${uuid(scheduleId)}/export/`, {
        params: { file_format: fmt },
        responseType: 'blob',
      })
      const disposition = String(response.headers?.['content-disposition'] ?? '')
      const filenameMatch = disposition.match(/filename="?([^";]+)"?/i)
      return { blob: response.data as Blob, filename: filenameMatch?.[1] ?? `checkoff_schedule.${fmt}` }
    },

    importCheckoffRemittance: (employerId: string, file: File, opts?: { period?: string; bank_reference?: string }) => {
      const form = new FormData()
      form.append('file', file)
      if (opts?.period) form.append('period', opts.period)
      if (opts?.bank_reference) form.append('bank_reference', opts.bank_reference)
      return apiCall<{ job_id: string; task_id: string; status: string; rows: number }>(
        'POST',
        `/checkoff/employers/${uuid(employerId)}/remittances/`,
        form,
      )
    },

    listRemittances: async (employer:string) => z.array(z.object({
      id:z.string().uuid(), employer:z.literal(uuid(employer)), period:z.string(), file_name:z.string(),
      status:z.string(), total_rows:z.number().int(), error_count:z.number().int(),
    })).parse(await listRows('/checkoff/remittances/',{employer},uuid(getSaccoId() ?? ''))),

    getRemittanceImport: async (id: string) => {
      const r = await apiCall<any>('GET', `/checkoff/remittances/${uuid(id)}/`)
      return {
        id: String(r.id),
        employer: r.employer != null ? String(r.employer) : null,
        period: String(r.period ?? ''),
        file_name: r.file_name ?? '',
        bank_reference: r.bank_reference ?? '',
        amount_declared: r.amount_declared != null ? Number(r.amount_declared) : null,
        status: String(r.status),
        total_rows: Number(r.total_rows ?? 0),
        processed_rows: Number(r.processed_rows ?? 0),
        matched_rows: Number(r.matched_rows ?? 0),
        variance_rows: Number(r.variance_rows ?? 0),
        errors: Array.isArray(r.errors) ? r.errors : [],
        created_at: r.created_at,
      }
    },

    getRemittanceImportLines: async (id: string) => {
      const rows = await listRows(`/checkoff/remittances/${uuid(id)}/lines/`)
      return unwrapResults(rows).map((l: any) => ({
        id: String(l.id),
        raw_row: l.raw_row ?? {},
        matched_schedule_line: l.matched_schedule_line ?? null,
        match_method: String(l.match_method ?? 'NONE'),
        confidence_score: Number(l.confidence_score ?? 0),
        status: String(l.status),
        amount: Number(l.amount ?? 0),
        created_at: l.created_at,
      }))
    },

    getCheckoffVariances: async (params?: { reason_code?: string; status?: string }) => {
      const rows = await listRows('/checkoff/variances/', params)
      return unwrapResults(rows).map(normalizeCheckoffVariance)
    },

    getCheckoffVariance: async (id: string) =>
      normalizeCheckoffVariance(await apiCall<any>('GET', `/checkoff/variances/${uuid(id)}/`)),

    // May come back 200 (resolved immediately) or 202 (queued for
    // approval) depending on the variance's reason code — branch on
    // the response, don't assume either.
    resolveCheckoffVariance: (id: string, data: { notes?: string; manual_schedule_line_id?: string }) =>
      apiCall<any>('POST', `/checkoff/variances/${uuid(id)}/resolve/`, data),

    downloadCheckoffEvidencePack: async (employerId: string, opts?: { period?: string; file_format?: 'csv' | 'pdf' }) => {
      const response = await axiosInstance.get(`/checkoff/employers/${uuid(employerId)}/evidence-pack/`, {
        params: { period: opts?.period, file_format: opts?.file_format ?? 'csv' },
        responseType: 'blob',
      })
      const disposition = String(response.headers?.['content-disposition'] ?? '')
      const filenameMatch = disposition.match(/filename="?([^";]+)"?/i)
      return { blob: response.data as Blob, filename: filenameMatch?.[1] ?? `evidence_pack.${opts?.file_format ?? 'csv'}` }
    },

    getRemittanceTimelinessDashboard: async () => {
      const r = await apiCall<{ results: Array<{ employer_id: string; employer_name: string; on_time: number; late: number; total: number; on_time_rate: number | null }> }>(
        'GET',
        '/checkoff/dashboard/remittance-timeliness/',
      )
      return r.results ?? []
    },

    getArrearsAgeingDashboard: () =>
      apiCall<{
        as_of: string
        totals: Record<string, number>
        by_employer: Array<Record<string, unknown>>
      }>('GET', '/checkoff/dashboard/arrears-ageing/'),

    getContributions: async (_params?: { date?: string; member?: string }) => {
      const dashboard = await api.saccoAdmin.getContributionsDashboard()
      const results = (dashboard.recent_contributions || []).map((item: any, idx: number) => ({
        id: item.id || `contrib-${idx}`,
        date: item.date,
        amount: Number(item.amount ?? 0),
        member_name: item.member_name ?? '—',
        member_number: item.member_number ?? '—',
        savings_type: item.savings_type ?? 'Savings',
        status: 'completed',
      }))
      return {
        count: results.length,
        received_today: dashboard.received_today,
        expected_this_month: dashboard.expected_this_month,
        received_so_far_this_month: dashboard.received_so_far_this_month,
        missed_overdue: dashboard.missed_overdue,
        contribution_rate_pct: dashboard.contribution_rate_pct,
        results,
      }
    },

    getDisbursements: async () => {
      const history = await apiCall<any>('GET', '/payments/mpesa/b2c/history/')
      if (!Array.isArray(history)) throw new Error('Invalid disbursement history.')
      return { count: history.length, results: history.map(payoutRecord) }
    },

    getB2CStatus: async (conversationId: string) =>
      payoutRecord(await apiCall('GET', `/payments/mpesa/b2c/${encodeURIComponent(conversationId)}/status/`)),

    getReports: async (params: { type: 'loans' | 'contributions' | 'members'; from_date?: string; to_date?: string }) => {
      const scope = getSaccoId()
      if (!scope) throw new Error('Select a SACCO before running a report.')
      const {from_date:from,to_date:to,type} = params
      if (from && to && from > to) throw new Error('Start date must be on or before end date.')
      const count=z.number().int().nonnegative()
      const money=z.string().regex(/^-?\d+(?:\.\d+)?$/)
      const month=z.string().date()
      const schemas = {
        loans:z.object({total_applications:count,total_amount_requested:money,approved_count:count,active_count:count,
          rejected_count:count,defaulted_count:count,status_breakdown:z.array(z.object({status:z.string(),count,total_amount:money}))})
          .refine(r=>r.status_breakdown.reduce((n,row)=>n+row.count,0)===r.total_applications),
        members:z.object({total_members:count,new_members_in_period:count,approved_in_period:count,pending_in_period:count,
          growth_by_month:z.array(z.object({month,new_members:count}))})
          .refine(r=>r.growth_by_month.reduce((n,row)=>n+row.new_members,0)===r.new_members_in_period),
        contributions:z.object({transaction_count:count,total_amount:money,
          by_month:z.array(z.object({month,transaction_count:count,total_amount:money}))})
          .refine(r=>r.by_month.reduce((n,row)=>n+row.transaction_count,0)===r.transaction_count),
      }
      const report=validated(z.object({
        success:z.literal(true),sacco_id:z.literal(scope),type:z.literal(type),
        from_date:z.string().date(),to_date:z.string().date(),data:schemas[type],
      }),await apiCall('GET','/management/reports/',undefined,{params,preserveEnvelope:true}))
      if (scope!==getSaccoId() || (from && report.from_date!==from) || (to && report.to_date!==to) || report.from_date>report.to_date)
        throw new Error('Report scope or dates changed. Run the report again.')
      return report
    },

    // SaccoReportView only returns JSON (it ignores `format` and never streams a
    // file), so build the CSV client-side from that JSON.
    downloadReport: async (params: { type: 'loans' | 'contributions' | 'members'; from_date?: string; to_date?: string }) => {
      const report = await api.saccoAdmin.getReports(params)
      const body = report.data
      const cell = (v: unknown) => {
        const s = String(v ?? '')
        return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
      }
      const rows: unknown[][] = [
        ['Report',report.type],
        ['SACCO',report.sacco_id],
        ['From', report?.from_date ?? params.from_date ?? ''],
        ['To', report?.to_date ?? params.to_date ?? ''],
        [],
      ]
      for (const [k, v] of Object.entries(body)) {
        if (v == null || typeof v === 'object') continue
        rows.push([k, v])
      }
      const arrKey = ['status_breakdown', 'by_month', 'growth_by_month'].find(
        (k) => Array.isArray((body as any)[k]) && (body as any)[k].length
      )
      if (arrKey) {
        const arr = (body as any)[arrKey] as Record<string, unknown>[]
        const cols = Object.keys(arr[0])
        rows.push([], cols)
        for (const item of arr) rows.push(cols.map((c) => item[c]))
      }
      const csv = rows.map((r) => r.map(cell).join(',')).join('\r\n')
      const stamp = report.from_date+'_'+report.to_date
      return {
        blob: new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }),
        filename: `sacco_${params.type}_report${stamp ? `_${stamp}` : ''}.csv`,
      }
    },

    // KYC management
    // Self-service payment setup. A SACCO admin only ever sees their own
    // SACCO's submissions; secrets (passkey, consumer secret) are write-only —
    // the backend never returns them, so neither does this.
    getPaymentConfigSubmissions: async () => {
      const response = await listRows('/accounts/payment-config/submissions/')
      return unwrapResults(response).map(normalizePaymentConfigSubmission)
    },

    submitPaymentConfig: async (data: {
      shortcode_type: 'PAYBILL' | 'TILL_NUMBER'
      shortcode: string
      stk_passkey: string
      environment: 'SANDBOX' | 'LIVE'
      daraja_consumer_key?: string
      daraja_consumer_secret?: string
    }) =>
      normalizePaymentConfigSubmission(
        await apiCall<any>('POST', '/accounts/payment-config/submissions/', {
          shortcode_type: data.shortcode_type,
          shortcode: data.shortcode,
          stk_passkey: data.stk_passkey,
          environment: data.environment,
          // Both or neither: the backend rejects a lone key or secret.
          ...(data.daraja_consumer_key && data.daraja_consumer_secret
            ? {
                daraja_consumer_key: data.daraja_consumer_key,
                daraja_consumer_secret: data.daraja_consumer_secret,
              }
            : {}),
        }),
      ),

    getKycQueue: async (params?: { status?: string }) => {
      const rows = await listRows('/management/kyc/queue/', params)
      if (getSaccoId() && rows.some(row => row.sacco_id !== getSaccoId()))
        throw new Error('KYC records cannot be verified for the selected SACCO. Contact the platform administrator.')
      return rows
    },

    reviewKyc: async (id: string, data: {
      status: 'APPROVED' | 'REJECTED'
      rejection_reason?: string
      manual_verification_reason?: string
    }) => {
      const result = await apiCall<any>('PATCH', `/management/kyc/${uuid(id)}/review/`, data)
      if (result?.id !== id || result.status !== data.status)
        throw new Error('KYC decision could not be confirmed. Refresh before trying again.')
    },

    // Member import
    importMembers: (file: File) => {
      const form = new FormData()
      form.append('file', file)
      return apiCall<{ job_id: string }>('POST', '/management/import/', form)
    },

    getImportJobStatus: async (jobId: string) => {
      const response = await apiCall<any>('GET', `/management/import/${uuid(jobId)}/`)
      return {
        job_id: response.id,
        status: response.status,
        progress_pct: Number(response.progress_pct ?? 0),
        total_rows: Number(response.total_rows ?? 0),
        processed_rows: Number(response.processed_rows ?? 0),
        success_rows: Number(response.success_rows ?? 0),
        error_rows: Number(response.error_rows ?? 0),
        errors: response.errors ?? [],
        errors_summary: response.errors_summary ?? { count: 0, items: [] },
        started_at: response.started_at,
        completed_at: response.completed_at,
        created_at: response.created_at,
      }
    },

    // External guarantors
    getExternalGuarantors: async (params?: { status?: string }) => {
      // ExternalGuarantorDetailSerializer exposes the model fields: full_name /
      // phone_number / id_number / guarantee_amount / monthly_income / status /
      // guarantor_response + requested_by_name (the loan applicant) + sacco_name
      // + id_front_url / id_back_url. `loan` / `requested_by` are bare UUIDs.
      const items = validated(z.array(z.object({
        id:z.string().uuid(),loan:z.string().uuid(),full_name:z.string(),status:z.string(),
        monthly_income:decimal,guarantee_amount:decimal,created_at:z.string(),
      }).passthrough()),await listRows('/management/external-guarantors/', params))
      const LABELS: Record<string, string> = {
        PENDING_SMS: 'Sending SMS',
        SMS_SENT: 'Awaiting guarantor',
        ACCEPTED: 'Awaiting admin review',
        DECLINED: 'Declined by guarantor',
        EXPIRED: 'Expired',
        UNDER_ADMIN_REVIEW: 'Under admin review',
        APPROVED_BY_ADMIN: 'Approved',
        REJECTED_BY_ADMIN: 'Rejected',
      }
      return {
        count: items.length, next: null, previous: null,
        results: items.map((item: any) => {
          const status = String(item.status ?? 'PENDING_SMS')
          return {
            id: String(item.id),
            loan_id: String(item.loan ?? item.loan_id ?? ''),
            member_name: item.requested_by_name ?? item.member_name ?? '—',
            guarantor_name: item.full_name ?? item.guarantor_name ?? '—',
            guarantor_phone: item.phone_number ?? item.guarantor_phone ?? '—',
            guarantor_national_id: item.id_number ?? item.guarantor_national_id ?? '—',
            amount: Number(item.guarantee_amount ?? item.amount ?? 0),
            monthly_income: Number(item.monthly_income ?? 0),
            employment_status: item.employment_status ?? '',
            guarantor_response: item.guarantor_response ?? null,
            status,
            status_label: LABELS[status] ?? status,
            can_approve: status === 'ACCEPTED',
            can_reject: ['PENDING_SMS','SMS_SENT','ACCEPTED','UNDER_ADMIN_REVIEW'].includes(status),
            is_final:
              status === 'APPROVED_BY_ADMIN' ||
              status === 'REJECTED_BY_ADMIN' ||
              status === 'DECLINED' || status === 'EXPIRED',
            admin_notes: item.admin_notes ?? '',
            sacco_name: item.sacco_name ?? '',
            id_front_url: item.id_front_url ?? null,
            id_back_url: item.id_back_url ?? null,
            reviewed_at: item.reviewed_at ?? null,
            created_at: item.created_at ?? new Date().toISOString(),
          }
        }),
      }
    },

    reviewExternalGuarantor: (id: string, data: { action: 'approve' | 'reject'; notes?: string }) =>
      apiCall('PATCH', `/management/external-guarantors/${uuid(id)}/review/`, {
        action: data.action === 'approve' ? 'APPROVE' : 'REJECT',
        admin_notes: z.string().trim().max(500).optional().parse(data.notes),
      },{responseSchema:z.object({id:z.literal(id),status:z.literal(data.action==='approve'?'APPROVED_BY_ADMIN':'REJECTED_BY_ADMIN')})}),

    // NOTE: there is no backend for "internal guarantor holds" — no list
    // endpoint, no hold/lien model, no release action. Internal guarantee
    // capacity is recomputed automatically (services.engines.guarantor_logic)
    // and frees up when the loan or guarantor status changes.

    // Audit logs (IsSuperAdmin, paginated). Passed through with the real
    // SystemAuditLogSerializer field names — created_at, user_email,
    // ip_address, old_values / new_values.
    exportAuditLogs: async (filters: {action?:string;resource_type?:string;user?:string}) => {
      const rows = await collectPages<{id:string;created_at:string;user_email:string|null;action:string;resource_type:string;resource_id:string|null;ip_address:string|null}>(
        page=>api.saccoAdmin.getAuditLogs({...filters,page}))
      if(!rows.length || new Set(rows.map(r=>r.id)).size!==rows.length || rows.some(r=>!r.created_at || !r.action || !r.id || r.id==='undefined'))
        throw new Error('Audit entries changed or are incomplete. Refresh before exporting.')
      const cell=(v:unknown)=>{
        const text=String(v ?? '')
        return '"'+(/^\s*[=+@-]/.test(text)?"'":'')+text.replace(/"/g,'""')+'"'
      }
      const data=[['ID','Timestamp','Email','Action','Resource type','Resource ID','IP address'],
        ...rows.map(r=>[r.id,r.created_at,r.user_email,r.action,r.resource_type,r.resource_id,r.ip_address])]
      return new Blob(['\uFEFF'+data.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})
    },

    getAuditLogs: async (params?: { action?: string; resource_type?: string; user?: string; page?: number }) => {
      const response = await apiCall<any>('GET', '/management/audit-logs/', undefined, { params })
      const items = Array.isArray(response) ? response : response?.results
      if (!Array.isArray(items)) throw new Error('Invalid audit log page.')
      return {
        current_page: response.current_page,
        total_pages: response.total_pages,
        count: Number(response.count ?? items.length),
        next: response.next ?? null,
        previous: response.previous ?? null,
        results: items.map((item: any) => ({
          id: String(item.id),
          created_at: item.created_at ?? null,
          user_email:
            item.user_email ??
            (typeof item.user === 'object' ? item.user?.email : null) ??
            null,
          action: item.action ?? '',
          resource_type: item.resource_type ?? '',
          resource_id: item.resource_id ?? null,
          ip_address: item.ip_address ?? null,
          user_agent: item.user_agent ?? null,
          old_values: item.old_values ?? null,
          new_values: item.new_values ?? null,
        })),
      }
    },

    // Billing/Invoices. InvoiceListSerializer: billing_month / total_amount /
    // paid_at / sent_at (no `period` / `amount` / `paid_date`, and no SACCO name
    // on any invoice endpoint). InvoiceListView accepts ?status=, ?billing_month=
    // and — for a super admin — ?sacco_id=.
    getInvoices: async (params?: { status?: string; billing_month?: string; sacco_id?: string }) => {
      const items = (await listRows('/billing/invoices/', params)).map(normalizeInvoice)
      const scope = params?.sacco_id || getSaccoId()
      if (scope && items.some(item => item.sacco_id !== scope)) throw new Error('Invoice SACCO mismatch.')
      return {
        count: items.length,
        next: null,
        previous: null,
        results: items,
      }
    },

    getInvoice: async (id: string) => {
      const data = validated(invoiceSchema.extend({
        id:z.literal(uuid(id)),line_items:z.array(invoiceLine),by_type:invoiceTotals,
      }), await apiCall('GET', `/billing/invoices/${id}/`))
      if (getSaccoId() && data.sacco_id !== getSaccoId()) throw new Error('Invoice SACCO mismatch.')
      const {line_items,by_type}=data
      // Line items carry fees before VAT; VAT added on top is not a line.
      checkFeeTotals(by_type,data.line_items_count,data.prices_include_vat?data.total_amount:data.total_amount-data.vat_amount)
      const remaining=new Map(Object.entries(by_type).map(([type,row])=>[type,{
        count:row.count,fee:Math.round(row.total_fee*100),gross:Math.round(row.total_gross_amount*100),
      }]))
      for(const line of line_items){
        const row=remaining.get(line.transaction_type)
        const expected=oneTimeLine[data.invoice_type]
        if(!row || (expected ? line.transaction_type!==expected : Object.values(oneTimeLine).includes(line.transaction_type)))
          throw new Error('Unexpected invoice line type.')
        row.count--
        row.fee-=Math.round(line.platform_fee*100)
        row.gross-=Math.round(line.gross_amount*100)
      }
      if([...remaining.values()].some(row=>row.count||row.fee||row.gross))
        throw new Error('Invoice lines do not match the breakdown.')
      return {...normalizeInvoice(data),line_items,by_type}
    },

    getCurrentMonthBilling: async () => {
      const preview = validated(invoicePreview,await apiCall('GET','/billing/transactions/current-month/'))
      checkFeeTotals(preview.by_type,preview.transactions_count,preview.projected_invoice_total)
      return preview
    },

    resendInvoice: (id: string) =>
      apiCall<{ detail?: string; message?: string }>('POST', `/billing/invoices/${uuid(id)}/resend/`),

    updateBillingExemption,

    downloadInvoice: async (id: string, format: 'pdf' = 'pdf') => {
      const response = await axiosInstance.get(`/billing/invoices/${uuid(id)}/download/`, {
        responseType: 'blob',
      }).catch((error) => {
        // PDFs are rendered in the background after an invoice is created.
        if (error?.response?.status === 404)
          throw new Error('This invoice PDF is not ready yet. Please try again shortly.')
        throw error
      })
      if(!(response.data instanceof Blob)||await response.data.slice(0,5).text()!=='%PDF-')
        throw new Error('Invoice PDF unavailable.')
      const disposition = String(response.headers?.['content-disposition'] ?? '')
      const filenameMatch = disposition.match(/filename="?([^";]+)"?/i)
      return {
        blob: response.data as Blob,
        filename: filenameMatch?.[1] ?? `invoice_${id}.${format}`,
      }
    },

    // Liquidity & NPL Analytics
    //
    // Backend gap this fixes: both endpoints wrap their payload in
    // {success, data: {...}}, and the frontend was reading field names
    // (`status`, `liquid_assets`, `watch_count`, ...) that don't exist
    // anywhere in the real response (services/views.py's
    // LiquidityStatusView/NPLDashboardView actually return `current.
    // {available_reserves, pending_disbursements, utilisation_pct,
    // at_risk}` and `par_classification.{PERFORMING,WATCH,SUBSTANDARD,
    // DOUBTFUL,LOSS}.{loan_count, outstanding_balance,
    // provision_required}`) - every read was silently undefined despite
    // a real 200 response. Normalized here so callers get real numbers.
    getLiquidityStatus: async () => {
      const response = await apiCall<any>('GET', '/management/liquidity/')
      const data = response.data ?? response
      checkReportScope(data)
      const current = validated(z.object({
        available_reserves: decimal, pending_disbursements: decimal,
        utilisation_pct: decimal, at_risk: z.boolean(),
      }), data.current)
      return {
        sacco_id: data.sacco_id,
        sacco_name: data.sacco_name,
        ...current,
        recent_alerts: (data.recent_alerts ?? []).map((a: any) => ({
          id: a.id,
          available_reserves: Number(a.available_reserves ?? 0),
          pending_disbursements: Number(a.pending_disbursements ?? 0),
          utilisation_pct: Number(a.utilisation_pct ?? 0),
          resolved: Boolean(a.resolved),
          resolved_at: a.resolved_at ?? null,
          created_at: a.created_at,
        })),
      }
    },

    getNPLDashboard: async () => {
      const response = await apiCall<any>('GET', '/management/npl/')
      const data = response.data ?? response
      checkReportScope(data)
      const band = (label: string) => validated(z.object({
        loan_count: z.number().int(), outstanding_balance: decimal, provision_required: decimal,
      }), data.par_classification?.[label])
      return {
        sacco_id: data.sacco_id,
        sacco_name: data.sacco_name,
        npl_outstanding_balance: validated(decimal, data.npl_outstanding_balance),
        active_outstanding_balance: validated(decimal, data.active_outstanding_balance),
        npl_ratio_pct: validated(decimal, data.npl_ratio) * 100,
        unresolved_counts: validated(z.object({
          '30': z.number().int(), '60': z.number().int(), '90': z.number().int(),
        }), data.unresolved_counts),
        performing: band('PERFORMING'),
        watch: band('WATCH'),
        substandard: band('SUBSTANDARD'),
        doubtful: band('DOUBTFUL'),
        loss: band('LOSS'),
      }
    },

    // Dividends Management
    getDividendDeclarations: async () => {
      const items = await listRows('/management/dividends/declarations/')
      return items.map((item: any) => ({
        id: item.id,
        // financial_year is a CharField on the backend (e.g. "2024/2025").
        financial_year: String(item.financial_year ?? ''),
        savings_type_name: item.savings_type_name ?? '',
        rate_pct: Number(item.declared_rate ?? item.rate_pct ?? 0),
        total_dividend_pool: Number(item.total_dividend_amount ?? item.total_dividend_pool ?? 0),
        status: item.status ?? 'DRAFT',
        period_start: item.period_start ?? null,
        period_end: item.period_end ?? null,
        created_at: item.created_at ?? new Date().toISOString(),
        approved_at: item.approved_at ?? null,
        disbursed_at: item.disbursed_at ?? null,
        agm_approved_at: item.agm_approved_at ?? null,
        agm_resolution_reference: item.agm_resolution_reference ?? '',
      }))
    },

    // DividendDeclarationSerializer writable fields: savings_type (a SavingsType
    // UUID belonging to this SACCO), financial_year (string), declared_rate,
    // period_start, period_end (YYYY-MM-DD). SACCO is derived server-side.
    createDividendDeclaration: (data: {
      savings_type: string
      financial_year: string
      declared_rate: number
      period_start: string
      period_end: string
    }) => apiCall<any>('POST', '/management/dividends/declarations/', data),

    getSavingsTypes: async (saccoId: string) => {
      const items = unwrapResults(
        await listRows('/services/savings-types/', { sacco_id: saccoId })
      )
      return items.map((item: any) => ({
        id: String(item.id),
        name: String(item.name ?? ''),
        description: item.description ?? '',
        interest_rate: Number(item.interest_rate ?? 0),
        minimum_contribution: Number(item.minimum_contribution ?? 0),
        is_active: item.is_active !== false,
        allows_multiple_accounts: !!item.allows_multiple_accounts,
      }))
    },

    // SavingsTypeViewSet write ops (IsSaccoAdmin). `sacco` is read-only —
    // the backend scopes it from the caller's SACCO_ADMIN role.
    createSavingsType: (data: {
      name: string
      description?: string
      interest_rate: number
      minimum_contribution: number
      is_active?: boolean
      allows_multiple_accounts?: boolean
    }) => apiCall<any>('POST', '/services/savings-types/', data),

    updateSavingsType: (
      id: string,
      data: Partial<{
        name: string
        description: string
        interest_rate: number
        minimum_contribution: number
        is_active: boolean
        allows_multiple_accounts: boolean
      }>,
    ) => apiCall<any>('PATCH', `/services/savings-types/${uuid(id)}/`, data),

    deleteSavingsType: (id: string) =>
      apiCall<void>('DELETE', `/services/savings-types/${uuid(id)}/`),

    // LoanTypeViewSet: an authenticated admin of this SACCO gets the full
    // serializer (real id included) here — see the caller-tier check in
    // LoanTypeViewSet.get_serializer_class(). `sacco` is read-only, same as
    // savings types — the backend scopes it from the caller's role.
    getLoanTypes: async (saccoId: string) => {
      const items = unwrapResults(
        await listRows('/services/loan-types/', { sacco: saccoId })
      )
      return items.map((item: any) => ({
        id: String(item.id),
        name: String(item.name ?? ''),
        description: item.description ?? '',
        interest_rate: Number(item.interest_rate ?? 0),
        max_term_months: Number(item.max_term_months ?? 0),
        min_amount: Number(item.min_amount ?? 0),
        max_amount: Number(item.max_amount ?? 0),
        requires_guarantors: !!item.requires_guarantors,
        min_guarantors: Number(item.min_guarantors ?? 0),
        is_active: item.is_active !== false,
        // F-29: salary advances paid into FOSA.
        salary_advance: !!item.salary_advance,
        pays_into_fosa: !!item.pays_into_fosa,
      }))
    },

    createLoanType: (data: {
      name: string
      description?: string
      interest_rate: number
      max_term_months: number
      min_amount: number
      max_amount: number
      requires_guarantors?: boolean
      min_guarantors?: number
      is_active?: boolean
      salary_advance?: boolean
      pays_into_fosa?: boolean
    }) => apiCall<any>('POST', '/services/loan-types/', data),

    updateLoanType: (
      id: string,
      data: Partial<{
        name: string
        description: string
        interest_rate: number
        max_term_months: number
        min_amount: number
        max_amount: number
        requires_guarantors: boolean
        min_guarantors: number
        is_active: boolean
        salary_advance: boolean
        pays_into_fosa: boolean
      }>,
    ) => apiCall<any>('PATCH', `/services/loan-types/${uuid(id)}/`, data),

    deleteLoanType: (id: string) =>
      apiCall<void>('DELETE', `/services/loan-types/${uuid(id)}/`),

    // The only path anywhere that creates a Saving row — there is no
    // auto-open-on-approval or member self-service flow. Without this, a
    // newly-approved member has no savings account to deposit into at all.
    openSavingsAccount: async (data: { membership_id: string; savings_type_id: string; opening_balance?: number }) => {
      const r = await apiCall<any>('POST', '/services/savings/admin/', {
        membership_id: uuid(data.membership_id),
        savings_type_id: uuid(data.savings_type_id),
        ...(data.opening_balance !== undefined ? { opening_balance: data.opening_balance } : {}),
      })
      return {
        id: String(r.id),
        savings_type_name: String(r.savings_type?.name ?? ''),
        amount: Number(r.amount ?? 0),
        status: String(r.status ?? ''),
      }
    },

    updateSavingsStatus: (id: string, data: { status: string; reason?: string }) =>
      apiCall<any>('POST', `/services/savings/${uuid(id)}/status/`, {
        status: data.status,
        reason: data.reason ?? '',
      }),

    updateSavingsDividendEligibility: (id: string, data: { eligible: boolean; reason?: string }) =>
      apiCall<any>('POST', `/services/savings/${uuid(id)}/dividend-eligibility/`, {
        eligible: data.eligible,
        reason: data.reason ?? '',
      }),

    reverseSavingTransaction: (id: string, data: { reason: string; reference?: string }) =>
      apiCall<any>('POST', `/services/savings/${uuid(id)}/reversal/`, {
        reason: data.reason,
        reference: data.reference ?? '',
      }),

    getDividendDeclaration: (id: string) =>
      apiCall<any>('GET', `/management/dividends/declarations/${uuid(id)}/`),

    calculateDividend: (id: string) =>
      apiCall<any>('POST', `/management/dividends/declarations/${uuid(id)}/calculate/`),

    approveDividend: (id: string) =>
      apiCall<any>('POST', `/management/dividends/declarations/${uuid(id)}/approve/`),

    disburseDividend: (id: string) =>
      apiCall<any>('POST', `/management/dividends/declarations/${uuid(id)}/disburse/`),

    getDividendPayouts: async () => {
      // DividendPayoutSerializer: member_name / member_email /
      // declaration_financial_year / average_balance / dividend_amount /
      // status / created_at. No gross / WHT / share-capital / member_number.
      const items = await listRows('/management/dividends/payouts/')
      return items.map((item: any) => ({
        id: String(item.id),
        member_name: item.member_name ?? '—',
        member_email: item.member_email ?? '',
        financial_year: String(item.declaration_financial_year ?? item.financial_year ?? ''),
        average_balance: Number(item.average_balance ?? 0),
        dividend_amount: Number(item.dividend_amount ?? 0),
        status: String(item.status ?? 'PENDING'),
        created_at: item.created_at ?? new Date().toISOString(),
      }))
    },

    // Free-text fallback for a SACCO not using the governance module — see
    // DividendAGMApprovalView. A certified governance DIVIDEND_RATE
    // resolution sets the same fields automatically instead.
    recordDividendAgmApproval: (declarationId: string, agmResolutionReference: string) =>
      apiCall<any>('POST', `/services/dividends/declarations/${uuid(declarationId)}/agm-approval/`, {
        agm_resolution_reference: z.string().trim().min(1).parse(agmResolutionReference),
      }),

    // Progress for a declaration's chunked disbursement run. 'NOT_STARTED'
    // when disbursement hasn't been queued yet.
    getDividendBatchStatus: (declarationId: string) =>
      apiCall<any>('GET', `/services/dividends/declarations/${uuid(declarationId)}/batch-status/`),

    exportDividendKraWithholdingCsv: async (declarationId: string) => {
      const response = await axiosInstance.get(
        `/services/dividends/declarations/${uuid(declarationId)}/kra-export/`,
        { responseType: 'blob' }
      )
      return response.data as Blob
    },

    // Read-only what-if projection — never creates a declaration or writes
    // to the ledger. calculation_method: AVERAGE_MONTH_END | DAY_WEIGHTED |
    // MINIMUM_BALANCE (dividend) or WEIGHTED_MONTHLY | CLOSING_BALANCE
    // (interest-on-deposits).
    simulateDividend: (data: {
      savings_type: string
      period_start: string
      period_end: string
      declared_rate: number
      calculation_method: string
    }) => apiCall<any>('POST', '/services/dividends/simulate/', data, {
      responseSchema: z.object({
        savings_type_id: z.literal(data.savings_type), method: z.literal(data.calculation_method),
        period_start: z.literal(data.period_start), period_end: z.literal(data.period_end),
        declared_rate: decimal.refine(value => value === data.declared_rate),
        eligible_member_count: z.number().int().nonnegative(), gross_payout: decimal,
        withholding_tax: decimal, withholding_tax_configured: z.boolean(), net_payout: decimal,
        pro_forma_ratios: z.array(z.object({ name: z.string() }).passthrough()),
      }).passthrough(),
    }),

    exportDividendSimulationPdf: async (data: {
      savings_type: string
      period_start: string
      period_end: string
      declared_rate: number
      calculation_method: string
    }) => {
      const response = await axiosInstance.post('/services/dividends/simulate/pdf/', data, { responseType: 'blob' })
      return response.data as Blob
    },

    // Bulk SMS Campaigns
    getSMSCampaigns: async () => {
      const items = await listRows('/management/sms/campaigns/')
      const audienceLabel = (f: any): string => {
        if (!f || typeof f !== 'object') return 'All approved members'
        if (f.savings_type) return `${f.savings_type} savers`
        if (f.member_number) return `Member ${f.member_number}`
        if (f.status) return `${String(f.status).toLowerCase()} members`
        return 'All approved members'
      }
      return items.map((item: any) => ({
        id: String(item.id),
        message: String(item.message ?? ''),
        audience_label: audienceLabel(item.audience_filter),
        total_recipients: Number(item.total_recipients ?? 0),
        sent_count: Number(item.sent_count ?? 0),
        failed_count: Number(item.failed_count ?? 0),
        status: String(item.status ?? 'DRAFT'),
        created_at: item.created_at ?? new Date().toISOString(),
      }))
    },

    // Backend reads only `message` + `audience_filter` ({ status | savings_type
    // | member_number }). title / recipient_type / channels are not supported.
    // Only members with active MARKETING consent are eligible recipients.
    createSMSCampaign: (data: {
      message: string
      audience_filter?: { status?: string; savings_type?: string; member_number?: string }
    }) =>
      apiCall<any>('POST', '/management/sms/campaigns/', {
        message: data.message,
        audience_filter: data.audience_filter ?? { status: 'APPROVED' },
      }),

    getSMSCampaign: (id: string) =>
      apiCall<any>('GET', `/management/sms/campaigns/${uuid(id)}/`),

    sendSMSCampaign: (id: string) =>
      apiCall<any>('POST', `/management/sms/campaigns/${uuid(id)}/send/`),

    // NOTE: there is no multi-channel broadcast, delivery-log, or gateway-
    // settings API for a SACCO admin. `/notifications/` returns only the
    // caller's own notifications and `/management/notifications/settings/`
    // does not exist. Member-facing messaging is bulk SMS only — see
    // createSMSCampaign / getSMSCampaigns above (the Bulk SMS page).

    // SASRA Returns. Backend params: type (par|financial_position|membership),
    // as_of_date (par / financial_position), period_start + period_end
    // (membership). Returns the raw report JSON — shape varies by type.
    getSASRAReturns: (params: {
      type: 'par' | 'financial_position' | 'membership'
      as_of_date?: string
      period_start?: string
      period_end?: string
    }) => apiCall<any>('GET', '/management/reports/sasra/', undefined, { params }),

    downloadSASRAReturn: async (params: {
      type: 'par' | 'financial_position' | 'membership'
      as_of_date?: string
      period_start?: string
      period_end?: string
    }) => {
      const response = await axiosInstance.get('/management/reports/sasra/', {
        params: { ...params, format: 'xlsx' },
        responseType: 'blob',
      })
      const disposition = String(response.headers?.['content-disposition'] ?? '')
      const filenameMatch = disposition.match(/filename="?([^";]+)"?/i)
      return {
        blob: response.data as Blob,
        filename: filenameMatch?.[1] ?? `sasra_${params.type}.xlsx`,
      }
    },

    // General Ledger
    getLedgerEntries: async (params: { sacco_id: string; from_date?: string; to_date?: string; category?: string; page?: number }) => {
      const response = await apiCall<any>('GET', '/ledger/entries/', undefined, { params })
      const items = unwrapResults(response)
      return {
        count: Number(response.count ?? items.length),
        next: response.next ?? null,
        previous: response.previous ?? null,
        results: items.map((item: any) => ({
          id: item.id,
          entry_type: String(item.entry_type || 'CREDIT').toUpperCase(),
          category: item.category,
          amount: Number(item.amount ?? 0),
          reference: item.reference,
          description: item.description,
          balance_after: Number(item.balance_after ?? 0),
          membership_id: item.membership,
          transaction_id: item.transaction,
          created_at: item.created_at ?? new Date().toISOString(),
        })),
      }
    },

    getLedgerBalance: async (saccoId: string) =>
      apiCall<{ sacco_id: string; sacco_name: string; current_balance: number; as_of_date: string | null }>(
        'GET',
        '/ledger/balance/',
        undefined,
        { params: { sacco_id: saccoId } }
      ),

    getLedgerStatement: async (params: { sacco_id: string; from_date: string; to_date: string; page?: number }) =>
      apiCall<any>('GET', '/ledger/statement/', undefined, { params }),

    downloadLedgerStatementPDF: async (params: { sacco_id: string; from_date: string; to_date: string }) => {
      const response = await axiosInstance.get('/ledger/statement/pdf/', {
        params,
        responseType: 'blob',
      })
      const disposition = String(response.headers?.['content-disposition'] ?? '')
      const filenameMatch = disposition.match(/filename="?([^";]+)"?/i)
      return {
        blob: response.data as Blob,
        filename: filenameMatch?.[1] ?? `ledger_statement_${params.from_date}_${params.to_date}.pdf`,
      }
    },

    // Double-entry GL (P03) — separate from the simple ledger above. Sacco
    // context comes from the caller's own single SACCO_ADMIN role (no
    // X-Sacco-ID header — see the interceptor's note on why that header is
    // never sent), which SaccoScopedMixin accepts for a single-SACCO admin.
    glAccounts: async () => z.array(z.object({
      id:z.string().uuid(),code:z.string(),name:z.string(),accepts_manual_journal:z.boolean(),manual_journal_blocked_reason:z.string().nullish(),
    })).parse(await listRows('/ledger/gl/accounts/', undefined, uuid(getSaccoId() ?? ''))),
    journals: async (filters?:{status?:string;from?:string;to?:string}) =>
      journal.array().parse(await listRows('/ledger/gl/manual-journals/', filters, uuid(getSaccoId() ?? ''))),
    submitJournal: (body:z.input<typeof journalInput>, key:string) =>
      apiCall<z.output<typeof journal>>('POST','/ledger/gl/manual-journals/',journalInput.parse(body),{
        saccoId:uuid(getSaccoId() ?? ''),idempotencyKey:z.string().min(1).parse(key),
        responseSchema:journal.extend({status:z.literal('PENDING_APPROVAL')}),
      }),

    getGLTrialBalance: async (asOf?: string) => {
      const r = await apiCall<any>('GET', '/ledger/gl/trial-balance/', undefined, {
        params: asOf ? { as_of: asOf } : undefined,
      })
      return trialBalance(r)
    },

    getGLReconciliation: async () => {
      const r = await apiCall<any>('GET', '/ledger/gl/reconciliation/')
      return reconciliationReport(r)
    },

    getGLAccountStatement: async (accountId: string, params?: { from_date?: string; to_date?: string }) => {
      return glStatement(page => apiCall<any>('GET', `/ledger/gl/accounts/${uuid(accountId)}/statement/`, undefined, { params: { ...params, page } }))
    },

    // Maker-checker gated (SAVINGS_REVERSAL) — a verification_code earns
    // the retry past a 428 step-up requirement; pass it only when the
    // caller actually has a fresh code to spend.
    reverseSavingsTransaction: (id: string, data: { amount: number; direction: 'CREDIT' | 'DEBIT'; reason: string; verification_code?: string }) =>
      apiCall<any>('POST', `/services/savings/${uuid(id)}/reversal/`, data),

    // Maker-checker gated (LOAN_DISBURSEMENT) — same verification_code rule.
    disburseToAlternateNumber: (data: { loan_id: string; phone_number: string; amount: number; remarks?: string; reason: string; verification_code?: string }) =>
      apiCall<any>('POST', '/payments/mpesa/b2c/disburse/alternate-number/', {
        loan_id: uuid(data.loan_id),
        phone_number: data.phone_number,
        amount: data.amount,
        remarks: data.remarks ?? 'Loan Disbursement',
        reason: data.reason,
        ...(data.verification_code ? { verification_code: data.verification_code } : {}),
      }),
  },

  // ─── SUPER ADMIN ───────────────────────────────────────────────────────────

  superAdmin: {
    missingMemberCounts: async () => validated(z.array(missingGroup),
      await listRows('/billing/group-entities/missing-member-count/')),
    // SaccosMissingPricingView: active SACCOs on a custom-quote tier whose
    // subscription and/or onboarding fee has not been agreed yet.
    getSaccosMissingPricing: async () => validated(z.array(missingPricing),
      await listRows('/billing/saccos/missing-pricing/')),
    // Active SACCOs whose billing nobody has started, payment-ready ones first.
    getSaccosBillingNotStarted: async () => validated(z.array(billingNotStarted),
      await listRows('/billing/saccos/billing-not-started/')),
    getBillingTerms: async (saccoId: string) => validated(
      billingTerms.extend({sacco_id:z.literal(uuid(saccoId))}),
      await apiCall('GET', `/billing/saccos/${saccoId}/activate-core/`),
    ),
    // Safe to repeat: the server starts billing once and then returns the
    // original record with already_activated.
    startBilling: (saccoId: string, data: StartBillingInput) =>
      apiCall<{ go_live_date: string; already_activated: boolean }>(
        'POST', `/billing/saccos/${uuid(saccoId)}/activate-core/`, startBillingInput.parse(data),
        {responseSchema:z.object({go_live_date:z.string().date(),already_activated:z.boolean()})},
      ),
    // The form reuses the key after an uncertain outcome.
    addManualCharge: (saccoId: string, data: { description: string; amount: string }, idempotencyKey?: string) =>
      apiCall<{ invoice_id: string; invoice_number: string }>(
        'POST', `/billing/saccos/${uuid(saccoId)}/manual-charge/`, manualCharge.parse(data),
        {idempotent:true, idempotencyKey, responseSchema:z.object({invoice_id:z.string().uuid(),invoice_number:z.string().min(1)})},
      ),
    getDashboard: async () => {
      const overview = await apiCall<any>('GET', '/management/superadmin/overview/')
      return {
        total_saccos: validated(decimal, overview?.active_saccos_count),
        active_saccos: validated(decimal, overview?.active_saccos_count),
        total_members: validated(decimal, overview?.total_members),
        total_members_on_app: validated(decimal, overview?.total_members),
        transaction_volume_mtd_kes: validated(decimal, overview?.platform_transaction_volume_mtd),
        transaction_volume_change_pct: overview?.platform_transaction_volume_change_pct != null
          ? Number(overview.platform_transaction_volume_change_pct)
          : null,
        active_saccos_change_this_month: validated(decimal, overview?.active_saccos_change_this_month),
        total_members_change_this_month: validated(decimal, overview?.total_members_change_this_month),
        platform_revenue_mtd_kes: validated(decimal, overview?.platform_revenue_mtd),
        all_systems_operational: validated(z.boolean(), overview?.all_systems_operational),
      }
    },

    getSaccos: async (type?: OrganisationType) => {
      const response = await listRows('/management/superadmin/saccos/', type ? { organisation_type: type } : undefined)
      const items = unwrapResults(response)

      return {
        count: items.length,
        next: null,
        previous: null,
        results: items.map((item: any) => normalizeSuperAdminSacco(item)),
      }
    },

    getSacco: async (id: string) => {
      // The superadmin SACCO list is the only source that includes suspended /
      // non-publicly-listed SACCOs. The public detail endpoint 404s on those
      // for a role-only super admin, so it is best-effort enrichment only.
      // /management/stats/ is IsSaccoAdmin + SACCO-scoped — it 403s here and is
      // not used.
      const [detail, list] = await Promise.all([
        api.saccos.get(id).catch(() => null),
        api.superAdmin.getSaccos(),
      ])
      const row = list.results.find((s: any) => s.id === id) ?? null

      if (!detail && !row) {
        throw { code: 'NOT_FOUND', message: 'SACCO not found.' }
      }

      const merged = {
        id,
        ...(detail ?? {}),
        ...(row ?? {}),
        name: (detail as any)?.name ?? row?.name ?? 'SACCO',
        is_active: row?.is_active ?? (detail as any)?.is_active ?? true,
        member_count: row?.member_count ?? (detail as any)?.member_count ?? 0,
        health_status: row?.health_status ?? 'GOOD',
        created_at: row?.created_at ?? (detail as any)?.created_at ?? null,
        last_transaction_at: row?.last_transaction_at ?? null,
      }

      const normalized = normalizeSuperAdminSacco(merged)
      return {
        ...normalized,
        created_at: merged.created_at ?? normalized.created_at,
        joined_platform_at: merged.created_at ?? normalized.joined_platform_at,
        admin_team: [],
      }
    },

    assignRole: (data: { user_id: string; role_name: string; sacco_id?: string | null }) =>
      apiCall<any>('POST', '/management/roles/assign/', data),

    revokeRole: (roleId: string) =>
      apiCall<void>('DELETE', `/management/roles/${uuid(roleId)}/`),

    // UserRolesView is paginated and RoleSerializer returns role_name (display
    // label), user_email, sacco_name, created_at — no machine `name`, no nested
    // user / sacco objects.
    getUserRoles: async (userId: string) => {
      const items = await listRows('/management/roles/', { user_id: userId })
      return items.map((r: any) => ({
        id: String(r.id),
        role_label: r.role_name ?? r.name ?? '—',
        user_email: r.user_email ?? r.user?.email ?? '',
        sacco_name: r.sacco_name ?? r.sacco?.name ?? null,
        created_at: r.created_at ?? null,
      }))
    },

    // AllMembersListView uses PageNumberPagination (?page= / ?page_size=),
    // not cursor pagination. next / previous come back as full URLs or null.
    getAllMembers: async (params?: { sacco?: string; search?: string; page?: number }) => {
      const response = await apiCall<any>('GET', '/management/superadmin/members/', undefined, {
        params: {
          sacco_id: params?.sacco,
          search: params?.search,
          page: params?.page,
        }
      })
      const items = unwrapResults(response)

      return {
        count: Number(response.count ?? items.length),
        next: response.next || null,
        previous: response.previous || null,
        page: Number(params?.page ?? 1),
        results: items.map((item: any) => ({
          id: item.id,
          full_name: item.full_name,
          email: item.email,
          phone_number: item.phone_number,
          kyc_status: item.kyc_status,
          member_since: item.member_since,
        })),
      }
    },

    getTransactions: async () => {
      const response = await apiCall<any>('GET', '/management/superadmin/transactions/live/')
      const results = unwrapResults(response)

      // M-Pesa result codes: 0 = success, 1032 = cancelled, 1037 = duplicate, etc.
      const isSuccess = (stkStatus: string | undefined) => {
        if (!stkStatus) return false
        return stkStatus === '0' || stkStatus === 'SUCCESS' || stkStatus === '200'
      }

      return {
        count: results.length,
        next: null,
        previous: null,
        results: results.map((item: any, i: number) => ({
          id: item.id || `txn-${i}-${item.created_at}`,
          date: item.created_at,
          member_name: item.user_name,
          sacco_name: item.sacco_name,
          txn_type: item.transaction_type || 'transaction',
          amount: Number(item.amount || 0),
          status: isSuccess(item.stk_status) ? 'completed' : 'failed',
          payment_method: 'M-Pesa',
        })),
      }
    },


    getRevenueChart: async () => {
      const response = await apiCall<any>('GET', '/management/superadmin/revenue-chart/')
      const rows = Array.isArray(response) ? response : response?.results ?? response?.data
      return validated(z.array(RevenueChartSchema), rows)
    },

    // RevenueSummaryView (IsSuperAdmin). Platform-wide invoiced/paid totals,
    // outstanding + overdue counts, suspended SACCOs, and per-SACCO / per-month
    // breakdowns. DecimalFields serialize as strings.
    getRevenueSummary: async () => {
      const totals = z.object({total_invoiced:billingAmount,total_paid:billingAmount})
      return validated(z.object({
        total_revenue_all_time:billingAmount, revenue_this_month:billingAmount, revenue_last_month:billingAmount,
        outstanding_invoices_count:z.number().int().nonnegative(),outstanding_invoices_total:billingAmount,
        overdue_invoices_count:z.number().int().nonnegative(), suspended_saccos_count:z.number().int().nonnegative(),
        by_sacco:z.array(totals.extend({sacco_name:z.string(),outstanding:billingAmount})),
        by_month:z.array(totals.extend({
          month:z.string().date(), billed:z.string().optional(), collected:z.string().optional(),
          owed:z.string().optional(), credits:z.string().optional(), by_type:z.record(z.string(),z.string()).optional(),
        })),
      }),await apiCall('GET','/billing/revenue/summary/'))
    },

    // InvoiceMarkPaidView (IsSuperAdmin). Resolves an Invoice (not
    // MonthlySaccoInvoice) so the id from getInvoices is valid. Records the
    // payment and immediately clears the SACCO's billing suspension.
    // payment_method ∈ mpesa | bank | internal; amount must be >= invoice total.
    // F-18: withholding_amount (with its KRA certificate) counts towards the total.
    markInvoicePaid: (id: string, data: { amount: number; payment_ref: string; payment_method: 'mpesa' | 'bank' | 'internal'; withholding_amount?: number; withholding_certificate?: string }) =>
      apiCall<{ detail: string; invoice_id: string; payment_id: string; status: string; sacco_is_billing_suspended: boolean }>(
        'POST',
        `/billing/invoices/${uuid(id)}/mark-paid/`,
        { amount: billingAmount.parse(data.amount), payment_ref: z.string().trim().min(1).max(100).parse(data.payment_ref), payment_method: data.payment_method,
          ...(data.withholding_amount ? { withholding_amount: billingAmount.parse(data.withholding_amount), withholding_certificate: z.string().trim().min(1,'Enter the withholding certificate number.').max(60).parse(data.withholding_certificate ?? '') } : {}) },
        {responseSchema:z.object({invoice_id:z.literal(id),payment_id:z.string().uuid(),status:z.literal('paid'),detail:z.string(),sacco_is_billing_suspended:z.boolean()})},
      ),

    resendInvoice: (id: string) =>
      apiCall<{ detail?: string; message?: string }>('POST', `/billing/invoices/${uuid(id)}/resend/`),

    updateBillingExemption,

    getTopSaccos: async () => {
      const response = await apiCall<any>('GET', '/management/superadmin/top-saccos/')
      const items = unwrapResults(response)
      // Backend TopSaccosSerializer emits health_status as GOOD / REVIEW /
      // API_ISSUE (uppercase). Keep it uppercase to match TopSaccosSchema.
      const HEALTH = new Set(['GOOD', 'REVIEW', 'API_ISSUE'])
      return items.map((item: any) => {
        const health = String(item.health_status ?? 'GOOD').toUpperCase()
        return TopSaccosSchema.parse({
          sacco_id: item.sacco_id,
          sacco_name: item.sacco_name,
          member_count: Number(item.member_count || 0),
          txn_volume_this_month: Number(item.txn_volume_this_month || 0),
          platform_fee_this_month: Number(item.platform_fee_this_month || 0),
          health_status: HEALTH.has(health) ? health : 'GOOD',
        })
      })
    },

    getPlatformAlerts: async () => {
      const items = await listRows('/management/superadmin/alerts/')
      // PlatformAlertSerializer returns { sacco_name, flag_type, description,
      // severity, created_at } and NO id — synthesize a stable key from the
      // content so React keys don't churn between refetches.
      return items.map((item: any) =>
        PlatformAlertSchema.parse({
          id:
            item.id != null
              ? String(item.id)
              : `${item.sacco_name ?? 'alert'}·${item.flag_type ?? ''}·${item.created_at ?? ''}`,
          sacco_name: item.sacco_name ?? '—',
          flag_type: item.flag_type ?? '',
          description: item.description ?? '',
          severity: String(item.severity ?? ''),
          created_at: item.created_at ?? '',
        })
      )
    },

    getKycQueue: async () => {
      const response = await listRows('/management/kyc/queue/')
      return unwrapResults(response)
    },

    // Payment-config onboarding review (accounts/payment_config_views.py).
    // Super admin sees every SACCO's submissions; verify/approve/reject are
    // super-admin-only and never touch a SACCO's live config until approve.
    getPaymentConfigSubmissions: async (params?: { status?: string }) => {
      const response = await listRows('/accounts/payment-config/submissions/', params)
      return unwrapResults(response).map(normalizePaymentConfigSubmission)
    },

    verifyPaymentConfigSubmission: async (id: string) =>
      normalizePaymentConfigSubmission(
        await apiCall<any>('POST', `/accounts/payment-config/submissions/${uuid(id)}/verify/`),
      ),

    approvePaymentConfigSubmission: async (id: string, saccoId: string) => {
      const schema = z.object({id:z.literal(uuid(id)),sacco:z.literal(uuid(saccoId)),status:z.literal('APPROVED')}).passthrough()
      const response = await apiCall('POST', '/accounts/payment-config/submissions/'+id+'/approve/')
      return normalizePaymentConfigSubmission(validated(schema, response))
    },

    rejectPaymentConfigSubmission: async (id: string, reason: string) =>
      normalizePaymentConfigSubmission(
        await apiCall<any>('POST', `/accounts/payment-config/submissions/${uuid(id)}/reject/`, { reason }),
      ),

    // NOTE: no AML / transaction-monitoring API exists. ComplianceFlag is
    // exposed only as the read-only /management/superadmin/alerts/ list
    // (see getPlatformAlerts) with no detail / resolve / investigate action.

    getSystemHealth: async () => {
      // The only platform-health source available to a super admin is the
      // unauthenticated readiness probe ({ status, checks: { database, cache } }).
      // There is no per-service registry endpoint, so `services` is always empty.
      // validateStatus lets us read the body on a 503 (degraded) response.
      let readiness: { status: string; checks?: Record<string, boolean> } = {
        status: 'unknown',
        checks: {},
      }
      try {
        const res = await axiosInstance.get('/health/ready/', { validateStatus: () => true })
        if (res.data && typeof res.data === 'object') {
          readiness = res.data as { status: string; checks?: Record<string, boolean> }
        }
      } catch {
        readiness = { status: 'unavailable', checks: {} }
      }
      return {
        services: [] as Array<{ name: string; status: string }>,
        readiness,
      }
    },

    // LoanDisbursementDisputeListView (IsSuperAdmin). Loans a member has
    // reported as "not received" — DISPUTED / UNDER_REVIEW. Read-only queue;
    // resolution happens via the member's confirm-disbursement token or a
    // re-disbursement, not from here.
    getDisbursementDisputes: async () => {
      const items = await listRows('/services/loans/disputes/')
      return items.map((item: any) => ({
        loan_id: String(item.loan_id ?? ''),
        sacco: String(item.sacco ?? '—'),
        member: String(item.member ?? '').trim() || '—',
        amount: Number(item.amount ?? 0),
        status: String(item.status ?? ''),
        disputed_at: item.disputed_at ?? null,
        dispute_reason: String(item.dispute_reason ?? ''),
        mpesa_conversation_id: String(item.mpesa_conversation_id ?? ''),
        audit_log_count: Number(item.audit_log_count ?? 0),
      }))
    },

    // Delegates to the shared LoanDisbursementAuditView
    // (IsSaccoAdminOrSuperAdmin) — the drill-down for one dispute row.
    getDisbursementAudit: (loanId: string) =>
      api.saccoAdmin.getLoanDisbursementAudit(loanId),

    // leads.DemoRequestAdminListView (IsSuperAdmin). Demo requests sent
    // from the public website's form, newest first.
    getDemoRequests: async (status?: string): Promise<DemoRequestLead[]> => {
      const items = await listRows('/leads/admin/demo-requests/', status ? { status } : undefined)
      return items.map(toDemoRequestLead)
    },

    // leads.DemoRequestAdminDetailView - only status and notes can change;
    // every change is written to SystemAuditLog by the backend.
    updateDemoRequest: async (
      id: string,
      data: { status?: DemoRequestStatus; notes?: string },
    ): Promise<DemoRequestLead> =>
      toDemoRequestLead(await apiCall<any>('PATCH', `/leads/admin/demo-requests/${id}/`, data)),

    // Platform Holiday Mode
    getHolidayMode: () =>
      apiCall<{ holiday_mode_enabled: boolean }>('GET', '/management/superadmin/holiday-mode/'),

    updateHolidayMode: (enabled: boolean) =>
      apiCall<{ holiday_mode_enabled: boolean }>('POST', '/management/superadmin/holiday-mode/', {
        holiday_mode_enabled: enabled,
      }),

    // Background Job Health Diagnostic
    getJobHealth: async () => {
      // Django deliberately returns HTTP 503 with the complete diagnostic.
      const raw = await apiCall<unknown>('GET', '/health/jobs/').catch(error => {
        if (error.status === 503 && error.details?.status === 'degraded') return error.details
        throw error
      })
      const report = validated(z.object({
        status: z.enum(['ok', 'degraded']),
        jobs: z.record(z.object({
          status: z.enum(['ok', 'missing', 'stale', 'errored']),
          last_run_at: z.string().datetime({ offset: true }).nullable(),
          last_status: z.string().optional(),
          age_seconds: z.number().nullable(),
          max_age_seconds: z.number(),
        })),
      }), raw)
      const jobs = Object.entries(report.jobs).map(([name, row]) => ({ name, ...row }))
      const status = !jobs.length ? 'unknown' : jobs.some(job => job.status !== 'ok') ? 'degraded' : report.status
      return { status, jobs }
    },

    // P24 Sector Gating & Tenant Module Overrides
    getSectorModules: () => listRows('/sectors/modules/'),
    getSaccoModules: (saccoId: string) => apiCall<any>('GET', `/sectors/saccos/${uuid(saccoId)}/modules/`),
    updateSaccoModuleOverride: (saccoId: string, moduleCode: string, payload: { enabled: boolean; reason: string }) =>
      apiCall<any>('PUT', `/sectors/saccos/${uuid(saccoId)}/overrides/${moduleCode}/`, payload),
    deleteSaccoModuleOverride: (saccoId: string, moduleCode: string) =>
      apiCall<void>('DELETE', `/sectors/saccos/${uuid(saccoId)}/overrides/${moduleCode}/`),
    previewSaccoReclassification: (saccoId: string, payload: { sector: string }) =>
      apiCall<any>('POST', `/sectors/saccos/${uuid(saccoId)}/reclassify/preview/`, payload),
    reclassifySacco: (saccoId: string, payload: { sector: string; reason: string; verification_code?: string }) =>
      apiCall<any>('POST', `/sectors/saccos/${uuid(saccoId)}/reclassify/`, payload),
  },

  // ─── P19 RETURNS, COMPLAINTS, AGENCY ───────────────────────────────────────

  returns: {
    getTemplates: (params?: { regulator?: 'SASRA' | 'COMMISSIONER' | 'UFAA' | string }) =>
      listRows('/management/returns/templates/', params),

    getInstances: (params?: { template_code?: string; status?: string }) =>
      listRows('/management/returns/instances/', params),

    createInstance: (data: { template_code: string; period_start?: string; period_end?: string; as_of_date?: string }) =>
      apiCall<any>('POST', '/management/returns/instances/', data),

    getInstance: (id: string) =>
      apiCall<any>('GET', `/management/returns/instances/${uuid(id)}/`),

    updateManualLines: (id: string, lines: Record<string, string>) =>
      apiCall<any>('PATCH', `/management/returns/instances/${uuid(id)}/manual-lines/`, { lines }),

    validateInstance: (id: string) =>
      apiCall<any>('POST', `/management/returns/instances/${uuid(id)}/validate/`),

    submitInstance: (id: string) =>
      apiCall<any>('POST', `/management/returns/instances/${uuid(id)}/submit/`),

    amendInstance: (id: string) =>
      apiCall<any>('POST', `/management/returns/instances/${uuid(id)}/amend/`),

    exportInstance: async (id: string, exportFormat: 'json' | 'xlsx' | 'pdf') => {
      const response = await axiosInstance.get(`/management/returns/instances/${uuid(id)}/export/`, {
        params: { export_format: exportFormat },
        responseType: exportFormat === 'json' ? 'json' : 'blob',
      })
      return response.data
    },

    getAuditorPack: async (params: { period_start: string; period_end: string }) => {
      const response = await axiosInstance.get('/management/reports/sasra/auditor-pack/', {
        params,
        responseType: 'blob',
      })
      return response.data
    },
  },

  complaints: {
    list: (params?: { category?: string; status?: string }) =>
      listRows('/management/complaints/', params),

    create: (data: { category: string; channel: string; membership: string | null; description: string }) =>
      apiCall('POST', '/management/complaints/', complaintInput.parse(data), {
        responseSchema: complaintInput.extend({ id: z.string().uuid(), membership: z.literal(data.membership) }).passthrough(),
      }),

    get: (id: string) =>
      apiCall<any>('GET', `/management/complaints/${uuid(id)}/`),

    update: (id: string, data: Partial<{ root_cause: string; corrective_action: string; status: string }>) =>
      apiCall<any>('PATCH', `/management/complaints/${uuid(id)}/`, data),

    escalate: (id: string) =>
      apiCall<any>('POST', `/management/complaints/${uuid(id)}/escalate/`),

    // F-15 follow-up: tell the member in writing the complaint was received.
    // Credit-only lenders must do this by acknowledge_due_at. 409 if done.
    acknowledge: (id: string) =>
      apiCall<any>('POST', `/management/complaints/${uuid(id)}/acknowledge/`),

    exportStatistics: async (params: { period_start: string; period_end: string }) => {
      const response = await axiosInstance.get('/management/complaints/statistics/export/', {
        params,
        responseType: 'blob',
      })
      return response.data
    },
  },

  agency: {
    getAgents: () =>
      listRows('/management/agency/agents/'),

    createAgent: (data: {
      bank_name: string
      projected_annual_income?: number
      services_offered?: string[]
      board_resolution_reference?: string
      proposed_start_date?: string
      notes?: string
    }) => apiCall<any>('POST', '/management/agency/agents/', data),

    updateAgent: (id: string, data: Partial<{ status: string; notes: string }>) =>
      apiCall<any>('PATCH', `/management/agency/agents/${uuid(id)}/`, data),

    getApplicationPdf: async (id: string) => {
      const response = await axiosInstance.get(`/management/agency/agents/${uuid(id)}/application-pdf/`, {
        responseType: 'blob',
      })
      return response.data as Blob
    },

    getTransactions: () =>
      listRows('/management/agency/transactions/'),

    createTransaction: (data: { period_start: string; period_end: string; transaction_type: string; volume_amount: number; count: number }) =>
      apiCall<any>('POST', '/management/agency/transactions/', data),
  },

  // ─── P20 AML & FRAUD ───────────────────────────────────────────────────────

  aml: {
    getAlerts: (params?: { severity?: string; status?: string }) =>
      listRows('/aml/alerts/', params),

    dismissAlert: (id: string, reason: string) =>
      apiCall<any>('POST', `/aml/alerts/${uuid(id)}/dismiss/`, { reason: z.string().trim().min(1).parse(reason) }, {
        responseSchema: z.object({ id: z.literal(id), status: z.literal('DISMISSED_FALSE_POSITIVE') }).passthrough(),
      }),

    getCases: (params?: { status?: string; case_type?: string }) =>
      listRows('/aml/cases/', params),

    getCase: (id: string) =>
      apiCall<any>('GET', `/aml/cases/${uuid(id)}/`),

    assignCase: (id: string, assigneeId: string) =>
      apiCall<any>('POST', `/aml/cases/${uuid(id)}/assign/`, { assigned_to: uuid(assigneeId) }),

    addNote: (id: string, note: string) =>
      apiCall<any>('POST', `/aml/cases/${uuid(id)}/notes/`, { note }),

    uploadEvidence: (id: string, file: File) => {
      const form = new FormData()
      form.append('file', file)
      return apiCall<any>('POST', `/aml/cases/${uuid(id)}/evidence/`, form)
    },

    closeCaseDisposition: (id: string, data: { status: 'CLOSED_STR_FILED' | 'CLOSED_FALSE_POSITIVE' | 'CLOSED_NO_ACTION'; reason: string }) =>
      apiCall<any>('POST', `/aml/cases/${uuid(id)}/disposition/`, data),

    generateStrFiling: (caseId: string) =>
      apiCall<any>('POST', `/aml/cases/${uuid(caseId)}/str-filing/generate/`),

    fileStr: (caseId: string, filingReference: string) =>
      apiCall<any>('POST', `/aml/cases/${uuid(caseId)}/str-filing/file/`, { filing_reference: filingReference }),

    getCtrReports: () =>
      listRows('/aml/ctr-reports/'),

    fileCtr: (id: string, filingReference: string) =>
      apiCall<any>('POST', `/aml/ctr-reports/${uuid(id)}/file/`, { filing_reference: filingReference }),

    uploadDomesticSanctions: (file: File, name: string, data?: { source?: 'DOMESTIC' | 'PEP'; version_label?: string }) => {
      const form = new FormData()
      form.append('file', file)
      form.append('name', name)
      if (data?.source) form.append('source', data.source)
      if (data?.version_label) form.append('version_label', data.version_label)
      return apiCall<any>('POST', '/aml/sanctions-lists/domestic-upload/', form)
    },

    uploadUnSanctions: (file: File, versionLabel?: string) => {
      const form = new FormData()
      form.append('file', file)
      if (versionLabel) form.append('version_label', versionLabel)
      return apiCall<any>('POST', '/aml/sanctions-lists/un-consolidated-upload/', form)
    },

    getSanctionsResults: () =>
      listRows('/aml/sanctions-results/'),

    clearSanctionsResult: (id: string, reason: string) =>
      apiCall<any>('POST', `/aml/sanctions-results/${uuid(id)}/clear/`, { reason: z.string().trim().min(1).parse(reason) }, {
        responseSchema: z.object({ id: z.literal(id), status: z.literal('CLEARED') }).passthrough(),
      }),

    confirmSanctionsResult: (id: string) =>
      apiCall<any>('POST', `/aml/sanctions-results/${uuid(id)}/confirm/`, undefined, {
        responseSchema: z.object({ id: z.literal(id), status: z.literal('CONFIRMED_MATCH') }).passthrough(),
      }),

    getMetrics: (windowDays = 30) =>
      apiCall<any>('GET', '/aml/metrics/', undefined, { params: { window_days: windowDays } }),
  },

  // ─── P22 GOVERNANCE, MEETINGS & ELECTIONS ──────────────────────────────────

  governance: {
    myMeetings: async (when:'upcoming'|'past', sacco?:string) => z.array(z.object({
      id:z.string().uuid(),sacco:z.string().uuid(),sacco_name:z.string(),meeting_type:z.string(),title:z.string(),
      scheduled_at:z.string(),venue_or_mode:z.string(),checked_in:z.boolean(),can_check_in:z.boolean(),
      status:z.string(),agenda:z.array(z.object({order:z.number(),title:z.string(),description:z.string()})),
    })).parse(await listRows('/governance/my-meetings/',{when,sacco})),
    getMeetings: () =>
      listRows('/governance/meetings/'),

    createMeeting: (data: { meeting_type: 'AGM' | 'SGM' | 'ADM'; title: string; scheduled_at: string; venue_or_mode?: string; financial_year?: string; is_delegate_only?: boolean }) =>
      apiCall<any>('POST', '/governance/meetings/', data),

    getMeeting: (id: string) =>
      apiCall<any>('GET', `/governance/meetings/${uuid(id)}/`),

    sendNotice: (id: string) =>
      apiCall<any>('POST', `/governance/meetings/${uuid(id)}/send-notice/`),

    openMeeting: (id: string) =>
      apiCall<any>('POST', `/governance/meetings/${uuid(id)}/open/`),

    closeMeeting: (id: string) =>
      apiCall<any>('POST', `/governance/meetings/${uuid(id)}/close/`),

    checkIn: (meetingId: string, payload?: { membership_id?: string }) =>
      apiCall<any>('POST', `/governance/meetings/${uuid(meetingId)}/check-in/`, payload),

    getQuorum: (meetingId: string) =>
      apiCall<any>('GET', `/governance/meetings/${uuid(meetingId)}/quorum/`),

    getAgendaItems: (meetingId: string) =>
      listRows(`/governance/meetings/${uuid(meetingId)}/agenda-items/`),

    addAgendaItem: (meetingId: string, data: { title: string; order: number; description?: string }) =>
      apiCall<any>('POST', `/governance/meetings/${uuid(meetingId)}/agenda-items/`, { ...data, meeting: meetingId }),

    getMotions: (meetingId: string) =>
      listRows(`/governance/meetings/${uuid(meetingId)}/motions/`),

    createMotion: (meetingId: string, data: { motion_type: string; title: string; description?: string; agenda_item?: string; dividend_declaration?: string; resolved_rate?: string }) =>
      apiCall<any>('POST', `/governance/meetings/${uuid(meetingId)}/motions/`, { ...data, meeting: meetingId }),

    recordMotionVote: (motionId: string, data: { votes_for: number; votes_against: number; votes_abstain: number; passed: boolean }) =>
      apiCall<any>('POST', `/governance/motions/${uuid(motionId)}/record-vote/`, data),

    certifyMotion: (motionId: string) =>
      apiCall<any>('POST', `/governance/motions/${uuid(motionId)}/certify/`),

    getMinutes: (meetingId: string) =>
      apiCall<any>('GET', `/governance/meetings/${uuid(meetingId)}/minutes/`),

    updateMinutes: (meetingId: string, content: string) =>
      apiCall<any>('POST', `/governance/meetings/${uuid(meetingId)}/minutes/`, { content: z.string().trim().min(1).parse(content) }),

    finalizeMinutes: (meetingId: string) =>
      apiCall<any>('POST', `/governance/meetings/${uuid(meetingId)}/minutes/finalize/`),

    getZones: () =>
      listRows('/governance/zones/'),

    createZone: (data: { name: string }) =>
      apiCall<any>('POST', '/governance/zones/', data),

    assignMemberToZone: (zoneId: string, data: { membership_id: string }) =>
      apiCall<any>('POST', `/governance/zones/${uuid(zoneId)}/assign/`, data),

    getZoneDelegates: (zoneId: string) =>
      listRows(`/governance/zones/${uuid(zoneId)}/delegates/`),

    getDelegateRecord: (delegateId: string) =>
      apiCall<any>('GET', `/governance/delegates/${uuid(delegateId)}/record/`),

    createRecallMotion: (delegateId: string) =>
      apiCall<any>('POST', `/governance/delegates/${uuid(delegateId)}/recall-motions/`, {}),

    signRecallMotion: (recallId: string) =>
      apiCall<any>('POST', `/governance/recall-motions/${uuid(recallId)}/sign/`),

    getElections: () =>
      listRows('/governance/elections/'),

    createElection: async (input: {
      election_type: 'BOARD' | 'SUPERVISORY_COMMITTEE' | 'DELEGATE'
      meeting?: string; zone?: string; seats_available: number
      nomination_opens_at?: string; nomination_closes_at?: string
      voting_opens_at?: string; voting_closes_at?: string
    }) => {
      const date = z.string().datetime().optional()
      const data = z.object({
        election_type: z.enum(['BOARD','SUPERVISORY_COMMITTEE','DELEGATE']),
        meeting: z.string().uuid().optional(), zone: z.string().uuid().optional(),
        seats_available: z.number().int().min(1).max(32767),
        nomination_opens_at: date, nomination_closes_at: date, voting_opens_at: date, voting_closes_at: date,
      }).parse(input)
      if ((data.election_type === 'DELEGATE') !== !!data.zone) throw new Error('Select a zone only for delegate elections.')
      const dates = [data.nomination_opens_at, data.nomination_closes_at, data.voting_opens_at, data.voting_closes_at]
        .filter((d): d is string => !!d).map(d => Date.parse(d))
      if (dates.some((d,i) => i > 0 && d <= dates[i-1])) throw new Error('Check the order of nomination and voting dates.')
      return validated(z.object({id:z.string().uuid(),status:z.literal('DRAFT')}).passthrough(),
        await apiCall('POST', '/governance/elections/', data))
    },

    getElection: (id: string) =>
      apiCall<any>('GET', `/governance/elections/${uuid(id)}/`),

    nominateCandidate: (electionId: string) =>
      apiCall<any>('POST', `/governance/elections/${uuid(electionId)}/nominate/`, {}),

    getVettingChecklistItems: () =>
      listRows('/governance/vetting-checklist-items/'),

    createVettingChecklistItem: (data: { label: string; is_required: boolean; applies_to_election_type: string }) =>
      apiCall<any>('POST', '/governance/vetting-checklist-items/', data),

    submitVettingResponse: async (candidateId: string, data: { checklist_item_id: number; passed: boolean; notes?: string }) => {
      const body = z.object({ checklist_item_id: z.number().int().positive(), passed: z.boolean(), notes: z.string().optional() }).parse(data)
      return validated(z.object({candidate:z.literal(candidateId), checklist_item:z.literal(body.checklist_item_id), passed:z.literal(body.passed)}),
        await apiCall('POST', `/governance/candidates/${uuid(candidateId)}/vetting-responses/`, body))
    },

    finalizeCandidates: (electionId: string) =>
      apiCall<any>('POST', `/governance/elections/${uuid(electionId)}/finalize-candidates/`),

    openVoting: async (electionId: string, dates: { voting_opens_at?: string; voting_closes_at?: string }) => {
      const now = Date.now()
      if (dates.voting_opens_at && !(Date.parse(dates.voting_opens_at) <= now))
        throw new Error('The scheduled voting window has not started.')
      if (dates.voting_closes_at && !(Date.parse(dates.voting_closes_at) > now))
        throw new Error('The voting window has expired.')
      return apiCall<any>('POST', '/governance/elections/' + uuid(electionId) + '/open-voting/', dates)
    },

    castVote: async (electionId: string, data: { option_codes: string[] }) => {
      const codes = data.option_codes.map(code => code.trim())
      if (!codes.length || new Set(codes).size !== codes.length) throw new Error('Choose each option only once.')
      if (codes.length !== 1 || !['RECALL','RETAIN'].includes(codes[0])) codes.forEach(uuid)
      return apiCall<any>('POST', `/governance/elections/${uuid(electionId)}/cast-vote/`, { option_codes: codes })
    },

    castClerkVote: (electionId: string, data: { membership_id: string; option_codes: string[] }) =>
      apiCall<any>('POST', `/governance/elections/${uuid(electionId)}/cast-vote/clerk/`, data),

    closeVoting: (electionId: string) =>
      apiCall<any>('POST', `/governance/elections/${uuid(electionId)}/close-voting/`),

    certifyElection: (electionId: string, data?: { term_end?: string }) =>
      apiCall<any>('POST', `/governance/elections/${uuid(electionId)}/certify/`, data),

    getElectionResults: (electionId: string) =>
      apiCall<any>('GET', `/governance/elections/${uuid(electionId)}/results/`),
  },

  dormancy: {
    getDormancyStatus: (savingId: string) =>
      apiCall<any>('GET', `/services/savings/${uuid(savingId)}/dormancy/`),

    logOutreach: (savingId: string, data: { channel: string; outcome: string; notes?: string }) =>
      apiCall<any>('POST', `/services/savings/${uuid(savingId)}/dormancy/outreach/`, data),
  },

  ufaa: {
    getSurrenderCandidates: () =>
      listRows('/management/ufaa/surrender-candidates/'),

    surrender: (data: { return_instance_id: string }) =>
      apiCall<any>('POST', '/management/ufaa/surrender/', data),

    getClaimGuidance: () =>
      apiCall<any>('GET', '/management/ufaa/claim-guidance/'),
  },

  protectedDeposits: {
    getMemberProtectedDeposit: () =>
      apiCall<any>('GET', '/dashboard/protected-deposit/'),

    getAdminProtectedDepositSummary: () =>
      apiCall<any>('GET', '/management/protected-deposit/summary/'),
  },

  lending: {
    getAssets: (params?: { asset_class?: string }) =>
      listRows('/lending/assets/', params),

    createAsset: (data: z.input<typeof assetInput>) =>
      apiCall('POST', '/lending/assets/', assetInput.parse(data), {
        responseSchema: z.object({ id: z.string().uuid(), membership: z.literal(data.membership_id) }).passthrough(),
      }),

    getValuations: (assetId: string) =>
      listRows(`/lending/assets/${uuid(assetId)}/valuations/`),

    addValuation: (assetId: string, data: z.input<typeof valuationInput>) =>
      apiCall('POST', `/lending/assets/${uuid(assetId)}/valuations/`, valuationInput.parse(data), {
        responseSchema: z.object({ asset: z.literal(assetId), method: z.literal(data.method),
          valued_on: z.literal(data.valued_on), value: decimal }).passthrough(),
      }),

    getDocuments: (assetId: string) =>
      listRows(`/lending/assets/${uuid(assetId)}/documents/`),

    addDocument: (assetId: string, documentType: string, file: File, expiresOn?: string, issuedOn?: string) => {
      if (issuedOn && expiresOn && issuedOn > expiresOn) throw new Error('Expiry cannot be before issue.')
      const form = new FormData()
      form.append('document_type', documentType)
      form.append('file', file)
      if (issuedOn) form.append('issued_on', z.string().date().parse(issuedOn))
      if (expiresOn) form.append('expires_on', z.string().date().parse(expiresOn))
      return apiCall('POST', `/lending/assets/${uuid(assetId)}/documents/`, form, {
        responseSchema: z.object({id:z.string().uuid(), asset:z.literal(assetId),document_type:z.literal(documentType)}),
      })
    },

    getCollateral: (loanId: string) =>
      listRows(`/lending/loans/${uuid(loanId)}/collateral/`),

    pledgeCollateral: (loanId: string, data: { asset_id: string; pledged_value: number }) =>
      apiCall<any>('POST', `/lending/loans/${uuid(loanId)}/collateral/`, data),

    registerCharge: (collateralId: string, data: { charge_reference: string }) =>
      apiCall<any>('POST', `/lending/collateral/${uuid(collateralId)}/register-charge/`, data),

    releaseCollateral: (collateralId: string, data: { reason: string }) =>
      apiCall<any>('POST', `/lending/collateral/${uuid(collateralId)}/release/`, data),

    getTranches: (loanId: string) =>
      listRows(`/lending/loans/${uuid(loanId)}/tranches/`),

    setTranchePlan: (
      loanId: string,
      tranches: Array<{ amount: number; planned_date: string; milestone: string; payout_method: 'B2C' | 'BANK' }>
    ) => apiCall<any>('PUT', `/lending/loans/${uuid(loanId)}/tranches/`, { tranches }),

    inspectTranche: (trancheId: string, data: { inspected_on: string; outcome: 'PASS' | 'FAIL'; findings: string }) =>
      apiCall<any>('POST', `/lending/tranches/${uuid(trancheId)}/inspections/`, data),

    drawdownTranche: (trancheId: string, verificationCode?: string) =>
      apiCall<any>('POST', `/lending/tranches/${uuid(trancheId)}/drawdown/`, verificationCode ? { verification_code: verificationCode } : undefined),

    markTranchePaid: (trancheId: string, data: { bank_reference: string }) =>
      apiCall<any>('POST', `/lending/tranches/${uuid(trancheId)}/mark-paid/`, data),

    retryTranchePayout: (trancheId: string) =>
      apiCall<any>('POST', `/lending/tranches/${uuid(trancheId)}/retry-payout/`),

    getIncomeVerifications: async () => validated(z.array(verificationSchema),await listRows('/lending/income-verifications/')),

    getMyIncomeVerifications: async (saccoId: string, membershipId: string) => {
      const schema = verificationSchema.extend({ membership: z.literal(uuid(membershipId)) })
      return validated(z.array(schema), await apiCall('GET', '/lending/me/income-verifications/', undefined, { saccoId: uuid(saccoId) }))
    },

    submitIncomeVerification: async (saccoId: string, membershipId: string, data: {
      months: Array<{month:string;net_income:string}>
      declared_monthly_obligations: string
    }) => {
      const body = z.object({ months: incomeMonths, declared_monthly_obligations: incomeAmount }).parse(data)
      const schema = verificationSchema.extend({ membership: z.literal(uuid(membershipId)), status: z.literal('PENDING') })
      return validated(schema, await apiCall('POST', '/lending/me/income-verifications/', body, { saccoId: uuid(saccoId) }))
    },

    addIncomeVerificationEvidence: async (saccoId: string, id: string, data: {
      kind: z.infer<typeof evidenceKind>
      period_start: string
      period_end: string
      file: KycUploadFile
    }) => {
      const kind = evidenceKind.parse(data.kind)
      const start = z.string().date().parse(data.period_start)
      const end = z.string().date().parse(data.period_end)
      if (end < start) throw new Error('The evidence end date precedes its start date.')
      const form = new FormData()
      form.append('kind', kind)
      form.append('period_start', start)
      form.append('period_end', end)
      appendUpload(form, 'file', data.file)
      return validated(verificationSchema.shape.evidence.element.extend({
        kind: z.literal(kind), period_start: z.literal(start), period_end: z.literal(end),
      }), await apiCall('POST', `/lending/me/income-verifications/${uuid(id)}/evidence/`, form, { saccoId: uuid(saccoId) }))
    },

    approveIncomeVerification: async (id: string, data?: {
      months?: Array<{month:string;net_income:string}>; verified_obligations?:string; notes?:string
    }) => {
      const body=z.object({months:incomeMonths.optional(),verified_obligations:incomeAmount.optional(),notes:z.string().trim().optional()}).parse(data ?? {})
      return validated(z.object({id:z.literal(id),status:z.literal('APPROVED')}),
        await apiCall('POST', `/lending/income-verifications/${uuid(id)}/approve/`, body))
    },

    rejectIncomeVerification: async (id: string, reason: string) => {
      const notes=z.string().trim().min(1).parse(reason)
      return validated(z.object({id:z.literal(id),status:z.literal('REJECTED'),review_notes:z.literal(notes)}),
        await apiCall('POST', `/lending/income-verifications/${uuid(id)}/reject/`, { notes }))
    },

    getMemberAffordability: (membershipId: string) =>
      apiCall<any>('GET', `/lending/members/${uuid(membershipId)}/affordability/`),

    getDataTapes: () =>
      listRows('/lending/data-tapes/'),

    getDataTapeCompleteness: async (code: string) => {
      const count = z.number().int().nonnegative()
      return validated(z.object({
        template:z.literal(code),template_status:z.string(),template_version:z.string(),
        rows:count,complete_rows:count,percent_complete:decimal.nullable(),
        columns:z.array(z.object({header:z.string(),required:z.boolean(),filled:count,missing:count})),
        incomplete_rows:z.array(z.object({loan_id:z.string(),missing_required:z.array(z.string())})),
      }).refine(r=>r.complete_rows<=r.rows && r.columns.every(c=>c.filled+c.missing===r.rows)),
      await apiCall('GET', `/lending/data-tapes/${encodeURIComponent(code)}/completeness/`))
    },

    exportDataTape: async (code: string, fileFormat: 'csv' | 'xlsx' = 'csv') => {
      const scope=getSaccoId()
      if(!scope) throw new Error('Select a SACCO first.')
      const response = await axiosInstance.get(`/lending/data-tapes/${encodeURIComponent(code)}/export/`, {
        params: { file_format: fileFormat }, responseType: 'blob',
      })
      const expected=fileFormat==='csv'?'text/csv':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      if(scope!==getSaccoId() || !(response.data instanceof Blob) || !response.data.size ||
        !(response.data.type || String(response.headers['content-type'])).startsWith(expected)) throw new Error('Invalid data tape download.')
      return response.data
    },
  },

  agriculture: {
    getBuyers: () => listRows('/agriculture/buyers/'),
    createBuyer: (data: { name: string; buyer_type: 'COOPERATIVE' | 'PROCESSOR'; contact_name?: string; contact_phone?: string }) =>
      apiCall<any>('POST', '/agriculture/buyers/', data),
    getProduceTypes: () => listRows('/agriculture/produce-types/'),
    createProduceType: (data: { name: string; unit: string; is_active?: boolean }) =>
      apiCall<any>('POST', '/agriculture/produce-types/', data),

    importDeliveriesCsv: (file: File, buyerId: string) => {
      const form = new FormData()
      form.append('file', file)
      form.append('buyer', uuid(buyerId))
      return apiCall<any>('POST', '/agriculture/deliveries/import/', form)
    },

    importDeliveriesJson: (
      buyerId: string,
      rows: Array<{
        member_number: string
        date: string
        produce_type: string
        quantity: number
        grade?: string
        unit_price: number
        external_reference?: string
      }>
    ) => apiCall<any>('POST', '/agriculture/deliveries/', { buyer: buyerId, rows }),

    getDeliveries: (params?: { membership?: string; buyer?: string; period?: string }) =>
      listRows('/agriculture/deliveries/', params),

    getAdvanceLimit: (membershipId: string) =>
      apiCall<any>('GET', `/agriculture/members/${uuid(membershipId)}/advance-limit/`),

    getAdvances: () => listRows('/agriculture/advances/'),
    getAdvance: (id: string) => apiCall<any>('GET', `/agriculture/advances/${uuid(id)}/`),

    requestAdvance: (data: { membership: string; amount: number; rail: 'FOSA' | 'BOSA' | 'MPESA' }) =>
      apiCall<any>('POST', '/agriculture/advances/', data),

    getPayoutRuns: () => listRows('/agriculture/payout-runs/'),
    createPayoutRun: (data: { buyer: string; period_start: string; period_end: string; destination: 'FOSA' | 'BOSA' | 'MPESA' | 'DIRECT' }) =>
      apiCall<any>('POST', '/agriculture/payout-runs/', data),

    getPayoutRun: (id: string) => apiCall<any>('GET', `/agriculture/payout-runs/${uuid(id)}/`),
    approvePayoutRun: (id: string) => apiCall<any>('POST', `/agriculture/payout-runs/${uuid(id)}/approve/`),
    /** F-25: send a straight-to-M-Pesa line again after M-Pesa refused it. */
    resendPayoutLine: (runId: string, membershipId: string) =>
      apiCall<any>('POST', `/agriculture/payout-runs/${uuid(runId)}/lines/${uuid(membershipId)}/resend/`),
    getPayoutRunStatement: (runId: string, membershipId: string) =>
      apiCall<any>('GET', `/agriculture/payout-runs/${uuid(runId)}/lines/${uuid(membershipId)}/statement/`),

    getBuyerArrears: () => listRows('/agriculture/buyer-arrears/'),
    settleBuyerArrears: async (buyerId: string, payoutRun: string, eventId: string) =>
      validated(z.object({id:z.literal(uuid(eventId)),buyer:z.literal(buyerId),payout_run:z.literal(payoutRun),status:z.literal('SETTLED')}),
        await apiCall('POST', `/agriculture/buyer-arrears/${uuid(buyerId)}/settle/`, {period:uuid(payoutRun)})),

    getSeasonalTerms: (loanId: string) => apiCall<any>('GET', `/agriculture/loans/${uuid(loanId)}/seasonal-terms/`),
    setSeasonalTerms: (loanId: string, data: { harvest_date: string; grace_period_days: number; interest_handling: 'PAID_AT_BALLOON' | 'CAPITALIZED' }) =>
      apiCall<any>('POST', `/agriculture/loans/${uuid(loanId)}/seasonal-terms/`, data),

    getSeasonalWatchlist: () => listRows('/agriculture/seasonal-loans/watchlist/'),

    getAgroDealers: () => listRows('/agriculture/agro-dealers/'),
    createAgroDealer: (data: {
      name: string
      default_rail: 'BANK' | 'B2C'
      bank_name?: string
      bank_account_number?: string
      phone_number?: string
    }) => apiCall<any>('POST', '/agriculture/agro-dealers/', data),
    disburseToAgroDealer: async (loanId: string, data: { agro_dealer: string; rail: 'BANK' | 'B2C'; reference?: string }) => {
      if (data.rail === 'BANK' && !data.reference?.trim()) throw new Error('Enter the bank transfer reference.')
      return validated(z.object({loan:z.literal(loanId),agro_dealer:z.literal(uuid(data.agro_dealer)),rail:z.literal(data.rail)}),
        await apiCall('POST', `/agriculture/loans/${uuid(loanId)}/disburse-to-agro-dealer/`, data))
    },
  },

  transport: {
    getVehicles: () => listRows('/transport/vehicles/'),
    registerVehicle: (data: { membership: string; plate: string; vehicle_type?: 'PSV' | 'BODA' | 'OTHER'; make?: string; model?: string; acquisition_value: number }) =>
      apiCall<any>('POST', '/transport/vehicles/', data),

    getVehicle: (id: string) => apiCall<any>('GET', `/transport/vehicles/${uuid(id)}/`),

    addVehicleDocument: (id: string, documentType: string, file: File, expiresOn: string) => {
      const form = new FormData()
      form.append('document_type', documentType)
      form.append('file', file)
      form.append('expires_on', expiresOn)
      return apiCall<any>('POST', `/transport/vehicles/${uuid(id)}/documents/`, form)
    },

    groundVehicle: (id: string, reason: string) => apiCall<any>('POST', `/transport/vehicles/${uuid(id)}/ground/`, { reason }),
    reinstateVehicle: (id: string) => apiCall<any>('POST', `/transport/vehicles/${uuid(id)}/reinstate/`),

    getComplianceCalendar: () => apiCall<any>('GET', '/transport/compliance-calendar/'),
    getOperatorLicence: async () => {
      try {
        return await apiCall<{licence_number:string;issued_on:string|null;expires_on:string|null}>('GET','/transport/operator-licence/')
      } catch (error) {
        if ((error as {status?:number}).status === 404) return null
        throw error
      }
    },
    createOperatorLicence: (data: {licence_number:string;issued_on?:string;expires_on?:string}) => apiCall<any>('POST', '/transport/operator-licence/', data),

    getCrew: () => listRows('/transport/crew/'),
    registerCrew: (data: {
      full_name: string
      id_number: string
      role: 'DRIVER' | 'CONDUCTOR'
      membership?: string
      driving_licence_number?: string
      driving_licence_class?: string
      driving_licence_expiry?: string
      psv_badge_expiry?: string
    }) => apiCall<any>('POST', '/transport/crew/', data),
    addCrewDocument: (crewId: string, documentType: string, file: File, expiresOn?: string) => {
      const form = new FormData()
      form.append('document_type', documentType)
      form.append('file', file)
      if (expiresOn) form.append('expires_on', expiresOn)
      return apiCall<any>('POST', `/transport/crew/${uuid(crewId)}/documents/`, form)
    },

    getVehicleAssignments: (vehicleId: string) => listRows(`/transport/vehicles/${uuid(vehicleId)}/assignments/`),
    assignCrew: (vehicleId: string, data: { crew_member: string; role: 'DRIVER' | 'CONDUCTOR'; assigned_from?: string }) =>
      apiCall<any>('POST', `/transport/vehicles/${uuid(vehicleId)}/assignments/`, data),

    getRoutes: () => listRows('/transport/routes/'),
    createRoute: (data: {name:string;description?:string}) => apiCall<any>('POST', '/transport/routes/', data),
    getTermini: () => listRows('/transport/termini/'),
    createTerminus: (data: {route:number;name:string}) => apiCall<any>('POST', '/transport/termini/', data),

    setLevyProduct: (data: { savings_type: string }) => apiCall<any>('POST', '/transport/levy-products/', data),
    openLevyAccount: (vehicleId: string) =>
      apiCall<{ saving_id: string }>('POST', `/transport/vehicles/${uuid(vehicleId)}/levy-account/`),

    getDailyLevyReport: (params?: { vehicle?: string; route?: string; start_date?: string; end_date?: string }) =>
      apiCall<any>('GET', '/transport/levy/daily-report/', undefined, { params }),

    getShortCycleSchedulePreview: (loanId: string) =>
      apiCall<any>('GET', `/transport/loans/${uuid(loanId)}/schedule-preview/`),

    getBodaRiders: () => listRows('/transport/boda-riders/'),
    registerBodaRider: (data: FormData) => apiCall<any>('POST', '/transport/boda-riders/', data),
  },

  education: {
    getInstitutions: () => listRows('/education/institutions/'),
    registerInstitution: (data: {
      name: string
      code: string
      institution_type: 'SCHOOL' | 'COLLEGE' | 'UNIVERSITY'
      fees_bank_name?: string
      fees_bank_account_number?: string
      fees_paybill_number?: string
    }) => apiCall<any>('POST', '/education/institutions/', data),

    getAcademicTerms: (institutionId?: string) =>
      listRows('/education/academic-terms/', institutionId ? { institution: institutionId } : undefined),
    createAcademicTerm: (data: { institution?: string; year: number; term_number: number; opens: string; closes: string }) =>
      apiCall<any>('POST', '/education/academic-terms/', data),

    getTermFeeTerms: (loanId: string) => apiCall<any>('GET', `/education/loans/${uuid(loanId)}/term-fee-terms/`),
    setTermFeeTerms: (loanId: string, data: { institution: string; academic_terms: string[]; billed_per_term?: boolean }) =>
      apiCall<any>('POST', `/education/loans/${uuid(loanId)}/term-fee-terms/`, data),

    disburseToInstitution: (loanId: string, data?: { academic_term?: string; reference?: string }) =>
      apiCall<any>('POST', `/education/loans/${uuid(loanId)}/disburse-to-institution/`, data),

    getBursaryFundConfig: () => apiCall<any>('GET', '/education/bursary-fund/config/'),
    updateBursaryFundConfig: (data: { eligibility_criteria: Record<string, string | number> }) =>
      apiCall<any>('POST', '/education/bursary-fund/config/', data),
    contributeToBursaryFund: (data: { amount: number; reference?: string }) =>
      apiCall<any>('POST', '/education/bursary-fund/contribute/', data),

    getBursaryApplications: (membershipId?: string) =>
      listRows('/education/bursary-applications/', membershipId ? { membership: membershipId } : undefined),
    submitBursaryApplication: (data: {
      membership: string
      dependant_name: string
      dependant_relationship: string
      dependant_institution_name?: string
      household_income_monthly: number | string
      dependents_in_school: number
      requested_amount: number | string
    }) => {
      const body = z.object({
        membership:z.string().uuid(),dependant_name:z.string().trim().min(1).max(200),
        dependant_relationship:z.string().trim().min(1).max(100),dependant_institution_name:z.string().trim().max(200).optional(),
        household_income_monthly:z.string().regex(/^\d{1,12}(?:\.\d{1,2})?$/),
        dependents_in_school:z.number().int().min(0).max(32767),
        requested_amount:z.string().regex(/^\d{1,12}(?:\.\d{1,2})?$/).refine(value=>Number(value)>0),
      }).parse({...data,household_income_monthly:String(data.household_income_monthly),requested_amount:String(data.requested_amount)})
      return apiCall('POST','/education/bursary-applications/',body,{responseSchema:z.object({
        id:z.string().uuid(),membership:z.literal(body.membership),status:z.literal('SUBMITTED'),
      })})
    },
    reviewBursaryApplication: (id: string, data: { notes?: string; award_amount?: number }) =>
      apiCall<any>('POST', `/education/bursary-applications/${uuid(id)}/review/`, data),
    awardBursaryApplication: (id: string, data?: { award_amount?: number; override_reason?: string }) =>
      apiCall<any>('POST', `/education/bursary-applications/${uuid(id)}/award/`, data),

    getDeviceAssets: () => listRows('/education/device-assets/'),
    getParentsAssociationGroups: () => listRows('/education/parents-association/groups/'),
    createParentsAssociationGroup: (data: { name: string; owner_membership: string; savings_type: string }) =>
      apiCall<any>('POST', '/education/parents-association/groups/', data),
    addParentsAssociationMember: (groupId: string, data: { membership: string }) =>
      apiCall<any>('POST', `/education/parents-association/groups/${uuid(groupId)}/members/`, data),
  },

  // ─── P29 HEALTHCARE SECTOR PACK ─────────────────────────────────────────────

  healthcare: {
    getFacilities: () => listRows('/healthcare/facilities/'),
    // HealthFacilityListCreateView.post reads name/code straight off
    // request.data to create the underlying checkoff.Employer (same shape
    // as education.registerInstitution) — facility_type is the one field
    // the serializer itself validates, and is required (no default).
    registerFacility: (data: { name: string; code: string; facility_type: 'HOSPITAL' | 'CLINIC' | 'PHARMACY' }) =>
      apiCall<any>('POST', '/healthcare/facilities/', data),

    getFastTrackDisbursements: (params?: { met_sla?: boolean }) =>
      listRows('/healthcare/fast-track-disbursements/', params),

    getTrainingProviders: () => listRows('/healthcare/training-providers/'),
    registerTrainingProvider: (data: { name: string; bank_name?: string; bank_account_number?: string; is_active?: boolean }) =>
      apiCall<any>('POST', '/healthcare/training-providers/', data),

    getCpdTerms: (loanId: string) => apiCall<any>('GET', `/healthcare/loans/${uuid(loanId)}/cpd-terms/`),
    setCpdTerms: (loanId: string, data: { training_provider: string; course_name?: string }) =>
      apiCall<any>('POST', `/healthcare/loans/${uuid(loanId)}/cpd-terms/`, data),

    disburseToTrainingProvider: (loanId: string, data?: { reference?: string }) =>
      apiCall<any>('POST', `/healthcare/loans/${uuid(loanId)}/disburse-to-training-provider/`, data),

    getEquipmentAssets: () => listRows('/healthcare/equipment-assets/'),
    getLocumIncomeCeiling: (membershipId: string) =>
      apiCall<any>('GET', `/healthcare/locum-income-ceiling/${uuid(membershipId)}/`),

    getEmergencyBosaReleases: (params?: { reported?: boolean }) =>
      listRows('/healthcare/emergency-bosa-releases/', params),

    // evidence (e.g. a hospital admission letter) is a required upload —
    // the backend's FileField has no blank=True, so this must go as
    // multipart, not plain JSON.
    submitEmergencyBosaRelease: (data: { membership: string; saving: string; amount: number; description: string; evidence: File }) => {
      const form = new FormData()
      form.append('membership', uuid(data.membership))
      form.append('saving', uuid(data.saving))
      form.append('amount', String(data.amount))
      form.append('description', data.description)
      form.append('evidence', data.evidence)
      return apiCall<any>('POST', '/healthcare/emergency-bosa-releases/', form)
    },

    requestApprovalEmergencyBosaRelease: async (id: string, verificationCode?: string) =>
      validated(z.union([
        z.object({status:z.literal('PENDING'),approval_request_id:z.string().uuid()}),
        z.object({status:z.literal('RELEASED'),release_id:z.literal(id),withdrawal_reference:z.string().nullish()}),
      ]), await apiCall('POST', `/healthcare/emergency-bosa-releases/${uuid(id)}/request-approval/`, verificationCode ? { verification_code: verificationCode } : undefined)),

    reportToBoardEmergencyBosaRelease: (id: string) =>
      apiCall<any>('POST', `/healthcare/emergency-bosa-releases/${uuid(id)}/report-to-board/`),
  },

  // ─── P30 GOVERNMENT SECTOR PACK ─────────────────────────────────────────────

  government: {
    getEmployers: () => listRows('/government/employers/'),
    createEmployer: (data: { name: string; code: string; level: 'NATIONAL' | 'COUNTY' | 'AGENCY' | 'PARASTATAL' | 'OTHER'; payroll_system?: 'IPPD' | 'GPRS' | 'COUNTY' | 'OTHER' }) =>
      apiCall<any>('POST', '/government/employers/', data),
    // GovernmentEmployer's own PK is a plain integer (not a UUID like every
    // other sector-pack model here) despite the backend's URL using a <uuid:>
    // converter on the detail route — don't validate this id as a UUID.
    getEmployer: (id: string | number) => apiCall<any>('GET', `/government/employers/${id}/`),

    getDutyStations: (membershipId: string) =>
      apiCall<{ kyc_refresh_due: boolean; records: any[] }>('GET', `/government/members/${uuid(membershipId)}/duty-stations/`),
    addDutyStation: (membershipId: string, data: { station: string; department?: string; job_title?: string; effective_date?: string }) =>
      apiCall<any>('POST', `/government/members/${uuid(membershipId)}/duty-stations/`, data),

    getKycRefreshDue: () => apiCall<Array<{ membership_id: string; member_number: unknown; station: string; effective_date: string }>>('GET', '/government/kyc-refresh-due/'),

    getPensionRecords: (membershipId: string) => listRows(`/government/members/${uuid(membershipId)}/pension-records/`),
    submitPensionRecord: (membershipId: string, data: { retirement_date: string; document: File }) => {
      const form = new FormData()
      form.append('retirement_date', data.retirement_date)
      form.append('document', data.document)
      return apiCall<any>('POST', `/government/members/${uuid(membershipId)}/pension-records/`, form)
    },
    // Plain single-officer actions, deliberately not maker-checker — the same
    // admin can submit and verify/reject the same record.
    verifyPensionRecord: (id: string) => apiCall<any>('POST', `/government/pension-records/${uuid(id)}/verify/`),
    rejectPensionRecord: (id: string, reason: string) => apiCall<any>('POST', `/government/pension-records/${uuid(id)}/reject/`, { reason }),
  },

  // ─── P31 TECHNOLOGY SECTOR PACK ─────────────────────────────────────────────

  technology: {
    // 404 means the member has no approved P25 income verification yet —
    // route to the existing /lending/ income-verification flow, not an error.
    getVariableIncomeCeiling: (membershipId: string) => apiCall<any>('GET', `/technology/variable-income-ceiling/${uuid(membershipId)}/`),

    getRemoteEmployerVerifications: (membershipId: string) =>
      listRows(`/technology/members/${uuid(membershipId)}/remote-employer-verifications/`),
    createRemoteEmployerVerification: (membershipId: string, data: { employer_name: string; employer_country: string }) =>
      apiCall<any>('POST', `/technology/members/${uuid(membershipId)}/remote-employer-verifications/`, data),

    uploadRemoteEmployerVerificationDocument: (verificationId: string, kind: 'EMPLOYMENT_CONTRACT' | 'PAY_EVIDENCE' | 'EMPLOYER_ID_OR_REGISTRATION' | 'OTHER', file: File) => {
      const form = new FormData()
      form.append('kind', kind)
      form.append('file', file)
      return apiCall('POST', `/technology/remote-employer-verifications/${uuid(verificationId)}/documents/`, form, { responseSchema:z.object({id:z.string().uuid(),verification:z.literal(verificationId),kind:z.literal(kind)}) })
    },

    // 403 REVIEWER_NOT_INDEPENDENT / 400 DOCUMENT_REQUIRED — independent-
    // reviewer four-eyes check enforced in the engine, not /approvals/.
    approveRemoteEmployerVerification: (id: string, notes?: string) =>
      apiCall('POST', `/technology/remote-employer-verifications/${uuid(id)}/approve/`, { notes: notes?.trim() }, {responseSchema:z.object({id:z.literal(id),status:z.literal('APPROVED')})}),
    rejectRemoteEmployerVerification: (id: string, notes: string) =>
      apiCall('POST', `/technology/remote-employer-verifications/${uuid(id)}/reject/`, { notes: notes?.trim() }, {responseSchema:z.object({id:z.literal(id),status:z.literal('REJECTED')})}),

    getDeviceAssets: () => listRows('/technology/device-assets/'),
  },

  // ─── P32 FINANCE SECTOR PACK ────────────────────────────────────────────────

  finance: {
    getInvestmentProducts: () => listRows('/finance/investment-products/'),
    createInvestmentProduct: (data: { name: string; lock_in_months: number; preferential_rate: number; early_withdrawal_penalty_percent: number; is_active?: boolean }) =>
      apiCall<any>('POST', '/finance/investment-products/', data),

    getInvestmentSubscriptions: (membershipId: string) =>
      listRows(`/finance/members/${uuid(membershipId)}/investment-subscriptions/`),
    createInvestmentSubscription: (membershipId: string, data: { investment_product_id: string; principal_amount: number }) =>
      apiCall<any>('POST', `/finance/members/${uuid(membershipId)}/investment-subscriptions/`, { ...data, investment_product_id: uuid(data.investment_product_id) }),

    // Always full-balance, never partial — no body. Two-step async withdrawal:
    // this only places a B2C hold (status -> WITHDRAWAL_PENDING); a separate
    // confirm-withdrawal/ call actually closes it out (not auto-wired to the
    // B2C callback yet).
    withdrawInvestmentSubscription: (id: string) =>
      apiCall('POST', `/finance/investment-subscriptions/${uuid(id)}/withdraw/`, undefined, { responseSchema:z.object({
        subscription:z.object({id:z.literal(id),status:z.literal('WITHDRAWAL_PENDING')}),payout:z.unknown(),
      }) }),
    confirmWithdrawInvestmentSubscription: (id: string) =>
      apiCall('POST', `/finance/investment-subscriptions/${uuid(id)}/confirm-withdrawal/`, undefined, {responseSchema:z.object({id:z.literal(id),status:z.literal('CLOSED')})}),
    // F-31: what happens when the term ends (the member's instruction).
    setInvestmentMaturity: (id: string, on_maturity: 'HOLD' | 'ROLL_OVER' | 'PAY_TO_FOSA') =>
      apiCall('POST', `/finance/investment-subscriptions/${uuid(id)}/maturity/`, { on_maturity }, {
        responseSchema: z.object({ id: z.literal(id), on_maturity: z.literal(on_maturity) }) }),

    getGroupSubaccounts: () => listRows('/finance/group-subaccounts/'),
    createGroupSubaccount: (data: { name: string; signer_membership_ids: string[]; required_signatures: number }) =>
      apiCall<any>('POST', '/finance/group-subaccounts/', data),
    getGroupSubaccount: (id: string) => apiCall<any>('GET', `/finance/group-subaccounts/${uuid(id)}/`),
    depositGroupSubaccount: (id: string, amount: string | number) =>
      apiCall('POST', `/finance/group-subaccounts/${uuid(id)}/deposits/`, { amount:assetAmount.parse(String(amount)) }, {responseSchema:z.object({id:z.literal(id),balance:decimal})}),
    // required_signatures means signatures from signers OTHER than the
    // initiator (the framework's own self-approval block already counts the
    // initiator as signature #1) — fail-closed, ActionType.GROUP_SUBACCOUNT_WITHDRAWAL,
    // decided through the generic /approvals/ endpoints with no platform-staff bypass.
    withdrawGroupSubaccount: (id: string, amount: string | number) =>
      apiCall<{approval_request_id:string;status:'PENDING'}|{group_subaccount_id:string;amount:number;balance_after:number}>('POST', `/finance/group-subaccounts/${uuid(id)}/withdrawals/`, { amount:assetAmount.parse(String(amount)) }, {responseSchema:z.union([
        z.object({approval_request_id:z.string().uuid(),status:z.literal('PENDING')}),
        z.object({group_subaccount_id:z.literal(id),amount:decimal,balance_after:decimal}),
      ])}),

    // sacco_treasury_context is informational only — never blend it into the
    // member's own growth figure. growth_percent and sacco_treasury_context
    // can both come back null.
    getGrowthStatement: (membershipId: string) => apiCall<any>('GET', `/finance/members/${uuid(membershipId)}/growth-statement/`),

    getProfessionalVerifications: (membershipId: string) =>
      listRows(`/finance/members/${uuid(membershipId)}/professional-verifications/`),
    createProfessionalVerification: (membershipId: string, data: { employer_name: string; licensed_institution_name?: string }) =>
      apiCall<any>('POST', `/finance/members/${uuid(membershipId)}/professional-verifications/`, data),
    uploadProfessionalVerificationDocument: (id: string, file: File) => {
      const form = new FormData()
      form.append('file', file)
      return apiCall<any>('POST', `/finance/professional-verifications/${uuid(id)}/documents/`, form)
    },
    // Never wired into KYC or loan eligibility — supporting evidence only.
    // Same independent-reviewer four-eyes rule as technology's remote-employer queue.
    verifyProfessionalVerification: (id: string) => apiCall<any>('POST', `/finance/professional-verifications/${uuid(id)}/verify/`),
    rejectProfessionalVerification: (id: string, reason: string) =>
      apiCall<any>('POST', `/finance/professional-verifications/${uuid(id)}/reject/`, { reason }),
  },

  // ─── P33 RETAIL SECTOR PACK ─────────────────────────────────────────────────

  retail: {
    getAgents: () => listRows('/retail/agents/'),
    createAgent: (data: { user: string; is_active?: boolean }) => apiCall<any>('POST', '/retail/agents/', data),

    getCollections: (agentId: string, businessDate?: string) =>
      listRows(`/retail/agents/${uuid(agentId)}/collections/`, businessDate ? { business_date: businessDate } : undefined),
    recordCollection: (agentId: string, data: { membership: string; amount: number; business_date?: string }) =>
      apiCall<any>('POST', `/retail/agents/${uuid(agentId)}/collections/`, data),

    getReconciliations: (agentId: string) => listRows(`/retail/agents/${uuid(agentId)}/reconciliations/`),
    // Always posts a float-clearing journal entry, even on a mismatch — a
    // variance is only ever flagged (status=BREAK), never auto-corrected.
    recordReconciliation: (agentId: string, data: { business_date: string; amount_banked: number; bank_reference?: string }) =>
      apiCall<any>('POST', `/retail/agents/${uuid(agentId)}/reconciliations/`, data),
    // No money moves — this only records an admin's explanation of a break.
    resolveReconciliation: (reconciliationId: string, notes: string) =>
      apiCall<any>('POST', `/retail/reconciliations/${uuid(reconciliationId)}/resolve/`, { notes }),

    // Reference data only — never used for collateral or agent-routing.
    getMarketStall: (membershipId: string) => apiCall<any>('GET', `/retail/members/${uuid(membershipId)}/market-stall/`),
    setMarketStall: (membershipId: string, data: { market_name: string; county?: string; stall_number?: string }) =>
      apiCall<any>('POST', `/retail/members/${uuid(membershipId)}/market-stall/`, data),

    getTableBankingGroups: () => listRows('/retail/table-banking-groups/'),
    createTableBankingGroup: (data: { name: string; member_memberships: string[] }) =>
      apiCall<any>('POST', '/retail/table-banking-groups/', data),
    getTableBankingGroup: (id: string) => apiCall<any>('GET', `/retail/table-banking-groups/${uuid(id)}/`),

    // Schedule tracking only — no pooled fund, no payout posting anywhere in
    // this flow. "Whose turn is next" is a deterministic round-robin derivable
    // client-side from each member's rotation_position.
    getRotationCycles: (groupId: string) => listRows(`/retail/table-banking-groups/${uuid(groupId)}/rotation/`),
    createRotationCycle: (groupId: string, scheduledDate: string) =>
      apiCall<any>('POST', `/retail/table-banking-groups/${uuid(groupId)}/rotation/`, { scheduled_date: scheduledDate }),
    completeRotationCycle: (groupId: string, cycleId: string, notes?: string) =>
      apiCall<any>('POST', `/retail/table-banking-groups/${uuid(groupId)}/rotation/${uuid(cycleId)}/complete/`, { notes }),

    attachGroupToLoan: (loanId: string, groupId: string) =>
      apiCall<any>('POST', `/retail/loans/${uuid(loanId)}/attach-group/`, { group: groupId }),
    // Requires a documented collection-contact attempt on the borrower first,
    // or a 400. Always fail-closed, ActionType.TABLE_BANKING_GROUP_RECOVERY.
    requestGroupRecovery: (loanId: string, requestedAmount: number) =>
      apiCall<any>('POST', `/retail/loans/${uuid(loanId)}/group-recovery/`, { requested_amount: requestedAmount }),
    getGroupRecoveryCase: (caseId: string) => apiCall<any>('GET', `/retail/group-recovery-cases/${uuid(caseId)}/`),

    getSupplierInvoices: (membershipId?: string) =>
      listRows('/retail/supplier-invoices/', membershipId ? { membership: membershipId } : undefined),
    createSupplierInvoice: (data: { membership: string; buyer_name: string; invoice_number: string; invoice_amount: number; due_date: string }) =>
      apiCall<any>('POST', '/retail/supplier-invoices/', data),
    // "Verified" is a manual officer sign-off only — no real supplier/buyer integration.
    verifySupplierInvoice: (id: string) => apiCall<any>('POST', `/retail/supplier-invoices/${uuid(id)}/verify/`),
    advanceSupplierInvoice: (id: string, data: { advance_amount: string | number; rail: 'FOSA' | 'BOSA' | 'MPESA' }) =>
      apiCall<z.output<typeof advanceSchema>>('POST', `/retail/supplier-invoices/${uuid(id)}/advance/`, {...data,advance_amount:retailAmount.parse(String(data.advance_amount))},
        {responseSchema:advanceSchema.refine(a=>a.invoice===id && a.status==='ACTIVE')}),
    repayInvoiceAdvance: (id: string, data: { amount: string | number; reference?: string }) =>
      apiCall<z.output<typeof advanceSchema>>('POST', `/retail/invoice-advances/${uuid(id)}/repayment/`, {...data,amount:retailAmount.parse(String(data.amount))},
        {responseSchema:advanceSchema.refine(a=>a.id===id && a.status!=='WRITTEN_OFF')}),
  },

  // ─── P34 TREASURY & INVESTMENTS REGISTER (cross-sector) ────────────────────

  treasury: {
    getCounterparties: () => listRows('/treasury/counterparties/'),
    createCounterparty: (data: { name: string; counterparty_type: 'BANK' | 'GOVERNMENT' | 'SACCO_OR_UNION' | 'COMPANY' | 'OTHER'; is_active?: boolean }) =>
      apiCall<any>('POST', '/treasury/counterparties/', data),

    getInvestments: (params?: { asset_class?: string; status?: string }) =>
      listRows('/treasury/investments/', params),
    getInvestment: (id: string) => apiCall<any>('GET', `/treasury/investments/${uuid(id)}/`),
    // maturity_date is required for every asset class except SHARES/PROPERTY,
    // which must omit it — enforced both server-side and here.
    createInvestment: (data: { counterparty: string; asset_class: 'FIXED_DEPOSIT' | 'TREASURY_BILL' | 'TREASURY_BOND' | 'COOP_UNION_DEPOSIT' | 'SHARES' | 'PROPERTY'; principal_amount: number; annual_rate: number; start_date: string; maturity_date?: string }) =>
      apiCall<any>('POST', '/treasury/investments/', data),

    // Idempotent per period-end — a duplicate period_end is rejected (400).
    accrueInvestment: (id: string, data: { period_start: string; period_end: string }) =>
      apiCall<any>('POST', `/treasury/investments/${uuid(id)}/accrue/`, data),
    matureInvestment: (id: string, data: { matured_on: string; actual_proceeds: number }) =>
      apiCall<any>('POST', `/treasury/investments/${uuid(id)}/mature/`, data),
    // Not actually restricted to SHARES/PROPERTY at the API level, despite the conceptual framing.
    disposeInvestment: (id: string, data: { disposed_on: string; proceeds: number }) =>
      apiCall<any>('POST', `/treasury/investments/${uuid(id)}/dispose/`, data),

    getYieldReport: (asOf?: string) => apiCall<any>('GET', '/treasury/yield-report/', undefined, { params: asOf ? { as_of: asOf } : undefined }),
    // Based only on ACTIVE principal (deliberately excludes accrued income).
    getConcentration: () => apiCall<any>('GET', '/treasury/concentration/'),
  },

  // ─── P35 WELFARE / BENEVOLENT FUND (cross-sector) ───────────────────────────

  welfare: {
    getConfig: () => apiCall<any>('GET', '/welfare/config/'),
    updateConfig: (data: { mode?: 'DISCRETIONARY' | 'INSURER_BACKED'; is_lendable?: boolean; lendability_by_law_reference?: string; partner_insurer?: string; mandatory_contribution_amount?: number | null }) =>
      apiCall<any>('POST', '/welfare/config/', data),

    getContributions: () => listRows('/welfare/contributions/'),
    // Omit `membership` for a SACCO-level top-up, not tied to one member.
    // C2B and check-off contributions post themselves — this is read + manual-transfer only.
    recordContribution: (data: { membership?: string; amount: number; reference?: string }) =>
      apiCall<any>('POST', '/welfare/contributions/', data),

    // Every response includes a computed `disclaimer` field — always render
    // it next to indicative_amount, never show that figure as a promise.
    getBenefitSchedule: () => listRows('/welfare/benefit-schedule/'),
    createBenefitScheduleItem: (data: { beneficiary_category: 'SELF' | 'SPOUSE' | 'CHILD' | 'PARENT' | 'OTHER'; indicative_amount: number; notes?: string }) =>
      apiCall<any>('POST', '/welfare/benefit-schedule/', data),

    getClaims: (status?: string) => listRows('/welfare/claims/', status ? { status } : undefined),
    getClaim: (id: string) => apiCall<any>('GET', `/welfare/claims/${uuid(id)}/`),
    createClaim: (data: { membership: string; beneficiary_name: string; beneficiary_relationship: 'SELF' | 'SPOUSE' | 'CHILD' | 'PARENT' | 'OTHER'; claim_type: string; requested_amount: number }) =>
      apiCall<any>('POST', '/welfare/claims/', data),

    uploadClaimDocument: (claimId: string, documentType: 'DEATH_CERTIFICATE' | 'MEDICAL_REPORT' | 'ID_COPY' | 'HARDSHIP_EVIDENCE' | 'OTHER', file: File) => {
      const form = new FormData()
      form.append('document_type', documentType)
      form.append('file', file)
      return apiCall<any>('POST', `/welfare/claims/${uuid(claimId)}/documents/`, form)
    },
    // "At least one verified document" is the whole gate — not a claim-type-specific checklist.
    verifyClaimDocument: (claimId: string, docId: string) =>
      apiCall<any>('POST', `/welfare/claims/${uuid(claimId)}/documents/${uuid(docId)}/verify/`),

    // DISCRETIONARY mode only. Hardcoded to require exactly 2 approvals,
    // always fail-closed (ActionType.WELFARE_CLAIM_PAYOUT). IMPORTANT: a
    // rejection is never mirrored onto WelfareClaim.status (it stays
    // PENDING_APPROVAL forever) — the caller must cross-check the linked
    // approval request's own status via the /approvals/ endpoints to detect
    // a rejection.
    submitClaimForApproval: (claimId: string, approvedAmount?: number) =>
      apiCall<any>('POST', `/welfare/claims/${uuid(claimId)}/submit-for-approval/`, approvedAmount !== undefined ? { approved_amount: approvedAmount } : {}),

    // INSURER_BACKED mode only. Never moves money or posts to the ledger —
    // a pure admin-recorded status mirror. Setting status to exactly "PAID"
    // (case-insensitive) is the only thing that flips the claim to PAID.
    setClaimInsurerStatus: (claimId: string, data: { status: string; reference?: string }) =>
      apiCall<any>('POST', `/welfare/claims/${uuid(claimId)}/insurer-status/`, data),

    getSolvencyReport: (params?: { as_of?: string; window_months?: number }) =>
      apiCall<any>('GET', '/welfare/solvency-report/', undefined, { params }),

    getPartnerInsurers: () => listRows('/welfare/partner-insurers/'),
    createPartnerInsurer: (data: { name: string; ira_license_number: string; contact_phone?: string; contact_email?: string; is_active?: boolean }) =>
      apiCall<any>('POST', '/welfare/partner-insurers/', data),

    // A real bank transfer (never B2C/phone) — a bare journal entry debiting the fund and crediting bank.
    createPremiumRemittance: (data: { amount: number; reference?: string }) =>
      apiCall<any>('POST', '/welfare/premium-remittances/', data),
  },

  // ─── P36 CREDIT SCORE, REPAYMENT PASSPORT & CRB SUBMISSION FILE (cross-sector) ─
  // Admin endpoints here use IsSaccoAdmin, NOT IsSaccoAdminOrSuperAdmin — a pure
  // platform superadmin with no SACCO_ADMIN role anywhere gets a plain 403.

  creditbureau: {
    computeCreditScore: (membershipId: string) => apiCall<any>('POST', `/creditbureau/credit-scores/${uuid(membershipId)}/compute/`),
    // {latest, history} wrapper — latest is null if none has ever been computed.
    getCreditScore: (membershipId: string) => apiCall<{ latest: any | null; history: any[] }>('GET', `/creditbureau/credit-scores/${uuid(membershipId)}/`),
    // Creates a new review row every time — history, never an overwritten field.
    reviewCreditScore: (scoreId: string, data: { decision: 'CONFIRMED' | 'OVERRIDDEN'; override_band?: 'A' | 'B' | 'C' | 'D' | 'E'; reason: string }) =>
      apiCall<any>('POST', `/creditbureau/credit-scores/${uuid(scoreId)}/review/`, data),

    // Member self-service. IsAuthenticated only. Idempotent while one is
    // already open (SUBMITTED/UNDER_REVIEW) — a second call returns the
    // existing request at 200 rather than creating a duplicate.
    requestCreditScoreExplanation: (scoreId: string, memberStatement?: string) =>
      apiCall<any>('POST', `/creditbureau/credit-scores/${uuid(scoreId)}/explanation-requests/`, { member_statement: memberStatement }),
    openExplanations: async () => z.array(z.object({
      id:z.string().uuid(), member_number:z.string(), member_name:z.string(), member_statement:z.string().nullish(),
      band:z.string(), status:z.enum(['SUBMITTED','UNDER_REVIEW']),
    })).parse(await listRows('/creditbureau/explanation-requests/',{status:'SUBMITTED,UNDER_REVIEW'},uuid(getSaccoId() ?? ''))),

    resolveCreditScoreExplanation: (id: string, data: { status?: 'SUBMITTED' | 'UNDER_REVIEW' | 'RESOLVED'; resolution_notes?: string }) =>
      apiCall<any>('PATCH', `/creditbureau/explanation-requests/${uuid(id)}/`, data),

    // Member self-service (issue/revoke). `token` is re-derived fresh on every
    // read — null whenever the passport is currently invalid (revoked/expired).
    getRepaymentPassports: () => listRows('/creditbureau/repayment-passports/'),
    // Requires fresh, active per-recipient consent already on file — build the
    // consent-capture screen first, or this 403s with error_code CONSENT_REQUIRED.
    issueRepaymentPassport: (data: { membership_id: string; recipient_sacco_id: string }) =>
      apiCall<any>('POST', '/creditbureau/repayment-passports/', data),
    // Idempotent — revoking an already-revoked passport is a safe no-op, same 200 either way.
    revokeRepaymentPassport: (id: string) => apiCall<any>('POST', `/creditbureau/repayment-passports/${uuid(id)}/revoke/`),

    // Admin-only, the deliberate cross-tenant exception — every call writes a
    // DataConsentLog + SystemAuditLog entry. recipient_sacco_id only needed
    // when the calling admin has no standing tenant context (platform staff).
    verifyRepaymentPassport: (data: { token: string; recipient_sacco_id?: string }) =>
      apiCall<{ valid: true; claims: any; model_version: string; issued_at: string; expires_at: string }>('POST', '/creditbureau/repayment-passports/verify/', data),

    getSubmissionBatches: () => listRows('/creditbureau/submission-batches/'),
    // template_code defaults to the one seeded sample template (metropol_submission_v1).
    createSubmissionBatch: (data: { period: string; template_code?: string }) =>
      apiCall<any>('POST', '/creditbureau/submission-batches/', data),
    // Raw CSV download (Content-Disposition: attachment), not the standard JSON envelope.
    exportSubmissionBatch: (id: string) =>
      axiosInstance.get(`/creditbureau/submission-batches/${uuid(id)}/export/`, { responseType: 'blob' }).then((r) => r.data as Blob),

    getListingDisputes: () => listRows('/creditbureau/listing-disputes/'),
    // Member self-service — the real create path is listing-disputes/raise/,
    // not bare listing-disputes/ (that's the admin GET-only queue).
    raiseListingDispute: (data: { membership_id: string; loan_id?: string; submission_entry_id?: string; member_statement?: string }) =>
      apiCall<any>('POST', '/creditbureau/listing-disputes/raise/', data),
    resolveListingDispute: (id: string, data: { status: 'UNDER_REVIEW' | 'UPHELD' | 'REJECTED'; officer_notes?: string }) =>
      apiCall<any>('PATCH', `/creditbureau/listing-disputes/${uuid(id)}/`, data),
  },

  // ─── P12c RATIBA STANDING ORDERS (member-facing, self-scoped) ──────────────

  standingOrders: {
    // Which of the member's own payment targets (loan/savings aliases) can
    // take a standing order right now, and whether STANDING_ORDER consent is
    // on file for each — check consent_status before letting them submit;
    // creating one without consent 400s with error_code NO_CONSENT.
    getEligibleTargets: () =>
      apiCall<Array<{
        alias_id: string
        alias: string
        target_type: string
        sacco: string
        consent_status: 'active' | 'outdated' | 'withdrawn' | 'never_given'
      }>>('GET', '/payments/standing-orders/eligible-targets/'),

    getOrders: () => listRows('/payments/standing-orders/'),

    getOrder: (orderId: string) => apiCall<any>('GET', `/payments/standing-orders/${uuid(orderId)}/`),

    // Idempotency-Key is required by StandingOrderListCreateView — generate
    // it once per real submission with generateIdempotencyKey() and reuse
    // that same value across retries of the same attempt, so a network
    // retry replays the original order instead of creating a duplicate.
    createOrder: (
      data: { target_alias_id: string; name: string; frequency: 'WEEKLY' | 'MONTHLY'; amount: number; start_date: string; end_date: string },
      idempotencyKey: string
    ) => apiCall<any>('POST', '/payments/standing-orders/', data, { idempotencyKey }),

    cancelOrder: (orderId: string) => apiCall<any>('POST', `/payments/standing-orders/${uuid(orderId)}/cancel/`),

    getReconciliation: (orderId: string) => apiCall<any>('GET', `/payments/standing-orders/${uuid(orderId)}/reconciliation/`),
  },

  // ─── P12d BILL MANAGER (sacco-admin facing) ────────────────────────────────
  //
  // NOTE: creating an invoice needs a PaymentAlias id for the member's
  // target (SingleInvoiceSerializer/BulkInvoiceRowSerializer's alias_id is
  // a UUID), but there is no admin-facing endpoint anywhere that lists a
  // member's PaymentAlias rows or exposes their ids — AdminMemberDetailSerializer.
  // get_savings_breakdown/get_active_loans never includes one, and
  // /services/savings/ (SavingListView) is self-scoped to the calling user,
  // not usable by an admin either. Until a backend endpoint exposes this
  // (even just adding each alias's id to the member-detail response would
  // do it), invoice creation has no way to populate alias_id from this app.

  billManager: {
    optIn: () => apiCall<{ bill_manager_enabled: boolean }>('POST', '/payments/bill-manager/optin/'),

    getInvoices: () => apiCall<Array<{
      id: string
      invoice_number: string
      amount: string
      due_date: string
      status: string
      failure_reason: string
      paid_at: string | null
    }>>('GET', '/payments/bill-manager/invoices/'),

    createInvoice: (data: { alias_id: string; amount: number; due_date: string }) =>
      apiCall<any>('POST', '/payments/bill-manager/invoices/single/', data),

    createBulkInvoices: (rows: Array<{ alias_id: string; amount: number; due_date: string }>) =>
      apiCall<any>('POST', '/payments/bill-manager/invoices/bulk/', { rows }),
  },

  // ─── P40 TENANT-CONFIGURABLE ADMIN ROLES (RBAC) ────────────────────────────
  //
  // Every write here can come back either applied immediately (the full
  // object) or queued for maker-checker (a submit_approval_request 202
  // payload, same shape as every other maker-checker action in this
  // codebase) depending on adminroles.role_ops.requires_approval — callers
  // should treat a response with no `id`/`permissions` as "submitted for
  // approval" rather than assuming failure.
  //
  // NOTE: SaccoAdminRoleAssignmentCreateSerializer.target_user_id is a raw
  // user UUID, and there is no admin-facing endpoint anywhere that lists a
  // SACCO's own admin staff with their user ids (the legacy
  // saccomanagement.Role assign/revoke/list views are all IsSuperAdmin-only,
  // platform-side) — same shape of gap as Bill Manager's PaymentAlias
  // lookup. Assigning a role needs that id entered directly for now.

  adminRoles: {
    getPermissionCatalog: () =>
      apiCall<{ categories: Array<{ category: string; permissions: Array<{ code: string; label: string; category: string; sensitivity: string; screen?: string | null; description: string }> }> }>(
        'GET', '/saccoadmin/permissions/'
      ),

    templates: async () => z.array(z.object({
      code: z.string(), name: z.string(), description: z.string(), permissions: z.array(z.string()),
      usual_scope: z.enum(['ORGANISATION', 'REGION', 'BRANCHES']),
    })).parse(await listRows<unknown>('/saccoadmin/role-templates/')),
    fromTemplate: (code: string, name: string) => apiCall<{id?:string; approval_request_id?:string}>('POST','/saccoadmin/roles/', {
      from_template: z.string().trim().min(1).parse(code), name: z.string().trim().min(1).parse(name),
    }),
    getRoles: () => listRows('/saccoadmin/roles/'),

    getRole: (id: string) => apiCall<any>('GET', `/saccoadmin/roles/${uuid(id)}/`),

    createRole: (data: { name: string; description?: string; permission_codes: string[] }) =>
      apiCall<any>('POST', '/saccoadmin/roles/', data),

    updateRole: (id: string, data: { name?: string; description?: string; permission_codes: string[] }) =>
      apiCall<any>('PATCH', `/saccoadmin/roles/${uuid(id)}/`, data),

    // force=true only has any effect for a platform SUPER_ADMIN overriding
    // the "last ADMIN_ACCESS_MANAGE holder" lockout (409 otherwise).
    deleteRole: (id: string, force?: boolean) =>
      apiCall<void>('DELETE', `/saccoadmin/roles/${uuid(id)}/`, undefined, { params: force ? { force: 'true' } : undefined }),

    getAssignments: () => listRows('/saccoadmin/assignments/'),

    createAssignment: (data: { target_user_id: string; role_id: string }) =>
      apiCall<any>('POST', '/saccoadmin/assignments/', data),

    revokeAssignment: (id: string, force?: boolean) =>
      apiCall<void>('DELETE', `/saccoadmin/assignments/${uuid(id)}/`, undefined, { params: force ? { force: 'true' } : undefined }),
  },

  // ─── P18 MIGRATION TOOLKIT (platform/super-admin facing) ───────────────────
  //
  // Onboards a brand-new, still-empty SACCO's historical data in bulk —
  // not SACCO-scoped like most of this codebase, since the SACCO being
  // onboarded has no staff of its own yet to run this themselves.

  migrationToolkit: {
    getBatches: () => listRows('/migration-toolkit/batches/'),

    createBatch: (data: { sacco: string; cutover_date: string }) =>
      apiCall<any>('POST', '/migration-toolkit/batches/', data),

    getBatch: (id: string) => apiCall<any>('GET', `/migration-toolkit/batches/${uuid(id)}/`),

    // One file per product per batch — re-uploading the same product
    // replaces the previous file for that slot.
    uploadFile: (batchId: string, product: string, file: File) => {
      const form = new FormData()
      form.append('product', product)
      form.append('file', file)
      return apiCall<any>('POST', `/migration-toolkit/batches/${uuid(batchId)}/files/`, form)
    },

    runDryRun: (batchId: string) => apiCall<{ status: string; validation_report: any; batch_fingerprint?: string }>('POST', `/migration-toolkit/batches/${uuid(batchId)}/dry-run/`),

    // Queued and executed responses both have a status.
    // Backend gap: migration_toolkit/commit.py::submit_onboarding_commit and
    // rollback.py::submit_onboarding_rollback never read `verification_code`
    // off the request or forward it to submit_approval_request, so a 428
    // here cannot actually be cleared by retrying with a code yet — this
    // param is wired for forward-compatibility the moment that's fixed.
    commitBatch: async (batchId: string, verificationCode?: string) =>
      migrationResult(batchId, 'COMMITTED', await apiCall('POST', `/migration-toolkit/batches/${uuid(batchId)}/commit/`, {
        ...(verificationCode ? { verification_code: verificationCode } : {}),
      })),

    rollbackBatch: async (batchId: string, verificationCode?: string) =>
      migrationResult(batchId, 'ROLLED_BACK', await apiCall('POST', `/migration-toolkit/batches/${uuid(batchId)}/rollback/`, {
        ...(verificationCode ? { verification_code: verificationCode } : {}),
      })),

    // totals keys are member_number (not a UUID) — the one place in this
    // migration-only workflow that's looked up by a human-readable code
    // instead of an id, since that's what the legacy source file already has.
    reconcile: (batchId: string, data: { product: 'SAVINGS_BALANCES' | 'LOANS' | 'DIVIDEND_HISTORY'; totals: Record<string, string | number> }) =>
      apiCall<{ reconciliation_report: any }>('POST', `/migration-toolkit/batches/${uuid(batchId)}/reconcile/`, data),

    downloadTemplate: async (product: string, format: 'xlsx' | 'csv' = 'xlsx') => {
      const response = await axiosInstance.get(`/migration-toolkit/templates/${product}/`, {
        params: { format },
        responseType: 'blob',
      })
      return response.data as Blob
    },
  },

  // ─── P09 SUSPENSE ACCOUNT TOOLING (sacco-admin facing) ─────────────────────

  suspense: {
    getItems: (params?: { status?: 'UNMATCHED' | 'CLEARED' | 'REFUNDED'; min_age_days?: number }) =>
      listRows('/services/suspense/', params),

    // Maker-checker gated (SUSPENSE_CLEARING). payment_alias_id is optional —
    // omitted, it runs the member's normal allocation waterfall instead of
    // targeting one specific account.
    clearItem: (id: string, data: { membership_id: string; payment_alias_id?: string; verification_code?: string }) =>
      apiCall<any>('POST', `/services/suspense/${uuid(id)}/clear/`, data),

    // Maker-checker gated (SUSPENSE_REFUND) — a B2C payout back to the
    // payer's own phone number.
    refundItem: (id: string, data: { phone_number: string; verification_code?: string }) =>
      apiCall<any>('POST', `/services/suspense/${uuid(id)}/refund/`, data),
  },

  // ─── P13 INSIDER LENDING (sacco-admin facing) ──────────────────────────────

  insiderLending: {
    // List/create only — there is no detail/update endpoint, so a
    // declaration can be made but not revoked from here once filed
    // (is_active is a model field with no API path to flip it).
    getDeclarations: () =>
      listRows('/services/insider-declarations/'),

    createDeclaration: (data: { membership: string; category: 'BOARD' | 'STAFF' | 'RELATIVE'; related_membership?: string; notes?: string }) => {
      if (data.category === 'RELATIVE' && !data.related_membership) throw new Error('Select the related member.')
      return apiCall<any>('POST', '/services/insider-declarations/', data)
    },

    getPayslipInputs: async () => validated(z.array(z.object({
      id: z.string().uuid(), membership: z.string().uuid(), created_at: z.string(),
      source: z.enum(['OFFICER_ENTERED', 'MEMBER_SUBMITTED']),
      gross_pay: decimal, basic_salary: decimal, paye: decimal, nssf: decimal, shif: decimal,
      housing_levy: decimal, existing_loan_deductions: decimal, fosa_sweeps: decimal, other_deductions: decimal,
    }).passthrough()), await listRows('/services/payslip-inputs/')),

    createPayslipInput: (data: {
      membership: string
      basic_salary: string | number
      gross_pay: string | number
      paye?: string | number
      nssf?: string | number
      shif?: string | number
      housing_levy?: string | number
      existing_loan_deductions?: string | number
      fosa_sweeps?: string | number
      other_deductions?: string | number
    }) => {
      for (const [key, amount] of Object.entries(data)) {
        if (key !== 'membership' && amount !== undefined && !/^\d{1,10}(?:\.\d{1,2})?$/.test(String(amount))) {
          throw new Error('Use non-negative amounts with up to ten whole digits and two decimal places.')
        }
      }
      return apiCall<any>('POST', '/services/payslip-inputs/', data)
    },

    // Read-only report: every loan whose member has an active insider
    // declaration, with its latest appraisal recommendation and
    // insider-approval routing status. Paginated like any other
    // ListAPIView — unwrap .results rather than assuming a bare array.
    getLoanReport: async () => {
      return listRows<{
        loan_id: string
        member_name: string
        member_number: string
        loan_type_name: string | null
        amount: string
        status: string
        insider_categories: string[]
        appraisal_recommendation: string | null
        appraisal_reason_codes: string[]
        insider_approval_status: string | null
      }>('/management/reports/insider-loans/')
    },
  },

  // ─── P09 C2B BANK/PAYBILL STATEMENT IMPORT (sacco-admin facing) ────────────

  statementImport: {
    // Parses synchronously (400s immediately on a bad file) then enqueues
    // the three-way match (statement vs ProviderEvent vs the
    // MPESA_PAYBILL_CLEARING GL total) as a background job — poll
    // getJob for progress.
    uploadStatement: (file: File) => {
      const form = new FormData()
      form.append('file', file)
      return apiCall<any>('POST', '/management/statement-import/', form)
    },

    getJobs: () => listRows('/management/statement-import/list/'),

    getJob: (jobId: string) => apiCall<any>('GET', `/management/statement-import/${uuid(jobId)}/`),
  },

  // ─── GO-LIVE CHECKLIST & B2C VERIFICATION (super-admin facing) ─────────────

  goLive: {
    // Readable by a super admin for any SACCO, or a SACCO admin for their
    // own — compliance-profile completeness plus payment readiness
    // (M-Pesa Daraja onboarding, B2C, C2B URLs), all computed live from
    // existing records, nothing new to fill in just for this.
    getChecklist: (saccoId: string) =>
      apiCall<{
        sacco_id: string
        ready: boolean
        checklist: Array<{ key: string; label: string; satisfied: boolean; detail: string }>
      }>('GET', `/management/superadmin/saccos/${uuid(saccoId)}/go-live-checklist/`),

    // Runs a live Daraja OAuth test call against the SACCO's own B2C
    // initiator/security credential (proves the credentials are valid,
    // not that a real payout would succeed — Daraja has no safe way to
    // test B2C more directly than that). Super-admin only.
    verifyB2cCredentials: (saccoId: string) =>
      apiCall<any>('POST', `/management/superadmin/saccos/${uuid(saccoId)}/verify-b2c/`),
  },

  // ─── SUPPORT CONTACT CARDS ─────────────────────────────────────────────────

  support: {
    // SaccoSphere's card plus the cards of the caller's own SACCOs.
    getContacts: () =>
      apiCall<z.infer<typeof supportContacts>>('GET', '/support/contacts/', undefined, { responseSchema: supportContacts }),
    getPlatformContact: () =>
      apiCall<SupportContact>('GET', '/support/platform-contact/', undefined, { responseSchema: supportContact }),
    updatePlatformContact: (data: Partial<SupportContact>) =>
      apiCall<SupportContact>('PATCH', '/support/platform-contact/', data, { responseSchema: supportContact }),
    getSaccoContact: () =>
      apiCall<SupportContact>('GET', '/support/sacco-contact/', undefined, { responseSchema: supportContact }),
    updateSaccoContact: (data: Partial<SupportContact>) =>
      apiCall<SupportContact>('PATCH', '/support/sacco-contact/', data, { responseSchema: supportContact }),

    // The member's own help requests.
    getRequests: async (): Promise<SupportRequest[]> =>
      validated(z.array(supportRequest), await listRows('/support/requests/')),
    getRequest: (id: string) =>
      apiCall<SupportRequestDetail>('GET', `/support/requests/${uuid(id)}/`, undefined, { responseSchema: supportRequestDetail }),
    openRequest: (data: { topic: string; message: string; sacco_id?: string; transaction_id?: string; loan_id?: string }) =>
      apiCall<SupportRequestDetail>('POST', '/support/requests/', data, { responseSchema: supportRequestDetail }),
    sendMessage: (id: string, message: string) =>
      apiCall<SupportRequestDetail>('POST', `/support/requests/${uuid(id)}/`, { message }, { responseSchema: supportRequestDetail }),

    saccoInbox: supportInbox('sacco-requests'),
    platformInbox: supportInbox('platform-requests'),
    // Counts only: SaccoSphere does not read what members tell their SACCO.
    getLateSaccos: () =>
      apiCall<Array<{ sacco_id: string; sacco_name: string; late: number }>>('GET', '/support/late-saccos/'),

    saccoTickets: ticketInbox('sacco-tickets'),
    platformTickets: ticketInbox('platform-tickets'),
    openTicket: (data: { urgency: SaccoTicket['urgency']; subject: string; message: string }) =>
      apiCall<SaccoTicketDetail>('POST', '/support/sacco-tickets/', data, { responseSchema: saccoTicketDetail }),
    // The known-fault notice shown on every SACCO portal. An empty message clears it.
    getNotice: async () =>
      (await apiCall<z.infer<typeof platformNotice>>('GET', '/support/notice/', undefined, { responseSchema: platformNotice })).notice,
    setNotice: async (message: string) =>
      (await apiCall<z.infer<typeof platformNotice>>('PUT', '/support/notice/', { message }, { responseSchema: platformNotice })).notice,
  },

  // ─── AI MEMBER ASSISTANT (member-facing) ───────────────────────────────────

  assistant: {
    // Omit conversationId to start a new thread — the backend creates one
    // from the member's own approved membership/sacco. 403s with
    // error_code NO_APPROVED_MEMBERSHIP or ASSISTANT_DISABLED
    // (sacco_settings.ai_assistant_enabled), 503 ASSISTANT_UNAVAILABLE on
    // an upstream failure, 429 on the per-user chat rate limit.
    sendMessage: async (saccoId: string, message: string, conversationId?: string) => {
      const text = z.string().trim().min(1).max(2000).parse(message)
      return validated(z.object({
        conversation_id: conversationId ? z.literal(conversationId) : z.string().uuid(),
        reply: z.string().min(1), created_at: z.string(),
      }), await apiCall('POST', '/assistant/chat/', {
        message: text, ...(conversationId ? { conversation_id: uuid(conversationId) } : {}),
      }, { saccoId: uuid(saccoId) }))
    },

    // F-40: the member's free questions, used and left, per day, week, month and conversation.
    getAllowance: async (saccoId: string, conversationId?: string) => validated(z.object({
      tier: z.string().nullable(), has_add_on: z.boolean(), available: z.boolean(),
      limits: z.record(z.enum(['day', 'week', 'month', 'session']), z.object({
        limit: z.number(), used: z.number(), renews_on: z.string().nullable(),
      })),
    }), await apiCall('GET', '/assistant/allowance/', undefined, {
      saccoId: uuid(saccoId), ...(conversationId ? { params: { conversation_id: uuid(conversationId) } } : {}),
    })),

    getConversations: async (saccoId: string) => validated(z.array(z.object({
      id: z.string().uuid(), created_at: z.string(), last_active_at: z.string(),
    })), await listRows('/assistant/conversations/', undefined, uuid(saccoId))),

    getMessages: async (saccoId: string, conversationId: string) => validated(z.array(z.object({
      id: z.string().uuid(), role: z.enum(['USER', 'ASSISTANT']), content: z.string(), created_at: z.string(),
    })), await listRows(`/assistant/conversations/${uuid(conversationId)}/messages/`, undefined, uuid(saccoId))),
  },
}
