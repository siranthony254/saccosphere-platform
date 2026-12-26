import { z } from 'zod'

// ─── DYNAMIC SACCO CONFIGURATION ─────────────────────────────────────────────
// This is the most important schema in the project.
// It defines what comes from GET /saccos/{slug}/configuration/
// and drives all dynamic form rendering in the member app.

export const AdditionalFieldSchema = z.object({
  key: z.string(),
  label: z.string(),
  type: z.enum(['text', 'number', 'select', 'date', 'boolean', 'file', 'phone', 'textarea']),
  required: z.boolean(),
  options: z.array(z.string()).optional(), // for 'select' type
  hint: z.string().optional(),
  placeholder: z.string().optional(),
  min: z.number().optional(), // for 'number' type
  max: z.number().optional(),
})
export type AdditionalField = z.infer<typeof AdditionalFieldSchema>

export const RequiredDocumentSchema = z.object({
  key: z.string(),
  label: z.string(),
  required: z.boolean(),
  already_verified_from_kyc: z.boolean().optional(),
  hint: z.string().optional(),
  accepted_formats: z.array(z.string()).optional(), // e.g. ['image/jpeg', 'application/pdf']
})
export type RequiredDocument = z.infer<typeof RequiredDocumentSchema>

export const LoanProductSchema = z.object({
  key: z.string(),
  label: z.string(),
  description: z.string().optional(),
  interest_rate_pct: z.number(), // per annum
  max_multiplier: z.number(), // max loan = multiplier × savings
  min_months: z.number(),
  max_months: z.number(),
  min_guarantors: z.number(),
  // Previously mapped by getConfig but stripped here (undeclared key).
  requires_guarantors: z.boolean().optional(),
  min_amount: z.number().optional(),
  max_amount: z.number().optional(),
  processing_fee_pct: z.number(),
  disbursement_options: z.array(z.enum(['mpesa', 'fosa', 'bank'])),
})
export type LoanProduct = z.infer<typeof LoanProductSchema>

export const SaccoConfigSchema = z.object({
  membership: z.object({
    is_open: z.boolean(),
    min_age: z.number().nullable(),
    min_monthly_contribution_kes: z.number().nullable(),
    registration_fee_kes: z.number().nullable(),
    min_share_capital_kes: z.number().nullable(),
    required_documents: z.array(RequiredDocumentSchema),
    additional_fields: z.array(AdditionalFieldSchema),
  }),
  loan_products: z.array(LoanProductSchema),
  payments: z.object({
    mpesa_paybill: z.string().nullable(),
    mpesa_shortcode: z.string().optional(),
    airtel_till: z.string().optional(),
    accepted_methods: z.array(z.enum(['mpesa', 'airtel', 'bank_transfer'])),
  }),
  contributions: z.object({
    deduction_day: z.number().nullable(), // day of month
    grace_period_days: z.number(),
    allow_top_up: z.boolean(),
  }),
  display: z.object({
    primary_color: z.string(),
    show_bosa: z.boolean(),
    show_fosa: z.boolean(),
    show_share_capital: z.boolean(),
    account_labels: z.object({
      bosa: z.string(),
      fosa: z.string(),
      shares: z.string(),
    }),
  }),
})
export type SaccoConfig = z.infer<typeof SaccoConfigSchema>

// ─── SACCO PUBLIC PROFILE ─────────────────────────────────────────────────────

export const MembershipTypeSchema = z.enum([
  'open',
  'staff_only',
  'sector_only',
  'invitation_only',
])
export type MembershipType = z.infer<typeof MembershipTypeSchema>

export const SaccoStatusSchema = z.enum(['onboarding', 'active', 'suspended'])
export type SaccoStatus = z.infer<typeof SaccoStatusSchema>

export const SaccoSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  sector: z.string(),
  // F-36: SACCO, CREDIT_UNION, COOPERATIVE or MICROFINANCE (older servers omit it).
  organisation_type: z.string().optional(),
  county: z.string(),
  initials: z.string().max(3),
  color: z.string(), // hex colour for UI
  membership_type: MembershipTypeSchema,
  status: SaccoStatusSchema,
  sasra_reg_no: z.string(),
  description: z.string().optional(),
  // Not .url(): in dev the backend serves relative /media/... paths, and a
  // failed parse here broke the entire SACCO list, not just one logo.
  logo_url: z.string().optional(),
  // From SaccoListSerializer. WARNING: the backend currently hardcodes
  // can_apply = False (get_can_apply stub) — do not gate the Apply button on
  // it until the backend computes it per user.
  can_apply: z.boolean().optional(),
  is_verified: z.boolean().optional(),
  // Discovery stats
  member_count: z.number(),
  default_interest_rate: z.number(),
  loan_multiplier: z.number(),
  established_year: z.number().optional(),
  // Membership requirements (optional as they may come from config endpoint)
  min_age: z.number().optional(),
  min_monthly_contribution: z.number().optional(),
  registration_fee: z.number().optional(),
  min_share_capital: z.number().optional(),
  membership_open: z.boolean().optional(),
  application_review_days: z.string().optional(),
  // SaccoDetailSerializer-only fields (real model fields, backend confirmed) -
  // Zod's default .parse() silently drops any key not declared here, which
  // is exactly what was happening to these three before they were added.
  email: z.string().optional(),
  phone: z.string().optional(),
  website: z.string().optional(),
})
export type Sacco = z.infer<typeof SaccoSchema>
