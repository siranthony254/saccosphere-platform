import { z } from 'zod'

export const organisationTypes = ['SACCO', 'COOPERATIVE', 'MICROFINANCE'] as const
export const organisationType = z.enum(organisationTypes)
export type OrganisationType = z.infer<typeof organisationType>
export const capabilityExtras = z.object({
  organisation: z.object({ type: organisationType, type_label: z.string() }).nullish(),
  terms: z.object({ organisation: z.string(), organisations: z.string(), member: z.string(), members: z.string() }).nullish(),
  features: z.record(z.string(), z.object({ enabled: z.boolean(), reason: z.string().nullable() })).optional(),
  features_version: z.number().int().optional(),
})
export type CapabilityExtras = z.infer<typeof capabilityExtras>
export const defaultTerms = { organisation: 'SACCO', organisations: 'SACCOs', member: 'member', members: 'members' }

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
