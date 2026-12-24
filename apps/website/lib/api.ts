// Talks directly to the real SaccoSphere backend's public,
// unauthenticated endpoints. This site is the company's public face, not an
// authenticated client, so it deliberately skips @saccosphere/api-client
// (built for token-bearing apps) in favor of plain fetch.

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL ?? 'https://saccosphere-production-91a6d574.up.railway.app'
).replace(/\/+$/, '')
const API_V1 = `${API_BASE}/api/v1`

export type SaccoListing = {
  id: string
  name: string
  logo: string | null
  sector: string | null
  county: string | null
  membership_type: string | null
  is_verified: boolean
  member_count: number
  membership_open: boolean
}

type SaccoSearchParams = {
  page?: number
  search?: string
  sector?: string
  county?: string
}

export async function searchSaccos(params: SaccoSearchParams = {}) {
  const page = params.page ?? 1
  const query = new URLSearchParams({ ordering: '-member_count', page: String(page), page_size: '9' })
  if (params.search) query.set('search', params.search)
  if (params.sector) query.set('sector', params.sector)
  if (params.county) query.set('county', params.county)

  const res = await fetch(`${API_V1}/accounts/saccos/?${query}`, { cache: 'no-store' })
  if (!res.ok) throw new Error('Directory unavailable')
  const body = await res.json()
  const data = body?.data ?? body
  const rows = Array.isArray(data) ? data : data?.results
  if (
    body?.success === false ||
    !Array.isArray(rows) ||
    (data.current_page != null && data.current_page !== page)
  ) {
    throw new Error('Invalid directory page')
  }
  const results: SaccoListing[] = rows.map((s) => {
    if (
      typeof s?.id !== 'string' ||
      typeof s.name !== 'string' ||
      !Number.isInteger(s.member_count) ||
      typeof s.is_verified !== 'boolean' ||
      typeof s.membership_open !== 'boolean'
    ) {
      throw new Error('Invalid directory entry')
    }
    return {
      id: s.id,
      name: s.name,
      logo: s.logo ?? null,
      sector: s.sector ?? null,
      county: s.county ?? null,
      membership_type: s.membership_type ?? null,
      is_verified: s.is_verified,
      member_count: s.member_count,
      membership_open: s.membership_open,
    }
  })
  const hasNext = data.total_pages != null ? page < data.total_pages : Boolean(data.next)
  return { results, hasNext }
}

type Price = string | number | null
type Tier = {
  code: string
  name: string
  min_members: number
  max_members: number | null
  monthly_fee: Price
  onboarding_fee: Price
}
type Service = {
  code: string
  name: string
  activation_fee: Price
  monthly_base_fee: Price
  per_use_rate: Price
  unit_label: string
  rate_is_planning_estimate: boolean
}
export type PricingCatalog = { subscription_tiers: Tier[]; connect_services: Service[] }

const price = (n: unknown) =>
  n === null || ((typeof n === 'string' || typeof n === 'number') && /^\d{1,10}(\.\d{1,2})?$/.test(String(n)))
const named = (rows: { code: string; name: string }[]) =>
  Array.isArray(rows) &&
  rows.every(
    (row) =>
      typeof row?.code === 'string' && row.code.trim() && typeof row.name === 'string' && row.name.trim()
  ) &&
  new Set(rows.map((row) => row.code)).size === rows.length

export async function getPricingCatalog(): Promise<PricingCatalog | null> {
  try {
    const res = await fetch(`${API_V1}/billing/pricing/public/`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) return null
    const { subscription_tiers: tiers, connect_services: services }: PricingCatalog = await res.json()
    if (
      !named(tiers) ||
      !named(services) ||
      !tiers.length ||
      !tiers.every(
        (t) =>
          Number.isSafeInteger(t.min_members) &&
          t.min_members >= 0 &&
          (t.max_members === null ||
            (Number.isSafeInteger(t.max_members) && t.max_members >= t.min_members)) &&
          price(t.monthly_fee) &&
          price(t.onboarding_fee)
      ) ||
      !services.every(
        (s) =>
          price(s.activation_fee) &&
          price(s.monthly_base_fee) &&
          price(s.per_use_rate) &&
          typeof s.unit_label === 'string' &&
          typeof s.rate_is_planning_estimate === 'boolean'
      )
    )
      return null
    tiers.sort((a, b) => a.min_members - b.min_members)
    return { subscription_tiers: tiers, connect_services: services }
  } catch {
    return null
  }
}

export type DemoRequest = {
  full_name: string
  sacco_name: string
  phone: string
  role?: string
  member_count?: number | null
  email?: string
  message?: string
  website?: string // honeypot, left empty by real visitors
}

export type DemoRequestResult =
  | { ok: true }
  | { ok: false; kind: 'invalid'; fields: Record<string, string> }
  | { ok: false; kind: 'throttled' | 'unavailable' }

// Called from the browser (not proxied), so the backend's per-IP limit sees
// the visitor's own IP. Needs this site's origin in the backend's
// CORS_ALLOWED_ORIGINS; if it isn't, the fetch fails and the form falls
// back to opening an email.
export async function submitDemoRequest(body: DemoRequest): Promise<DemoRequestResult> {
  try {
    const res = await fetch(`${API_V1}/leads/demo-requests/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    })
    if (res.status === 201) return { ok: true }
    if (res.status === 429) return { ok: false, kind: 'throttled' }
    if (res.status === 400) {
      const errors = (await res.json().catch(() => null))?.errors
      const fields: Record<string, string> = {}
      if (errors && typeof errors === 'object') {
        for (const [key, value] of Object.entries(errors)) {
          const first = Array.isArray(value) ? value[0] : value
          if (typeof first === 'string') fields[key] = first
        }
      }
      return { ok: false, kind: 'invalid', fields }
    }
    return { ok: false, kind: 'unavailable' }
  } catch {
    return { ok: false, kind: 'unavailable' }
  }
}

// Pilot program private page. The token travels in the body, never in the
// backend URL, so it stays out of request logs.
export type PilotResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; fields: Record<string, string>; message: string | null }

export async function pilotCall<T>(path: 'open' | 'demo' | 'reply' | 'decline' | 'join' | 'join/confirm', body: Record<string, unknown>): Promise<PilotResult<T>> {
  try {
    const res = await fetch(`${API_V1}/leads/pilot/${path}/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    })
    const json = await res.json().catch(() => null)
    const data = json?.data ?? json
    if (res.ok) return { ok: true, data: data as T }
    const fields: Record<string, string> = {}
    const errors = json?.errors ?? (res.status === 400 ? json : null)
    if (errors && typeof errors === 'object') {
      for (const [key, value] of Object.entries(errors)) {
        const first = Array.isArray(value) ? value[0] : value
        if (typeof first === 'string') fields[key] = first
      }
    }
    const message = typeof json?.detail === 'string' ? json.detail : typeof json?.message === 'string' ? json.message : null
    return { ok: false, status: res.status, fields, message }
  } catch {
    return { ok: false, status: 0, fields: {}, message: null }
  }
}
