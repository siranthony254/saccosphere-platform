// Talks directly to the real SaccoSphere backend's two public,
// unauthenticated endpoints. This site is the company's public face, not an
// authenticated client, so it deliberately skips @saccosphere/api-client
// (built for token-bearing apps) in favor of plain fetch.

const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? 'https://saccosphere-production-91a6d574.up.railway.app').replace(/\/+$/, '')
const API_V1 = `${API_BASE}/api/v1`

export type PublicStats = {
  total_saccos: number
  total_members_on_app: number
}

// GET /accounts/public-stats/ returns the bare counters, unwrapped — this
// view is a plain APIView, not the StandardResponseMixin envelope the rest
// of the backend uses.
export async function getPublicStats(): Promise<PublicStats | null> {
  try {
    const res = await fetch(`${API_V1}/accounts/public-stats/`, {
      next: { revalidate: 60 },
    })
    if (!res.ok) return null
    const data = await res.json()
    return {
      total_saccos: Number(data.total_saccos ?? 0),
      total_members_on_app: Number(data.total_members_on_app ?? 0),
    }
  } catch {
    return null
  }
}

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
  if (body?.success === false || !Array.isArray(rows) ||
      (data.current_page != null && data.current_page !== page)) {
    throw new Error('Invalid directory page')
  }
  const results: SaccoListing[] = rows.map(s => {
    if (typeof s?.id !== 'string' || typeof s.name !== 'string' || !Number.isInteger(s.member_count) ||
        typeof s.is_verified !== 'boolean' || typeof s.membership_open !== 'boolean') {
      throw new Error('Invalid directory entry')
    }
    return {
      id: s.id, name: s.name, logo: s.logo ?? null, sector: s.sector ?? null,
      county: s.county ?? null, membership_type: s.membership_type ?? null,
      is_verified: s.is_verified, member_count: s.member_count, membership_open: s.membership_open,
    }
  })
  const hasNext = data.total_pages != null ? page < data.total_pages : Boolean(data.next)
  return { results, hasNext }
}
