// The private pilot page's calls to the backend (leads.pilot_views). The
// token goes in the body, never in an API address, so it stays out of logs.

import { API_V1 } from './api'

export type PilotInvite = {
  sacco_name: string
  joined: boolean
  has_demo: boolean
  interests: { code: string; label: string }[]
  terms: string[]
}

type Failure =
  | { ok: false; kind: 'invalid'; fields: Record<string, string> }
  | { ok: false; kind: 'gone' | 'throttled' | 'unavailable' }
export type PilotResult<T> = { ok: true; data: T } | Failure

async function post<T>(path: string, body: Record<string, unknown>): Promise<PilotResult<T>> {
  try {
    const res = await fetch(`${API_V1}/leads/pilot/${path}/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    })
    const json = await res.json().catch(() => null)
    if (res.ok && json) return { ok: true, data: json as T }
    if (res.status === 404) return { ok: false, kind: 'gone' }
    if (res.status === 429) return { ok: false, kind: 'throttled' }
    if (res.status === 400) {
      const fields: Record<string, string> = {}
      for (const [key, value] of Object.entries(json?.errors ?? {})) {
        const first = Array.isArray(value) ? value[0] : value
        if (typeof first === 'string') fields[key] = first
      }
      return { ok: false, kind: 'invalid', fields }
    }
    return { ok: false, kind: 'unavailable' }
  } catch {
    return { ok: false, kind: 'unavailable' }
  }
}

export const pilotApi = {
  open: (token: string, preview: boolean) => post<PilotInvite>('open', { token, preview }),
  demo: (token: string, preview: boolean) => post<{ url: string }>('demo', { token, preview }),
  reply: (token: string, body: Record<string, unknown>) => post<{ detail: string }>('reply', { ...body, token }),
  decline: (token: string) => post<{ detail: string }>('decline', { token }),
  join: (token: string, body: Record<string, unknown>) =>
    post<{ join_id: string; code_sent: boolean }>('join', { ...body, token }),
  confirm: (token: string, join_id: string, code: string) =>
    post<{ detail: string }>('join/confirm', { token, join_id, code }),
}
