import { NextRequest, NextResponse } from 'next/server'
import { searchSaccos } from '@/lib/api'

// Same-origin proxy for the client-side directory search. The Railway
// backend's CORS allowlist is locked to FRONTEND_URL and won't include this
// site's origin, so the browser can't call it directly — this route runs on
// the Next.js server instead, where CORS doesn't apply.
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const page = Number(params.get('page') ?? 1)
  if (!Number.isSafeInteger(page) || page < 1) return NextResponse.json({ error: 'Invalid page' }, { status: 400 })
  try {
    return NextResponse.json(await searchSaccos({
      page,
      search: params.get('search') ?? undefined,
      sector: params.get('sector') ?? undefined,
      county: params.get('county') ?? undefined,
    }))
  } catch {
    return NextResponse.json({ error: 'Directory unavailable' }, { status: 502 })
  }
}
