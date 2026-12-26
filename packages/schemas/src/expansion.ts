import { z } from 'zod'

export const organisationTypes = ['SACCO', 'COOPERATIVE', 'MICROFINANCE'] as const
export const organisationType = z.enum(organisationTypes)
export type OrganisationType = z.infer<typeof organisationType>
export const capabilityExtras = z.object({
  organisation: z.object({ type: organisationType, type_label: z.string() }).nullish(),
  terms: z.object({ organisation: z.string(), organisations: z.string(), member: z.string(), members: z.string() }).nullish(),
  features: z.record(z.string(), z.object({ enabled: z.boolean(), reason: z.string().nullable() })).optional(),
  branch_scope: z.object({
    kind:z.enum(['SACCO','REGIONS','BRANCHES']), can_view_all:z.boolean(),
    regions:z.array(z.object({id:z.string().uuid(),name:z.string()})),
    branches:z.array(z.object({id:z.string().uuid(),name:z.string(),code:z.string(),region_id:z.string().uuid().nullable()}))
  }).nullish(),
  features_version: z.number().int().nullish(),
  // P24: sector modules (packs) and whether each is switched on.
  modules: z.array(z.object({ code: z.string(), name: z.string(), enabled: z.boolean() }).passthrough()).optional(),
  // F-16: the active SACCO's country (null without one; absent on older servers).
  country: z.object({
    code: z.string(), name: z.string(), currency_code: z.string(), currency_minor_units: z.number().int(),
    phone_country_code: z.string(), phone_national_length: z.number().int(), timezone: z.string(),
    id_document_types: z.array(z.string()), status: z.string(),
  }).nullish(),
})
export type CapabilityExtras = z.infer<typeof capabilityExtras>
export const defaultTerms = { organisation: 'SACCO', organisations: 'SACCOs', member: 'member', members: 'members' }

/** True when this SACCO has the sector module (e.g. 'agriculture.dairy') switched on. */
export function moduleOn(payload: CapabilityExtras | undefined, code: string) {
  return Boolean(payload?.modules?.some(m => m.code === code && m.enabled))
}

export function featureState(payload: CapabilityExtras | undefined, code: string) {
  if (!payload) return { enabled: false, reason: null }
  // Older deployments omit the entire map. A published map is authoritative.
  if (payload.features === undefined) return { enabled: true, reason: null }
  return payload.features[code] ?? { enabled: false, reason: null }
}

export const organisationPreview = z.object({
  allowed: z.boolean(),
  blockers: z.array(z.object({ code: z.string(), count: z.number().int() })),
  features_lost: z.array(z.string()), features_gained: z.array(z.string()),
})
export const queuedApproval = z.object({ approval_request_id: z.string().uuid() })

export const branchRef = z.object({id:z.string().uuid(), code:z.string(), name:z.string()})
export type BranchRef = z.infer<typeof branchRef>
export const region = branchRef.extend({ is_active:z.boolean().optional() })
export const branch = branchRef.extend({
  region: branchRef.nullable(), county:z.string(), address:z.string(), phone:z.string(),
  is_head_office:z.boolean(), status:z.string(), opened_on:z.string().nullable(), closed_on:z.string().nullable(),
  member_count:z.number().int(),
})
export type Branch = z.infer<typeof branch>
export const publicBranch = branchRef.omit({code:true}).extend({county:z.string()})

// A catalogue entry can precede the corresponding API. Enable a group only
// once its routes have been verified in the backend release.
export const availableApis = {
  // Turned on together with backend branch feat/platform-build-plan (F-00 to F-15).
  // Merge and deploy the backend first; these screens call routes it adds.
  featureSwitches: true,
  roleTemplates: true,
  branches: true,
  branchTransfers: true,
  snapshots: true,
  aiSettings: true,
  agents: true,
  bankQueue: true,
  rulebook: true,
  reportArchive: true,
  dairy: true,
  coffee: true,
  // F-30: the member's own overdraft on their FOSA account.
  overdrafts: true,
  // F-32: the SACCO's own fee tariffs (/fees/ routes).
  fees: true,
  // F-33: the member's own fixed deposits and salary deductions.
  myDeposits: true,
  mySweep: true,
  // F-26: the branch cash counter (/teller/ routes).
  teller: true,
  // F-27: salary processing (/salary/ routes).
  salary: true,
} as const
